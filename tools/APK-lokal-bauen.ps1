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

# 6. Nach Downloads (nie ueberschreiben: Zeitstempel im Namen)
$apk = Join-Path $Downloads ("DBT-Tagebuch-lokal-$name-" + (Get-Date -Format 'yyyyMMdd-HHmm') + '.apk')
if (Test-Path $apk) { $apk = $apk -replace '\.apk$', ('-' + (Get-Date -Format 'ss') + '.apk') }
Copy-Item android\app\build\outputs\apk\debug\app-debug.apk $apk
Write-Host ("`nFertig in {0:N0} s: {1}" -f ((Get-Date) - $start).TotalSeconds, $apk)

if ($Emulator) { & (Join-Path $PSScriptRoot 'App-im-Emulator.ps1') -Apk $apk }
