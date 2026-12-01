# Patchnotes DBT-Tagebuch

Neueste Version oben. Das Build-Skript legt den passenden Abschnitt als `Patchnotes.md` neben die APK.

## v0.2.1 (01.12.2026)
Funde der Persona-Tests im Emulator (Jonas, Thomas):
- „♥ Hilfe“ hat am Handy einen festen Platz rechts in der unteren Leiste – verdeckt keine Inhalte mehr.
- Fenster: das ♥ hat eine eigene Zeile oben und liegt nicht mehr über der Überschrift (z. B. „Skill üben“).
- Verlauf: jedes Kästchen der Wochenkarte öffnet den Tag; Ja/Nein als ✓/–, Text als •, nichts ragt mehr über den Rand.
- Frage auf „Heute“: versehentlicher Doppeltipp nimmt die Antwort nicht mehr zurück; Zurücknehmen zeigt „Zurückgenommen“.
- Ketten: „Zurück/Weiter“ bleiben immer an derselben Stelle über der Leiste.
- Schnell-Karte: Zurück-Taste auf Frage 1 speichert schon gewählte Antworten statt sie zu verwerfen.
- ?-Hilfe: neu „Wörter kurz erklärt“ (Skill, Drang, Kette, Verletzlichkeitsfaktoren, TIPP, Diary Card, Ø …).
- „?“ oben bleibt rund, auch bei großer Schrift. „Wieder als Entwurf öffnen“ heißt jetzt „Wieder bearbeiten“.
- Krisenfenster „Mich beruhigen“: Notfall-Skills eingeklappt statt langer Textliste.
- Texte: „Tageskarten“ statt „Diary Card“ in der App (im PDF bleibt der Fachbegriff für die Therapie).

## v0.2.0 (01.12.2026) – „Heute zuerst“
Neues Grundgerüst nach zwei Design-Gutachten und drei Patienten-Meinungen:
- Startseite „Heute“: oben eine Frage („Wie belastet fühlst du dich heute?“) mit großen Knöpfen 0–5. Ein Tipp wird sofort gespeichert („Danke – das reicht für heute“), nochmal tippen nimmt ihn zurück. Darunter Schnell-Karte und ganze Tageskarte.
- Startseite entrümpelt: keine Vergleichs-Kacheln („Vorwoche“) und keine doppelten Knöpfe mehr; Lücken als eine ruhige Zeile; Sicherungs-Hinweis leise ganz unten.
- Vier Reiter statt sechs: Heute · Verlauf · Ketten · Mehr. Bericht (PDF) groß oben im Verlauf und unter Mehr.
- Verlauf als Wochenkarte wie auf Papier: Zeilen = Felder, Spalten = Tage, mit Zahlen und Farbe; ein ruhiger Satz zum Durchschnitt; Woche blättern.
- Hilfe-Knopf „♥ Hilfe“ am Handy unten rechts in Daumennähe.
- Krisenfenster: „Was brauchst du gerade?“ mit großen Antworten (Notfallplan · Ich bin in Gefahr · Mit jemandem sprechen · Mich beruhigen); Notruf 112 immer sichtbar. Zurück-Taste führt zur Auswahl.
- Tageskarte: Zahlenreihe 0–5 statt − / Offen / +; ein Tipp setzt den Wert, nochmal tippen = wieder offen.
- Schnell-Karte beginnt bei der ersten offenen Frage.
- Datum überall deutsch (vorher z. B. 11/29/2026).
- Dunkelmodus: Notruf-Feld mit dunkler Schrift (vorher weiß auf hellem Orange).
- Mehr: Zeile „Deine Einträge bleiben nur auf diesem Handy · PIN · Inhalt schützen“.
- Bekannt: Statusleiste im Hellen weiterhin schlecht lesbar.

## v0.1.15 (01.12.2026)
Funde der Persona-Tests im Emulator (Jonas, Mira):
- Zurück-Taste des Handys funktioniert: schließt Fenster, geht in Schnell-Karte, Einführung und Verhaltenskette einen Schritt zurück, auf Unterseiten zur übergeordneten Seite, auf der Woche in den Hintergrund. Bei PIN-Sperre passiert nichts.
- „Inhalt schützen“ gilt jetzt sofort beim Start, auch während der Einführung (vorher dort immer an).
- Hinweis bei hohen Werten: „Hoch waren heute: …“ statt „Suizidgedanken war hoch“.
- Textverweis korrigiert: „Mehr → Karte anpassen“ statt „Mehr → Vorlage“.
- Kopfzeile, untere Leiste und „Karte abschließen“ sind deckend, nichts scheint mehr durch; „Karte abschließen“ bricht nicht mehr um.

## v0.1.14 (01.12.2026)
- Neu für Tests: Entwickleroptionen in lokal gebauten Test-APKs (Knopf „DEV“ unten links). Nicht in der Web-Version und nicht in GitHub-APKs:
  Testdaten laden · Zurücksetzen wie frisch installiert · Einführung erneut · Heute vortäuschen (±1/±7 Tage) · Erinnerung in 10 s · Zustand ins Protokoll · Fehlerprotokoll.
- Fernsteuerung für Tests am PC (`tools\entwickler\js.mjs`): führt Befehle in der Test-App im Emulator aus.
- Lokale Builds landen je Version in einem eigenen Ordner in Downloads, mit diesen Patchnotes.
- Bekannt: Statusleiste ist hell, ihre weißen Symbole sind schlecht lesbar.

## v0.1.13 (01.12.2026)
- Android 15: App liegt nicht mehr unter Status- und Gestenleiste (Uhrzeit überdeckte Titel und ♥, Gestenbalken lag über „Ketten“).
- Das ♥ erscheint im Text als Schriftzeichen statt als rotes Emoji.

## v0.1.12 (27.11.2026)
- Schnell-Karte und Einführung: Doppeltipp überspringt keine Frage mehr; „Überspringen“ ist ein leiser Knopf, „Weiter“ der deutliche.
- Einführung: gewählte Antwort wird kurz markiert, Knöpfe bleiben unten an derselben Stelle.
- Hinweis zum ♥ stimmt jetzt („oben in der App und in jedem Fenster“).
- Größere Tippflächen (Wochenpfeile, „Wie gestern“, Antwort-Knöpfe).
- „Ruhige Darstellung“ direkt unter Hell/Dunkel; Farbkreis im Hellen dezenter; Skill-Gruppen mit Pfeil.

## v0.1.11 (27.11.2026)
- Neues Aussehen: sanfte Pastell-Verläufe, Schrift Nunito, große Kacheln.
- Schnell-Karte Schritt für Schritt (eine Frage pro Bildschirm, Übersicht am Ende).
- Einführung als Vollbild mit großen Antworten.
- Schalter „Ruhige Darstellung“ (ohne Verläufe und Bewegung).
