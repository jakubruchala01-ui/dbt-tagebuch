# Baut die Test-APK hier auf dem PC (wie GitHub Actions, Testsignatur) und legt sie nach Downloads.
# Arbeitsordner: D:\Programme\Portable\Android\build\dbt (wird bei jedem Lauf aus dem Projekt aufgefrischt).
# -Emulator: danach gleich in den Emulator spielen.
# -Neu: Android-Projekt komplett neu erzeugen (z. B. nach Capacitor-Update).
param([switch]$Emulator, [switch]$Neu)

$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'Emulator-Umgebung.ps1')
$Projekt = Split-Path $PSScriptRoot -Parent
$Bau     = "$EmuZiel\build\dbt"
$Downloads = 'D:\Users\NIMGn\Downloads'
$start = Get-Date

function Pruefe($was) { if ($LASTEXITCODE -ne 0) { throw "$was fehlgeschlagen (Code $LASTEXITCODE)" } }

# 1. Projektdateien in den Arbeitsordner (android\ und node_modules\ bleiben dort erhalten)
New-Item -ItemType Directory -Force $Bau | Out-Null
foreach ($d in 'app', 'assets', 'native') {
  robocopy "$Projekt\$d" "$Bau\$d" /MIR /NFL /NDL /NJH /NJS /NP | Out-Null
  if ($LASTEXITCODE -ge 8) { throw "Kopieren von $d fehlgeschlagen" }
}
Copy-Item "$Projekt\package.json", "$Projekt\capacitor.config.json" $Bau -Force
Set-Location $Bau
# Nur lokal: Entwickleroptionen einbauen und WebView-Fernsteuerung (tools\entwickler\js.mjs) erlauben
Copy-Item "$PSScriptRoot\entwickler\entwickler.js" "$Bau\app\js\entwickler.js" -Force
$cfg = [IO.File]::ReadAllText("$Bau\capacitor.config.json") -replace '"webContentsDebuggingEnabled": false', '"webContentsDebuggingEnabled": true'
[IO.File]::WriteAllText("$Bau\capacitor.config.json", $cfg)

# 2. Abhaengigkeiten (nur wenn package.json sich geaendert hat)
$hash = (Get-FileHash package.json).Hash
if ($Neu -or -not (Test-Path node_modules) -or -not (Test-Path .pkghash) -or (Get-Content .pkghash) -ne $hash) {
  npm install --no-audit --no-fund; Pruefe 'npm install'
  Set-Content .pkghash $hash
}

# 3. Android-Projekt einmalig erzeugen
if ($Neu -and (Test-Path android)) { Rename-Item android ("android-alt-" + (Get-Date -Format 'yyyyMMdd-HHmmss')) }
if (-not (Test-Path android)) {
  npx cap add android; Pruefe 'cap add'
  npx capacitor-assets generate --android; Pruefe 'capacitor-assets'
}
# Anpassungen bei jedem Lauf (idempotent), wie in .github/workflows/android.yml
& {
  $ziel = Split-Path (Get-ChildItem android\app\src\main\java -Recurse -Filter MainActivity.java | Select-Object -First 1).FullName
  Copy-Item native\android\*.java $ziel -Force
  New-Item -ItemType Directory -Force android\app\src\main\res\xml | Out-Null
  Copy-Item native\android\res\xml\*.xml android\app\src\main\res\xml\ -Force
  $m = "$Bau\android\app\src\main\AndroidManifest.xml"   # .NET braucht volle Pfade
  $t = [IO.File]::ReadAllText($m)
  if ($t -match 'android:allowBackup=') { $t = $t -replace 'android:allowBackup="[a-z]*"', 'android:allowBackup="false"' }
  else { $t = $t -replace '<application', '<application android:allowBackup="false"' }
  $t = $t -replace ' android:dataExtractionRules="[^"]*"', '' -replace ' android:fullBackupContent="[^"]*"', ''
  $t = $t -replace '<application', '<application android:dataExtractionRules="@xml/data_extraction_rules" android:fullBackupContent="@xml/backup_rules"'
  [IO.File]::WriteAllText($m, $t)
}
npx cap sync android; Pruefe 'cap sync'

# 4. Version: Name aus git (z. B. v0.1.13-2-gabc), Code waechst mit der Zeit (Updates bleiben moeglich)
$name = (git -C $Projekt describe --tags --always --dirty 2>$null)
if (-not $name) { $name = 'lokal' }
# Haben sich seit dem letzten Tag nur Doku/Skripte geaendert (nicht die App), heisst der Build wie der Tag
$letzter = (git -C $Projekt describe --tags --abbrev=0 2>$null)
if ($letzter -and $name -ne $letzter) {
  # Zeilenende-Warnungen von git (stderr) duerfen den Bau nicht abbrechen
  $ErrorActionPreference = 'Continue'
  git -C $Projekt -c core.safecrlf=false diff --quiet $letzter -- app native package.json capacitor.config.json tools/entwickler 2>$null
  $gleich = $LASTEXITCODE -eq 0
  $ErrorActionPreference = 'Stop'
  if ($gleich) { $name = $letzter }
}
$code = [int](((Get-Date) - [datetime]'2026-01-01').TotalMinutes)
$g = "$Bau\android\app\build.gradle"
$t = [IO.File]::ReadAllText($g)
$t = $t -replace 'versionCode \d+', "versionCode $code" -replace 'versionName "[^"]*"', "versionName `"$name`""
[IO.File]::WriteAllText($g, $t)

# 5. Bauen
Push-Location android
.\gradlew.bat --no-daemon assembleDebug; $rc = $LASTEXITCODE
Pop-Location
if ($rc -ne 0) { throw "Gradle-Build fehlgeschlagen (Code $rc)" }

# 6. Eigener Ordner mit APK und Patchnotes (nie ueberschreiben: Zeitstempel im Namen).
#    Fertige Versionen (Name = Tag) nach Downloads, Zwischenstaende nach build\zwischenstaende (haelt Downloads sauber).
$zeit = Get-Date -Format 'yyyy-MM-dd HH-mm'
$ablage = if ($name -match '^v\d+\.\d+\.\d+$') { $Downloads } else { "$EmuZiel\build\zwischenstaende" }
New-Item -ItemType Directory -Force $ablage | Out-Null
$ordner = Join-Path $ablage "DBT-Tagebuch $name ($zeit)"
if (Test-Path $ordner) { $ordner += ' ' + (Get-Date -Format 'ss') }
New-Item -ItemType Directory $ordner | Out-Null
$apk = Join-Path $ordner "DBT-Tagebuch-$name.apk"
Copy-Item android\app\build\outputs\apk\debug\app-debug.apk $apk

# Patchnotes: Abschnitt der letzten Version aus docs\PATCHNOTES.md, dazu Aenderungen seit diesem Tag
$tag = (git -C $Projekt describe --tags --abbrev=0 2>$null)
$alle = [IO.File]::ReadAllText("$Projekt\docs\PATCHNOTES.md")
$abschnitt = if ($tag -and $alle -match "(?ms)^## $([regex]::Escape($tag))\b.*?(?=^## |\z)") { $Matches[0].Trim() } else { "## $name`n(keine Patchnotes gefunden)" }
$text = "# DBT-Tagebuch $name`nGebaut: $zeit (lokaler Test-Build mit Entwickleroptionen, Testsignatur)`n`n$abschnitt`n"
if ($tag -and $name -ne $tag) {
  $seit = git -C $Projekt log --format='- %s (%h)' "$tag..HEAD"
  $text += "`n## Seit $tag (noch nicht als Version veroeffentlicht)`n"
  if ($seit) { $text += ($seit -join "`n") + "`n" }
  if ($name -like '*-dirty') { $text += "- dazu nicht committete Aenderungen im Arbeitsordner`n" }
}
[IO.File]::WriteAllText((Join-Path $ordner 'Patchnotes.md'), $text)
Write-Host ("`nFertig in {0:N0} s: {1}" -f ((Get-Date) - $start).TotalSeconds, $ordner)

if ($Emulator) { & (Join-Path $PSScriptRoot 'App-im-Emulator.ps1') -Apk $apk }
