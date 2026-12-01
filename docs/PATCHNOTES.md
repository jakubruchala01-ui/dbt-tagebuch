# Patchnotes DBT-Tagebuch

Neueste Version oben. Das Build-Skript legt den passenden Abschnitt als `Patchnotes.md` neben die APK.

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
