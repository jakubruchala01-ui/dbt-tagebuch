// Startseite „Woche“, Lücken, „Für die nächste Stunde merken“ und Verlauf.
import * as db from './db.js';
import { newId, todayISO, shiftDate, hasValue, istMinuten, dauerText, cleanEntry, currentVersion } from './model.js';
import { erinnerungenAktualisieren } from './erinnerung.js';
import { kategorie } from './defaults.js';
import { esc, datumKurz, groupBy, toast, wochenbeginn, WOCHENTAGE, WT_KURZ, wochentag, openModal, closeModal, icon } from './ui.js';
import { uebungenListe } from './uebungen.js';
import { $main, E, state, saveConfig, ton, nav, aufKlick } from './kern.js';
import { pdfVorschau } from './pdf.js';
import { exportieren } from './einstellungen.js';
import { istNativ } from './plattform.js';

const LUECKEN_GRUENDE = ['keine Kraft', 'vergessen', 'bewusst Pause', 'schlechte Phase', 'keine Zeit', 'anderes'];

// ---------- Für die nächste Stunde merken ----------
export function zeigeMerken() {
  const notizen = state.config.stundenNotizen ?? [];
  const offen = notizen.filter((n) => !n.erledigt);
  const klaeren = state.config.fields.filter((f) => state.config.feldInfo?.[f.id]?.klaeren && !f.hidden);
  const box = openModal(`
    <h2>${icon('merken', 20)} Für die nächste Stunde</h2>
    <p class="meta">Fragen, Gedanken, Erlebnisse, die du in der Therapie ansprechen möchtest. Erscheinen auch im PDF.</p>
    <textarea id="merken-text" rows="3" placeholder="z. B. Warum fällt mir STOP im Streit so schwer?" autofocus></textarea>
    <div class="actions"><button class="primary" id="merken-neu">${icon('plus', 18)} Merken</button></div>
    ${offen.length ? `<h3>Offen (${offen.length})</h3><ul class="merkliste">${offen.map((n) => `
      <li><label class="check"><input type="checkbox" data-merk-erledigt="${n.id}"> <span>${esc(n.text)}<small class="meta"> · ${datumKurz(n.datum)}</small></span></label></li>`).join('')}</ul>
      <p class="meta">Haken = besprochen. Besprochenes wird archiviert, nicht gelöscht.</p>` : ''}
    ${klaeren.length ? `<h3>Noch zu klären (rotes i)</h3><p>${klaeren.map((f) => `<span class="klaeren-chip"><span class="info-knopf klaeren" aria-hidden="true">i</span> ${esc(f.name)}</span>`).join(' ')}</p>` : ''}`);
  box.querySelector('#merken-neu').onclick = async () => {
    const text = box.querySelector('#merken-text').value.trim();
    if (!text) { box.querySelector('#merken-text').focus(); return; }
    state.config.stundenNotizen = [...notizen, { id: newId('n'), text, datum: todayISO(), erledigt: false }];
    await saveConfig();
    toast('Für die nächste Stunde gemerkt');
    zeigeMerken();
    if (state.view === 'woche') renderWoche();
  };
  box.querySelectorAll('[data-merk-erledigt]').forEach((cb) => {
    cb.onchange = async () => {
      const n = state.config.stundenNotizen.find((x) => x.id === cb.dataset.merkErledigt);
      n.erledigt = cb.checked;
      n.erledigtAm = todayISO();
      await saveConfig();
      cb.closest('li').classList.toggle('erledigt', cb.checked);
      if (state.view === 'woche') renderWoche();
    };
  });
}

// ---------- Lücken: fehlende Karten der letzten 7 Tage ----------
/** Tage der letzten Woche (vor heute) ohne Karte und ohne Lücken-Notiz – frühestens ab der ersten Karte überhaupt */
function fehlendeTage(alle, heute) {
  if (!alle.length) return [];
  const daten = new Set(alle.map((e) => e.date));
  const erster = [...daten].sort()[0];
  const notiert = state.config.luecken ?? {};
  const liste = [];
  for (let i = 7; i >= 1; i--) {
    const d = shiftDate(heute, -i);
    if (d >= erster && !daten.has(d) && !notiert[d]) liste.push(d);
  }
  return liste;
}

function lueckenHtml(fehlend, heuteErledigt) {
  const t = ton();
  const heute = todayISO();
  if (!fehlend.length || E().lueckeAusgeblendet === heute) return '';
  if (t === 'sanft' && (fehlend.length < 3 || heuteErledigt)) return '';
  // Eine ruhige Zeile statt eines Kastens: kein Zähler, kein Vorwurf (Patienten-Feedback 01.12.)
  const n = fehlend.length;
  const wann = n === 1 ? (fehlend[0] === shiftDate(heute, -1) ? 'Gestern fehlt' : `${WOCHENTAGE[wochentag(fehlend[0])]} fehlt`) : 'Ein paar Tage fehlen';
  const text = { sanft: 'Lücken sind okay.', klar: `${wann} – kein Problem.`, direkt: `${wann}.` }[t];
  return `<div class="luecken-zeile ton-${t}">
    <span>${text} Nachtragen?</span>
    ${fehlend.slice(-3).map((d) => `<button type="button" class="ghost klein" data-schnell="${d}" title="Schnell-Karte für diesen Tag">${WT_KURZ[wochentag(d)]} ${d.slice(8)}.${d.slice(5, 7)}.</button>`).join('')}
    <button type="button" class="ghost klein" data-luecke-notiz="${fehlend.join(',')}">Notiz</button>
    <button type="button" class="ghost klein luecke-zu" data-act="luecke-spaeter" aria-label="Für heute ausblenden" title="Für heute ausblenden">${icon('x', 14)}</button>
  </div>`;
}

/** Kurze Notiz, warum Karten fehlen. Erscheint im PDF; die Tage gelten dann nicht mehr als offen. */
export function zeigeLueckenNotiz(tage) {
  let grund = '';
  const box = openModal(`
    <h2>Notiz zur Lücke</h2>
    <p class="meta">${tage.map((d) => `${WT_KURZ[wochentag(d)]} ${datumKurz(d)}`).join(' · ')}</p>
    <p>Was war los? Ein Stichwort reicht.</p>
    <div class="chips">${LUECKEN_GRUENDE.map((g) => `<button type="button" data-grund="${esc(g)}">${esc(g)}</button>`).join('')}</div>
    <label>Ein Satz dazu (freiwillig)<textarea id="luecke-text" rows="2" placeholder="z. B. Krankenhaus, Besuch, keine Energie"></textarea></label>
    <p class="meta">Erscheint im PDF für die Therapie. Du kannst die Tage trotzdem jederzeit nachtragen.</p>
    <div class="actions dialog-knoepfe">
      <button class="ghost" data-modal-zu>Abbrechen</button>
      <button class="primary" id="luecke-speichern">${icon('check', 18)} Speichern</button>
    </div>`);
  box.addEventListener('click', (e) => {
    const b = e.target.closest('[data-grund]');
    if (!b) return;
    grund = grund === b.dataset.grund ? '' : b.dataset.grund;
    box.querySelectorAll('[data-grund]').forEach((x) => x.classList.toggle('on', x.dataset.grund === grund));
  });
  box.querySelector('#luecke-speichern').onclick = async () => {
    const text = box.querySelector('#luecke-text').value.trim();
    if (!grund && !text) { toast('Bitte ein Stichwort wählen oder kurz etwas schreiben'); return; }
    state.config.luecken ??= {};
    tage.forEach((d) => { state.config.luecken[d] = { grund, text }; });
    await saveConfig();
    closeModal();
    toast('Notiert. Danke für die Ehrlichkeit.');
    if (state.view === 'woche') renderWoche();
  };
}

// ---------- Woche (Startseite) ----------
/** Freundlicher Gruß je nach Tageszeit, mit kleiner ruhiger Sonne bzw. Mond */
function grussHtml() {
  const h = new Date().getHours();
  const [text, nacht] = h < 5 ? ['Gute Nacht', true] : h < 11 ? ['Guten Morgen', false] : h < 17 ? ['Hallo', false] : h < 22 ? ['Guten Abend', true] : ['Gute Nacht', true];
  const name = state.config.profil?.name ? `, ${esc(state.config.profil.name)}` : '';
  const bild = nacht
    ? '<svg width="44" height="44" viewBox="0 0 44 44" aria-hidden="true"><circle cx="22" cy="22" r="20" style="fill:color-mix(in srgb, var(--k-befinden) 16%, var(--karte))"/><path d="M27 12a11 11 0 1 0 6 18 9 9 0 0 1-6-18z" style="fill:var(--k-befinden)" opacity=".85"/><circle cx="13" cy="14" r="1.2" style="fill:var(--k-befinden)"/><circle cx="31" cy="34" r="1" style="fill:var(--k-befinden)"/></svg>'
    : '<svg width="44" height="44" viewBox="0 0 44 44" aria-hidden="true"><circle cx="22" cy="22" r="20" style="fill:color-mix(in srgb, var(--k-ereignisse) 18%, var(--karte))"/><circle cx="22" cy="22" r="7" style="fill:var(--k-ereignisse)" opacity=".85"/><g style="stroke:var(--k-ereignisse)" stroke-width="2" stroke-linecap="round" opacity=".7"><path d="M22 8v4M22 32v4M8 22h4M32 22h4M12 12l3 3M29 29l3 3M12 32l3-3M29 15l3-3"/></g></svg>';
  return `<div class="gruss">${bild}<div><b>${text}${name}</b><small>${new Date().toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' })}</small></div></div>`;
}

function kennFeld() {
  return state.config.fields.find((f) => f.id === 'f_belastung' && !f.hidden)
    ?? state.config.fields.find((f) => f.type === 'scale' && !f.hidden);
}

/** Werte einer Skala (z. B. 0–5); leer, wenn es zu viele Stufen für eine Knopfreihe sind */
export function skalenWerte(f) {
  const opts = [];
  for (let x = f.min; x <= f.max + 1e-9; x = +(x + f.step).toFixed(4)) opts.push(x);
  return opts.length <= 11 ? opts : [];
}

/** Die eine Frage oben auf der Startseite: ein Tipp genügt und wird sofort gespeichert. */
function frageHtml(kf, eintrag, heute) {
  const opts = kf ? skalenWerte(kf) : [];
  if (!opts.length) return '';
  const v = eintrag?.values?.[kf.id];
  const da = hasValue(v);
  const titel = kf.id === 'f_belastung' ? 'Wie belastet fühlst du dich heute?' : `${esc(kf.name)} heute?`;
  const nSchnell = (state.config.schnellFelder ?? []).filter((id) => state.config.fields.some((f) => f.id === id && !f.hidden)).length;
  return `<section class="frage-karte kat-${kategorie(kf.group)}" aria-labelledby="frage-titel">
    <h2 id="frage-titel">${titel}</h2>
    <div class="frage-skala" role="group" aria-label="${esc(kf.name)}">${opts.map((o) => `<button type="button" data-act="w-wert" data-wert="${o}" class="${v === o ? 'on' : ''}" aria-pressed="${v === o}">${o}</button>`).join('')}</div>
    <div class="frage-enden" aria-hidden="true"><span>gar nicht</span><span>sehr stark</span></div>
    <p class="frage-danach" aria-live="polite">${da ? `${icon('check', 16)} Gespeichert. Danke – das reicht für heute.` : 'Ein Tipp reicht für heute.'}</p>
    <div class="frage-weiter">
      <button type="button" class="${da && eintrag?.status !== 'abgeschlossen' ? 'primary' : 'ghost'}" data-schnell>${icon('blitz', 18)}<span>Schnell-Karte${nSchnell ? `<small>${nSchnell} Fragen</small>` : ''}</span></button>
      <button type="button" class="ghost" data-act="open-day" data-date="${heute}">${icon('karte', 18)}<span>${eintrag?.status === 'abgeschlossen' ? 'Karte ansehen ✓' : 'Ganze Tageskarte'}</span></button>
    </div>
  </section>`;
}

/** Wert der Startseiten-Frage speichern (nochmal tippen = wieder leer) */
async function frageSpeichern(kf, wert) {
  const heute = todayISO();
  const stored = await db.getEntry(heute);
  const now = new Date().toISOString();
  const e = { date: heute, values: {}, skills: {}, status: 'entwurf', ...stored };
  e.values = { ...e.values, [kf.id]: e.values[kf.id] === wert ? null : wert };
  const sauber = cleanEntry(e);
  if (!Object.keys(sauber.values).length && !Object.keys(sauber.skills ?? {}).length && !stored) return;
  sauber.templateVersion = currentVersion(state.config).v;
  sauber.createdAt ??= now;
  sauber.updatedAt = now;
  await db.putEntry(sauber);
  erinnerungenAktualisieren();
  return sauber.values[kf.id] ?? null;
}
// Doppeltipp-Schutz: ein zweiter Tipp auf denselben Wert binnen 0,7 s nimmt ihn nicht gleich wieder zurück
let letzterTipp = { wert: null, zeit: 0 };

export async function renderWoche() {
  const start = E().wochenstart;
  const von = wochenbeginn(state.wocheDatum, start);
  const tage = Array.from({ length: 7 }, (_, i) => shiftDate(von, i));
  const alle = await db.getAllEntries();
  const byDate = new Map(alle.map((e) => [e.date, e]));
  const heute = todayISO();
  const istAktuell = tage.includes(heute);
  const eintraege = tage.map((d) => byDate.get(d));
  const kf = kennFeld();
  const heuteEintrag = byDate.get(heute);
  const fehlend = fehlendeTage(alle, heute);
  const ersterStart = alle.length === 0;
  // Sanfte Sicherungs-Erinnerung: ab 3 Karten, wenn nie oder vor über 30 Tagen gesichert (und nicht auf „später“ gestellt)
  const sicherungFaellig = alle.length >= 3
    && (!E().letzteSicherung || E().letzteSicherung < shiftDate(heute, -30))
    && !(E().sicherungSpaeter && E().sicherungSpaeter > heute);
  const offeneNotizen = (state.config.stundenNotizen ?? []).filter((n) => !n.erledigt).length;

  const status = (e) => (!e ? '' : e.status === 'abgeschlossen' ? 'fertig' : 'entwurf');
  // Reihenfolge nach Patienten-Feedback: erst die eine Frage, dann die Woche; Hinweise leise und unten
  $main.innerHTML = `
    ${istAktuell ? grussHtml() : ''}
    ${istAktuell ? frageHtml(kf, heuteEintrag, heute) : ''}
    ${istAktuell ? lueckenHtml(fehlend, !!heuteEintrag) : ''}
    <div class="wochenkopf">
      <button data-act="w-nav" data-delta="-7" aria-label="Vorige Woche">${icon('links')}</button>
      <div><b>${datumKurz(tage[0]).slice(0, 6)} – ${datumKurz(tage[6])}</b>
        <small>${WOCHENTAGE[start]} bis ${WOCHENTAGE[(start + 6) % 7]}</small></div>
      <button data-act="w-nav" data-delta="7" aria-label="Nächste Woche" ${istAktuell ? 'disabled' : ''}>${icon('rechts')}</button>
    </div>
    <div class="wochenstreifen" role="list" aria-label="Tage dieser Woche">${tage.map((d, i) => {
      const e = eintraege[i];
      const lbl = `${WOCHENTAGE[wochentag(d)]}: ${!e ? 'keine Karte' : e.status === 'abgeschlossen' ? 'abgeschlossen' : 'Entwurf'}`;
      return `<button role="listitem" class="${d === heute ? 'heute' : ''}" data-act="open-day" data-date="${d}" ${d > heute ? 'disabled' : ''} aria-label="${lbl}" title="${lbl}">
        <small>${WT_KURZ[wochentag(d)]}</small><span class="punkt ${status(e)}">${e?.status === 'abgeschlossen' ? icon('check', 16) : d.slice(8)}</span></button>`;
    }).join('')}</div>
    ${istAktuell ? '' : '<p class="zentriert"><button class="ghost klein" data-act="w-heute">Zur aktuellen Woche</button></p>'}
    ${istAktuell && ersterStart ? `
      <div class="karte einfuehrung">
        <h2>Willkommen in deinem Tagebuch</h2>
        <ul>
          <li><b>Jeden Tag eine Karte</b> – so ausführlich, wie es dir heute möglich ist. Die Schnell-Karte braucht nur sechs Antippen.</li>
          <li><b>Alles speichert automatisch</b> und bleibt nur auf diesem Gerät.</li>
          <li><b>Lücken sind okay.</b> Es gibt keine Serien und kein „verpasst“.</li>
        </ul>
        <p class="meta">Deine Karte (Mehr → Karte anpassen) kannst du jederzeit mit deiner Therapie anpassen. Hilfe in der Krise findest du immer über ♥ Hilfe.</p>
      </div>` : ''}
    ${istAktuell ? `
      <div class="schnellreihe zwei">
        <button data-act="w-skill">${icon('atem', 18)} Skill üben</button>
        <button data-merken>${icon('merken', 18)} Für die Stunde merken${offeneNotizen ? ` (${offeneNotizen})` : ''}</button>
      </div>` : ''}
    ${kf && !ersterStart ? `<div class="karte balkenkarte kat-${kategorie(kf.group)}"><div class="balken-skala"><span class="k-titel">${esc(kf.name)} pro Tag</span><span>Skala ${kf.min}–${kf.max}</span></div>
      <div class="balken">${tage.map((d, i) => {
        const v = eintraege[i]?.values[kf.id];
        const h = hasValue(v) ? Math.max(4, ((v - kf.min) / (kf.max - kf.min)) * 100) : 0;
        return `<div class="bal" title="${WOCHENTAGE[wochentag(d)]}: ${hasValue(v) ? v : 'kein Wert'}"><span class="bal-wert">${hasValue(v) ? v : ''}</span><span class="bal-saeule ${hasValue(v) ? '' : 'leer'}" style="height:calc((100% - 34px) * ${h / 100})"></span><small>${WT_KURZ[wochentag(d)]}</small></div>`;
      }).join('')}</div></div>` : ''}
    ${istAktuell && sicherungFaellig ? `
      <div class="sicherung-hinweis leise">
        <span>${icon('wolke', 20)}</span>
        <div><b>Sicherung</b>
          <small>${E().letzteSicherung ? `Zuletzt am ${datumKurz(E().letzteSicherung)}` : 'Noch keine'} · Deine Einträge liegen nur ${istNativ() ? 'in dieser App' : 'in diesem Browser'}.</small></div>
        <span class="sicherung-knoepfe"><button class="ghost klein" data-act="w-sichern-spaeter">Später</button><button class="ghost klein" data-act="w-sichern">Jetzt sichern</button></span>
      </div>` : ''}`;
}

// ---------- Verlauf: Wochenkarte wie auf Papier (Zeilen = Felder, Spalten = Tage, mit Zahlen) ----------
export async function renderVerlauf() {
  state.verlaufDatum ??= todayISO();
  const von = wochenbeginn(state.verlaufDatum, E().wochenstart);
  const tage = Array.from({ length: 7 }, (_, i) => shiftDate(von, i));
  const heute = todayISO();
  const istAktuell = tage.includes(heute);
  const alle = await db.getAllEntries();
  const byDate = new Map(alle.map((e) => [e.date, e]));
  const eintraege = tage.map((d) => byDate.get(d));
  const vorher = tage.map((d) => byDate.get(shiftDate(d, -7)));
  const gruppen = groupBy(
    state.config.fields.filter((f) => !f.hidden || eintraege.some((e) => hasValue(e?.values[f.id]))),
    (f) => f.group || 'Allgemein',
  );

  // Jede Zelle öffnet ihren Tag (Persona-Test: Tipp auf eine Zelle tat nichts)
  const td = (d, klasse, inhalt = '', extra = '') => (d > heute ? `<td class="${klasse}"${extra}>${inhalt}</td>`
    : `<td class="${klasse} tippbar" data-act="open-day" data-date="${d}"${extra}>${inhalt}</td>`);
  const zelle = (f, v, d) => {
    if (!hasValue(v)) return td(d, 'leer');
    if (f.type === 'yesno') return td(d, v ? 'ja' : 'nein', v ? '✓' : '–', ` aria-label="${v ? 'ja' : 'nein'}"`);
    if (f.type === 'scale') {
      const i = Math.max(0, Math.min(1, (v - f.min) / (f.max - f.min)));
      return td(d, 'skala', String(v).replace('.', ','), ` style="--i:${(i * 100).toFixed(0)}%"`);
    }
    if (istMinuten(f)) return td(d, 'zahl', esc(dauerText(v)));
    if (f.type === 'number') return td(d, 'zahl', String(v).replace('.', ','));
    const text = f.type === 'meds' ? v.map((m) => m.name).join(', ') : [].concat(v).join(', ');
    return td(d, 'notiz', '•', ` title="${esc(text)}" aria-label="Text: ${esc(text)}"`);
  };

  // Ein ruhiger Satz statt Bewertung: nur Durchschnitt dieser und der letzten Woche
  const kf = kennFeld();
  const schnitt = (liste) => {
    const w = liste.map((e) => e?.values[kf?.id]).filter(hasValue);
    return w.length ? (w.reduce((a, b) => a + b, 0) / w.length).toFixed(1).replace('.', ',') : null;
  };
  const jetzt = kf ? schnitt(eintraege) : null;
  const davor = kf ? schnitt(vorher) : null;
  const satz = jetzt ? `${esc(kf.name)} im Schnitt ${jetzt}${davor ? ` · Woche davor ${davor}` : ''}` : '';
  const anzahl = eintraege.filter(Boolean).length;

  $main.innerHTML = `
    <button class="primary bericht-knopf" data-act="w-pdf" data-von="${von}">${icon('pdf', 20)} Bericht für die Therapie (PDF)</button>
    <div class="wochenkopf">
      <button data-act="v-nav" data-delta="-7" aria-label="Vorige Woche">${icon('links')}</button>
      <div><b>${datumKurz(tage[0]).slice(0, 6)} – ${datumKurz(tage[6])}</b>
        <small>${anzahl ? `${anzahl} von 7 Tagen eingetragen` : 'keine Einträge'}</small></div>
      <button data-act="v-nav" data-delta="7" aria-label="Nächste Woche" ${istAktuell ? 'disabled' : ''}>${icon('rechts')}</button>
    </div>
    ${satz ? `<p class="verlauf-satz">${satz}</p>` : ''}
    <div class="tablewrap wochenkarte-wrap"><table class="wochenkarte">
      <thead><tr><th scope="col"><span class="nur-vorlesen">Feld</span></th>${tage.map((d, i) => `<th scope="col" class="${d === heute ? 'heute' : ''}">
        <button type="button" data-act="open-day" data-date="${d}" ${d > heute ? 'disabled' : ''} aria-label="${WOCHENTAGE[wochentag(d)]} öffnen">${WT_KURZ[wochentag(d)]}<small>${d.slice(8)}.</small>${eintraege[i]?.status === 'abgeschlossen' ? '<i aria-label="abgeschlossen">✓</i>' : ''}</button></th>`).join('')}</tr></thead>
      ${gruppen.map(([g, fs]) => `<tbody class="kat-${kategorie(g)}">
        <tr class="gruppe"><th colspan="8" scope="colgroup">${esc(g)}</th></tr>
        ${fs.map((f) => `<tr><th scope="row">${esc(f.name)}</th>${eintraege.map((e, i) => zelle(f, e?.values[f.id], tage[i])).join('')}</tr>`).join('')}
      </tbody>`).join('')}
      <tbody><tr class="gruppe"><th colspan="8" scope="colgroup">Skills</th></tr>
        <tr><th scope="row">Genutzte Skills</th>${eintraege.map((e, i) => { const n = Object.keys(e?.skills ?? {}).length; return n ? td(tage[i], 'zahl', n) : td(tage[i], 'leer'); }).join('')}</tr>
      </tbody>
    </table></div>
    <p class="meta">Ein Kästchen antippen öffnet die Karte dieses Tages. Je kräftiger die Farbe, desto höher der Wert. ✓ = ja, – = nein, • = Text eingetragen.</p>`;
}

aufKlick({
  'w-nav': (el) => { state.wocheDatum = shiftDate(state.wocheDatum, +el.dataset.delta); return renderWoche(); },
  'w-heute': () => { state.wocheDatum = todayISO(); return renderWoche(); },
  'v-nav': (el) => { state.verlaufDatum = shiftDate(state.verlaufDatum ?? todayISO(), +el.dataset.delta); return renderVerlauf(); },
  'w-wert': async (el) => {
    const kf = kennFeld();
    if (!kf) return;
    const wert = Number(el.dataset.wert);
    const jetzt = Date.now();
    if (letzterTipp.wert === wert && jetzt - letzterTipp.zeit < 700) return;
    letzterTipp = { wert, zeit: jetzt };
    const neu = await frageSpeichern(kf, wert);
    if (neu === null) toast('Zurückgenommen – noch kein Wert für heute');
    return renderWoche();
  },
  'w-pdf': async (el) => {
    state.pdf.von = el.dataset.von ?? wochenbeginn(state.wocheDatum, E().wochenstart);
    state.pdf.bis = shiftDate(state.pdf.von, 6);
    await nav.zeige('pdf');
    return pdfVorschau();
  },
  'w-sichern': async () => { await exportieren(); toast('Sicherung gespeichert – am besten an einen zweiten Ort kopieren'); return renderWoche(); },
  'luecke-spaeter': async () => { E().lueckeAusgeblendet = todayISO(); await saveConfig(); return renderWoche(); },
  'w-sichern-spaeter': async () => { E().sicherungSpaeter = shiftDate(todayISO(), 7); await saveConfig(); toast('Ich erinnere dich in einer Woche'); return renderWoche(); },
  'w-skill': () => openModal(`<h2>${icon('atem', 20)} Skill üben</h2>
      <p class="meta">Geführt, Schritt für Schritt. Am Ende kannst du den Skill in die heutige Karte eintragen.</p>${uebungenListe()}`),
});
