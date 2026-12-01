// Fernsteuerung der Test-App im Emulator: führt JavaScript in der App aus und gibt das Ergebnis als JSON aus.
// Nur für lokale Test-Builds (dort ist WebView-Debugging an). Beispiel:
//   node tools/entwickler/js.mjs "await dev.zustand()"
//   node tools/entwickler/js.mjs "document.querySelector('h2')?.textContent"
import { execFileSync } from 'node:child_process';

const ADB = process.env.ADB ?? 'D:\\Programme\\Portable\\Android\\sdk\\platform-tools\\adb.exe';
const PORT = 9333;
const ausdruck = process.argv.slice(2).join(' ');
if (!ausdruck) { console.error('Aufruf: node js.mjs "<JavaScript>"'); process.exit(2); }

const adb = (...a) => execFileSync(ADB, a, { encoding: 'utf8' }).trim();
const pid = adb('shell', 'pidof', 'de.dbttagebuch.app');
if (!pid) { console.error('App läuft nicht im Emulator.'); process.exit(1); }
adb('forward', `tcp:${PORT}`, `localabstract:webview_devtools_remote_${pid.split(/\s+/)[0]}`);

const seiten = await (await fetch(`http://127.0.0.1:${PORT}/json`)).json();
const seite = seiten.find((s) => s.type === 'page' && s.url.startsWith('https://localhost')) ?? seiten[0];
if (!seite) { console.error('Keine Seite gefunden – ist es ein lokaler Test-Build?'); process.exit(1); }

const ws = new WebSocket(seite.webSocketDebuggerUrl);
await new Promise((ok, fehler) => { ws.onopen = ok; ws.onerror = fehler; });
const antwort = new Promise((ok) => { ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id === 1) ok(d); }; });
ws.send(JSON.stringify({ id: 1, method: 'Runtime.evaluate', params: {
  expression: `(async () => (${ausdruck}))()`, awaitPromise: true, returnByValue: true, userGesture: true,
} }));
const uhr = setTimeout(() => { console.error('Zeitüberschreitung (30 s)'); process.exit(1); }, 30000);
const d = await antwort;
clearTimeout(uhr);
ws.close();
if (d.result?.exceptionDetails) { console.error('Fehler:', d.result.exceptionDetails.exception?.description ?? d.result.exceptionDetails.text); process.exit(1); }
console.log(JSON.stringify(d.result?.result?.value ?? null, null, 2));
process.exit(0);
