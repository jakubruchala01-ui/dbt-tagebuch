// Einführung beim ersten Start (Tour) und ?-Hilfe je Seite.
import { commitTemplate } from './model.js';
import { esc, toast, openModal, closeModal } from './ui.js';
import { E, state, saveConfig } from './kern.js';
import { presetFelder } from './vorlage.js';

/** Einführung beim ersten Start (4 Schritte, überspringbar). Sicherheit zuerst. */
export function zeigeHinweis() {
  // Wahl der Ausführlichkeit nur beim allerersten Start – später nie ungefragt die Karte umbauen
  const ersterStart = !E().hinweisGesehen;
  const schritte = [
    () => `<h2>Willkommen</h2>
      <p>Dieses Tagebuch hilft dir, dich selbst zu beobachten und deine Therapie vorzubereiten. Es stellt keine Diagnose und ersetzt keine Therapie.</p>
      <p><strong>In einer Krise</strong> oder wenn du daran denkst, dir etwas anzutun: Notruf <strong>112</strong> oder Telefonseelsorge <strong>0800 111 0 111</strong>
      (kostenlos, rund um die Uhr). Hilfe findest du jederzeit über <strong>♥ Hilfe</strong> – unten rechts und in jedem Fenster.</p>`,
    () => `<h2>Deine Daten gehören dir</h2>
      <p><strong>Deine Einträge bleiben nur auf diesem Gerät.</strong> Niemand sonst kann sie sehen – auch nicht die Entwickler, die Klinik oder eine andere Stelle.
      Es gibt keine Kopie im Internet.</p>
      <p>Das heißt aber auch: Geht das Gerät verloren oder wird die App gelöscht, sind die Einträge weg.
      <strong>Sichere sie deshalb regelmäßig:</strong> Mehr → Einstellungen &amp; Daten → Sicherung.</p>`,
    () => `<h2>Wie ausführlich möchtest du deine Karte?</h2>
      <p class="meta">Tippe eine Möglichkeit an – danach geht es weiter. Später jederzeit änderbar (Mehr → Karte anpassen), es wird nichts gelöscht.</p>
      <div class="vorlage-presets tour-wahl">
        <button type="button" data-tour-preset="einfach"><b>Einfach</b><small>Befinden, Dränge, Medikamente, Notizen, Skills</small></button>
        <button type="button" data-tour-preset="standard"><b>Standard</b><small>wie die Papier-Diary-Card</small></button>
        <button type="button" data-tour-preset="alles"><b>Ausführlich</b><small>alles zeigen</small></button>
      </div>`,
  ].filter((_, k) => k !== 2 || ersterStart).concat([
    () => `<h2>So findest du dich zurecht</h2>
      <ul class="tour-liste">
        <li><b>Heute</b> – eine Frage, ein Tipp reicht. Mehr geht mit der <b>Schnell-Karte</b> (etwa 30 Sekunden) oder der ganzen Tageskarte.</li>
        <li><b>Verlauf</b> – deine Woche wie auf der Papierkarte, und der Bericht für die Therapie.</li>
        <li><b>?</b> oben – erklärt die Seite, auf der du gerade bist.</li>
        <li><b>♥ Hilfe</b> – Hilfe in der Krise, immer erreichbar.</li>
      </ul>`,
  ]);
  let i = 0;
  return new Promise((resolve) => {
    const fertig = async () => {
      E().hinweisGesehen = true;
      await saveConfig();
      closeModal();
      resolve();
    };
    const zeigen = () => {
      const letzter = i === schritte.length - 1;
      const box = openModal(`${schritte[i]()}
        <div class="tour-punkte" aria-hidden="true">${schritte.map((_, k) => `<span class="${k === i ? 'an' : ''}"></span>`).join('')}</div>
        <span class="nur-vorlesen">Schritt ${i + 1} von ${schritte.length}</span>
        <div class="actions dialog-knoepfe">
          ${letzter ? '' : '<button class="ghost" id="tour-skip">Überspringen</button>'}
          ${i > 0 ? '<button class="ghost" id="tour-zurueck">Zurück</button>' : ''}
          <button class="primary" id="tour-weiter">${letzter ? 'Los geht’s' : 'Weiter'}</button>
        </div>`, { schliessbar: false, klasse: 'tour' });
      box.querySelector('#tour-skip')?.addEventListener('click', fertig);
      box.querySelector('#tour-zurueck')?.addEventListener('click', () => { i -= 1; zeigen(); });
      // Zurück-Taste des Handys: einen Schritt zurück, auf dem ersten Schritt nichts tun (Einführung nicht schließbar)
      box.addEventListener('zurueck', (e) => { e.preventDefault(); if (i > 0) { i -= 1; zeigen(); } });
      const ab = Date.now() + 400; // Doppeltipp überspringt keinen Schritt
      box.querySelector('#tour-weiter').addEventListener('click', () => { if (Date.now() < ab) return; if (letzter) fertig(); else { i += 1; zeigen(); } });
      let gewaehlt = false;
      box.querySelectorAll('[data-tour-preset]').forEach((b) => b.addEventListener('click', async () => {
        if (gewaehlt) return; // Doppelklick
        gewaehlt = true;
        b.classList.add('on'); // Wahl kurz sichtbar machen, dann weiter
        b.setAttribute('aria-pressed', 'true');
        const neu = presetFelder(b.dataset.tourPreset, state.config.fields);
        if (commitTemplate(state.config, neu)) await saveConfig();
        toast(`„${b.querySelector('b').textContent}“ gewählt`);
        const hier = i;
        await new Promise((r) => setTimeout(r, 450));
        if (i !== hier) return; // inzwischen schon weiter- oder zurückgegangen
        i = Math.min(i + 1, schritte.length - 1);
        zeigen();
      }));
    };
    zeigen();
  });
}

// ---------- ?-Hilfe je Seite ----------
const HILFE = {
  woche: ['Heute', 'Oben steht eine Frage. Ein Tipp reicht und wird sofort gespeichert; nochmal tippen nimmt ihn zurück.',
    'Mehr Zeit? Schnell-Karte (etwa 30 Sekunden) oder die ganze Tageskarte. Darunter deine Woche: Tag antippen öffnet ihn. Lücken sind okay.'],
  heute: ['Deine Tageskarte', 'Fülle aus, was heute wichtig war. Nichts ist Pflicht – „Offen“ heißt einfach: noch kein Wert.',
    'Die Zahlen 0–5 bedeuten von „gar nicht“ bis „sehr stark“; bei Drängen und Skills steht ein Wort dabei. Tipp auf eine Zahl setzt den Wert, nochmal tippen macht ihn wieder leer.',
    'Bei „Dränge & Verhalten“ tippst du nur an, was heute da war. Bei Skills tippst du die genutzten an und wählst darunter, wie gut sie geholfen haben.',
    'Alles speichert sich von selbst. Wenig Zeit? Die Schnell-Karte auf der Startseite dauert etwa 30 Sekunden.'],
  ketten: ['Verhaltensketten', 'Eine Kette hilft zu verstehen, wie es zu einem Problemverhalten kam: Auslöser, Gedanken, Gefühle, Handlung, Folgen.',
    'Du musst nicht alles auf einmal ausfüllen. Besprich die Kette am besten in deiner nächsten Stunde.'],
  verlauf: ['Verlauf', 'Eine Woche wie auf der Papierkarte: Zeilen sind deine Felder, Spalten die Tage. Je kräftiger die Farbe, desto höher der Wert.',
    'Mit den Pfeilen blätterst du zu früheren Wochen. Ein Kästchen oder den Tag oben antippen öffnet die Karte. Oben: Bericht für die Therapie als PDF.'],
  pdf: ['Bericht', 'Fasst deine Tageskarten übersichtlich für die Therapiestunde zusammen (in der Therapie heißt das oft „Diary Card“). Wähle den Zeitraum und was hinein soll.',
    'Zeige den Bericht in der Stunde oder drucke ihn aus. Bitte nicht per Messenger, Mail oder Cloud verschicken – er enthält Gesundheitsdaten.'],
  mehr: ['Mehr', 'Hier findest du alles Weitere: Bericht, Karte anpassen, Skills, Einstellungen und Datenschutz.'],
  vorlage: ['Karte anpassen', 'Hier legst du fest, was auf deiner Tageskarte steht. Am einfachsten: oben eine fertige Zusammenstellung wählen.',
    'Anpassen lohnt sich, wenn du etwas Bestimmtes beobachten willst – z. B. einen neuen Drang, den deine Therapeutin mit dir anschauen möchte.',
    'Nichts geht verloren: Ausgeblendetes verschwindet nur von der Karte, alte Einträge bleiben vollständig. Änderungen gelten nach „Speichern“.'],
  skills: ['Skills', 'Deine Liste der DBT-Skills. Ausgeblendete Skills erscheinen nicht mehr auf der Karte. Mit „Notfall“ markierte stehen im ♥-Fenster.'],
  daten: ['Einstellungen & Daten', 'Aussehen, Erinnerung, PIN, Notfallkontakte und deine Sicherung.',
    'Wichtig: Deine Einträge gibt es nur auf diesem Gerät. Exportiere regelmäßig eine Sicherung, sonst sind sie bei Verlust des Handys weg.'],
  datenschutz: ['Datenschutz', 'Hier steht ehrlich, was die App speichert, wo es liegt und was sie nicht tut.'],
};
// Fachwörter in einfacher Sprache (Persona-Test: Einsteiger verstehen sie nicht)
export const BEGRIFFE = [
  ['Skill', 'Eine Fertigkeit aus der DBT, die dir hilft, mit schwierigen Gefühlen oder Situationen umzugehen – z. B. ruhig atmen.'],
  ['Drang', 'Der starke Wunsch, etwas zu tun (z. B. dich zu verletzen) – auch wenn du es nicht tust.'],
  ['Problemverhalten', 'Etwas, das du tust und das dir auf Dauer schadet, z. B. dich verletzen oder viel trinken.'],
  ['Verhaltenskette (Kette)', 'Schritt für Schritt aufschreiben, wie es zu einem Problemverhalten kam. So siehst du, wo du beim nächsten Mal anders handeln kannst.'],
  ['Auslösendes Ereignis', 'Was direkt vorher passiert ist und die Kette angestoßen hat.'],
  ['Verletzlichkeitsfaktoren', 'Was dich an dem Tag empfindlicher gemacht hat, z. B. wenig Schlaf, Hunger, Schmerzen, Streit.'],
  ['Dissoziation', 'Sich wie neben sich, abwesend oder „nicht richtig da“ fühlen.'],
  ['Erdung (5-4-3-2-1)', 'Eine Übung, die dich über die Sinne ins Hier und Jetzt zurückholt.'],
  ['TIPP', 'Skills für sehr hohe Anspannung, die über den Körper wirken, z. B. kaltes Wasser, Bewegung, langsames Atmen.'],
  ['Notfallkoffer', 'Eine Sammlung von Dingen, die dir in einer Krise helfen, z. B. starke Gerüche, Kühlpack, Fotos.'],
  ['Achtsamkeit, Stresstoleranz, Emotionsregulation, Zwischenmenschliche Fertigkeiten', 'Die vier Bereiche, in die die DBT-Skills eingeteilt sind.'],
  ['Diary Card', 'So heißt die Tageskarte in der DBT-Therapie.'],
  ['Ø', 'Durchschnitt.'],
];
export const begriffeHtml = () => `<details class="begriffe"><summary>Wörter kurz erklärt</summary>
  <dl>${BEGRIFFE.map(([w, t]) => `<dt>${esc(w)}</dt><dd>${esc(t)}</dd>`).join('')}</dl></details>`;

export function zeigeHilfe() {
  const [titel, ...absaetze] = HILFE[state.view] ?? HILFE.woche;
  openModal(`<h2>${esc(titel)}</h2>${absaetze.map((a) => `<p>${esc(a)}</p>`).join('')}
    ${begriffeHtml()}
    <p class="meta">In einer Krise: ♥ Hilfe. Einführung wiederholen: Mehr → Einstellungen &amp; Daten.</p>
    <div class="actions"><button class="primary" data-modal-zu>Okay</button></div>`, { klasse: 'hilfe' });
}
