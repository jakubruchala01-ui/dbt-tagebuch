// Entwickleroptionen – NUR in lokal gebauten Test-APKs (tools\APK-lokal-bauen.ps1 kopiert diese Datei nach app/js/).
// Web-Version und GitHub-APKs enthalten sie nicht. Alles hier arbeitet nur mit Testdaten.
// Steuerung: Knopf „DEV“ unten links, oder per Fernsteuerung (tools\entwickler\js.mjs) über window.dev.
import * as db from './db.js';
import { createInitialConfig, shiftDate, todayISO, commitTemplate, clone } from './model.js';
import { openModal, closeModal, toast, frage, esc } from './ui.js';
import { state, E, saveConfig } from './kern.js';

const LS_TAGE = 'dev.datumVersatz';
const fehler = [];
let ctx = {};

// ---------- 1. Fehlerprotokoll ----------
function fehlerMitschreiben() {
  const merk = (art, text) => {
    fehler.push({ zeit: new Date().toISOString(), art, text: String(text).slice(0, 500) });
    console.log(`[DEV-FEHLER] ${art}: ${text}`);
  };
  window.addEventListener('error', (e) => merk('error', `${e.message} @ ${e.filename}:${e.lineno}`));
  window.addEventListener('unhandledrejection', (e) => merk('promise', e.reason?.stack ?? e.reason));
}

// ---------- 2. Datum vortäuschen ----------
const EchtesDatum = Date;
function datumVersetzen(tage) {
  const off = tage * 864e5;
  if (!tage) { window.Date = EchtesDatum; }
  else {
    class TestDatum extends EchtesDatum {
      constructor(...a) { if (a.length === 0) super(EchtesDatum.now() + off); else super(...a); }
      static now() { return EchtesDatum.now() + off; }
    }
    window.Date = TestDatum;
  }
  try { tage ? localStorage.setItem(LS_TAGE, String(tage)) : localStorage.removeItem(LS_TAGE); } catch {}
  state.date = todayISO();
  state.wocheDatum = todayISO();
  abzeichen();
}

// ---------- 3. Testdaten (deterministisch, wie pruefung.js) ----------
function seed(n) { return () => { n |= 0; n = (n + 0x6D2B79F5) | 0; let t = Math.imul(n ^ (n >>> 15), 1 | n); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export function testSicherung() {
  const r = seed(7);
  const heute = todayISO();
  const c = createInitialConfig();
  c.versions[0].savedAt = '2026-10-01T10:00:00.000Z';
  const wert = (f, i) => {
    if (f.type === 'scale') return f.min + Math.floor(r() * ((f.max - f.min) / f.step + 1)) * f.step;
    if (f.type === 'yesno') return r() > 0.5;
    if (f.type === 'number') return f.unit === 'Minuten' ? 30 + Math.floor(r() * 400) : Math.floor(r() * 5);
    if (f.type === 'text') return `Test-Notiz ${i} – ${f.name}`;
    if (f.type === 'auswahl') return f.mehrfach ? (f.optionen ?? []).slice(0, 2) : (f.optionen ?? [])[0];
    if (f.type === 'meds') return [{ name: 'Testmittel', dose: 50, unit: 'mg' }];
    return null;
  };
  const entries = [];
  const machen = (i, version, felder) => {
    const date = shiftDate(heute, -i);
    const values = {};
    felder.filter((f) => !f.hidden).forEach((f) => { if (r() > 0.25) { const v = wert(f, i); if (v !== null && v !== undefined) values[f.id] = v; } });
    const skills = {};
    c.skills.filter(() => r() > 0.85).slice(0, 4).forEach((s) => { skills[s.id] = { used: true, rating: Math.floor(r() * 6) }; });
    entries.push({ date, values, skills, status: r() > 0.3 ? 'abgeschlossen' : 'entwurf', templateVersion: version,
      createdAt: '2026-10-01T10:00:00.000Z', updatedAt: '2026-10-01T10:00:00.000Z' });
  };
  for (let i = 40; i >= 20; i--) if (![25, 31, 32].includes(i)) machen(i, 1, c.fields);
  const neu = clone(c.fields);
  neu.find((f) => f.id === 'f_angenehm').hidden = true;
  neu.push({ id: 'f_test_neu', name: 'Testskala Anspannung', type: 'scale', min: 0, max: 5, step: 1, group: 'Befinden', hint: '', hidden: false });
  commitTemplate(c, neu);
  c.versions[1].savedAt = '2026-10-20T10:00:00.000Z';
  for (let i = 19; i >= 1; i--) if (![3, 9, 10].includes(i)) machen(i, 2, c.fields);
  c.einstellungen = { ...c.einstellungen, wochenstart: 1, pin: null, hinweisGesehen: true, inhaltSchuetzen: false,
    notfallPlan: 'Test-Plan: kaltes Wasser\nTest-Person anrufen', tonfall: 'klar',
    notfallKontakte: [{ name: 'Test-Kontakt', nummer: '0151 000000', info: 'abends' }], letzteSicherung: shiftDate(heute, -45) };
  c.stundenNotizen = [{ id: 'n_t1', text: 'Testfrage eins', datum: shiftDate(heute, -5), erledigt: false }];
  c.luecken = { [shiftDate(heute, -10)]: { grund: 'keine Kraft', text: 'Test' } };
  c.profil = { name: 'Testperson' };
  const ketten = [{ id: 'k_t1', date: shiftDate(heute, -4), titel: 'Testkette', status: 'fertig', archiviert: false, problem: 'Test-Problem',
    ausloeser: 'Test-Auslöser', verletzlichkeit: 'wenig Schlaf', glieder: [{ art: 'gedanke', text: 'Test-Gedanke' }, { art: 'gefuehl', text: 'Test-Gefühl' }],
    folgenKurz: 'kurz', folgenLang: 'lang', loesung: 'STOP', skills: [c.skills[0].id], vorbeugung: 'früh schlafen', wiedergutmachung: '' }];
  return { config: c, entries, ketten };
}

// ---------- Aktionen (auch über window.dev erreichbar) ----------
const neuStarten = () => location.reload();
export const aktionen = {
  /** Testdaten laden (ersetzt alles). */
  async testdaten(ohneFrage = false) {
    if (!ohneFrage && !(await frage('Alle Daten in dieser Test-App durch Testdaten ersetzen?', { titel: 'Testdaten', ja: 'Ersetzen' }))) return false;
    const t = testSicherung();
    await db.replaceAll(t.config, t.entries, t.ketten);
    neuStarten();
    return true;
  },
  /** Wie frisch installiert: leere Daten, Einführung beim nächsten Start. */
  async zuruecksetzen(ohneFrage = false) {
    if (!ohneFrage && !(await frage('Alles löschen und wie frisch installiert starten?', { titel: 'Zurücksetzen', ja: 'Zurücksetzen' }))) return false;
    const c = createInitialConfig();
    // Bildschirmschutz für Tests aus, sonst sind alle Bildschirmfotos schwarz (Fund Agent „Mira“, 01.12.2026)
    c.einstellungen = { ...c.einstellungen, inhaltSchuetzen: false };
    await db.replaceAll(c, [], []);
    try { localStorage.clear(); } catch {}
    neuStarten();
    return true;
  },
  /** Einführung (Tour) erneut zeigen, Daten bleiben. */
  async tour() { E().hinweisGesehen = false; await saveConfig(); neuStarten(); },
  /** Heute um n Tage verschieben (0 = echtes Datum). */
  async datum(tage = 0) { datumVersetzen(Number(tage) || 0); await ctx.nav?.neuZeichnen?.(); return todayISO(); },
  /** Mitteilung in n Sekunden (prüft Erinnerungen ohne Warten). */
  async mitteilung(sek = 10) {
    const LN = window.Capacitor?.Plugins?.LocalNotifications;
    if (!LN) return 'kein Plugin';
    const p = await LN.requestPermissions?.();
    await LN.schedule({ notifications: [{ id: 99999, title: 'Tagebuch', body: 'Test-Erinnerung (Entwickler)', schedule: { at: new Date(EchtesDatum.now() + sek * 1000), allowWhileIdle: true }, extra: { ziel: 'heute' } }] });
    return `geplant in ${sek} s (${p?.display ?? '?'})`;
  },
  /** Zustand kurz zusammengefasst (auch ins Logcat). */
  async zustand() {
    const eintraege = await db.getAllEntries();
    const ketten = await db.getAllKetten();
    const z = {
      version: ctx.version ?? '?', heute: todayISO(), datumVersatz: Number(localStorage.getItem(LS_TAGE) || 0),
      ansicht: state.view, tag: state.date, eintraege: eintraege.length, erster: eintraege[0]?.date, letzter: eintraege.at(-1)?.date,
      ketten: ketten.length, vorlageVersion: state.config.versions.length, felder: state.config.fields.length,
      design: E().design, pin: !!E().pin, schutz: E().inhaltSchuetzen !== false, tour: !E().hinweisGesehen, fehler: fehler.length,
      fenster: document.querySelector('#modal:not([hidden]) h2')?.textContent?.trim() ?? null,
      breite: innerWidth, hoehe: innerHeight,
    };
    console.log('[DEV-ZUSTAND] ' + JSON.stringify(z));
    return z;
  },
  fehler: () => fehler.slice(),
  /** Ansicht wechseln (woche, heute, ketten, verlauf, pdf, mehr, vorlage, skills, daten, datenschutz). */
  async zeige(ansicht) { await ctx.show?.(ansicht, { force: true }); return state.view; },
};

// ---------- Oberfläche ----------
function abzeichen() {
  const b = document.getElementById('dev-knopf');
  if (!b) return;
  const t = Number(localStorage.getItem(LS_TAGE) || 0);
  b.textContent = t ? `DEV ${t > 0 ? '+' : ''}${t}T` : 'DEV';
}
function panel() {
  const t = Number(localStorage.getItem(LS_TAGE) || 0);
  const box = openModal(`<h2>Entwickleroptionen</h2>
    <p class="meta">Nur in lokalen Test-Builds. Nicht mit echten Daten benutzen.</p>
    <div class="dev-liste">
      <button data-dev="testdaten">Testdaten laden<small>40 Tage, 2 Vorlagen, 1 Kette – ersetzt alles</small></button>
      <button data-dev="zuruecksetzen">Zurücksetzen<small>wie frisch installiert, mit Einführung</small></button>
      <button data-dev="tour">Einführung erneut zeigen<small>Daten bleiben</small></button>
      <div class="dev-datum"><span>Heute vortäuschen: <b>${t ? `${t > 0 ? '+' : ''}${t} Tage` : 'echt'}</b> (${todayISO()})</span>
        <div><button data-dev-tage="-7">−7</button><button data-dev-tage="-1">−1</button><button data-dev-tage="0">echt</button><button data-dev-tage="1">+1</button><button data-dev-tage="7">+7</button></div></div>
      <button data-dev="mitteilung">Erinnerung in 10 s<small>prüft Mitteilungen ohne Warten</small></button>
      <button data-dev="zustand">Zustand ins Protokoll<small>Logcat: [DEV-ZUSTAND]</small></button>
      <button data-dev="fehlerzeigen">Fehlerprotokoll (${fehler.length})<small>JS-Fehler seit dem Start</small></button>
    </div>
    <div class="actions"><button class="primary" data-modal-zu>Schließen</button></div>`, { klasse: 'dev' });
  box.addEventListener('click', async (e) => {
    const tg = e.target.closest('[data-dev-tage]');
    if (tg) { const tage = tg.dataset.devTage === '0' ? 0 : t + Number(tg.dataset.devTage); closeModal(); await aktionen.datum(tage); toast(`Heute = ${todayISO()}`); return; }
    const b = e.target.closest('[data-dev]');
    if (!b) return;
    const a = b.dataset.dev;
    if (a === 'fehlerzeigen') {
      openModal(`<h2>Fehlerprotokoll</h2>${fehler.length ? `<ul>${fehler.map((f) => `<li><small>${esc(f.zeit)} ${esc(f.art)}</small><br>${esc(f.text)}</li>`).join('')}</ul>` : '<p>Keine Fehler.</p>'}
        <div class="actions"><button class="primary" data-modal-zu>OK</button></div>`, { klasse: 'dev' });
      return;
    }
    closeModal();
    const r = await aktionen[a]();
    if (a === 'zustand') toast('Zustand im Protokoll');
    if (a === 'mitteilung') toast(String(r));
  });
}

export async function start(c = {}) {
  ctx = c;
  fehlerMitschreiben();
  try { ctx.version = (await window.Capacitor?.Plugins?.App?.getInfo?.())?.version; } catch {}
  const t = Number(localStorage.getItem(LS_TAGE) || 0);
  const knopf = document.createElement('button');
  knopf.id = 'dev-knopf';
  knopf.type = 'button';
  knopf.setAttribute('aria-label', 'Entwickleroptionen');
  knopf.addEventListener('click', panel);
  document.body.append(knopf);
  const css = document.createElement('style');
  css.textContent = `#dev-knopf{position:fixed;left:6px;bottom:calc(var(--nav-h,64px) + 84px);z-index:50;min-height:32px;padding:4px 10px;border-radius:12px;
    border:1px dashed #b06;background:#fff3f8;color:#900;font:700 .75rem system-ui;opacity:.85}
    .dev-liste{display:grid;gap:8px}.dev-liste>button{display:flex;flex-direction:column;align-items:flex-start;text-align:left;min-height:52px}
    .dev-liste small{color:var(--leise);font-weight:400}.dev-datum{display:grid;gap:6px;padding:8px 0}.dev-datum div{display:flex;gap:6px}.dev-datum button{flex:1;min-height:44px}`;
  document.head.append(css);
  if (t) { datumVersetzen(t); await ctx.nav?.neuZeichnen?.(); } else abzeichen();
  window.dev = aktionen;
  console.log(`[DEV] Entwickleroptionen aktiv (${ctx.version ?? '?'})`);
}
