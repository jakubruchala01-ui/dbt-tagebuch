# Spielt die neueste DBT-Tagebuch-APK in den Emulator und startet sie.
# Nimmt -Apk <Pfad>, sonst die neueste DBT-Tagebuch*.apk oder DBT-Tagebuch-APK*.zip aus Downloads.
# Im Emulator liegen nur Testdaten. Passt die Signatur nicht (jede GitHub-Test-APK hat eine eigene),
# wird die alte Version im Emulator deinstalliert - nur dort, nie auf dem Handy.
param([string]$Apk)

$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'Emulator-Umgebung.ps1')
$AppId = 'de.dbttagebuch.app'
$AvdName = 'DBT-Test'

if (-not $Apk) {
  $neueste = Get-ChildItem 'D:\Users\NIMGn\Downloads' -File -Recurse -Depth 1 |
    Where-Object { $_.Name -like 'DBT-Tagebuch*.apk' -or $_.Name -like 'DBT-Tagebuch-APK*.zip' } |
    Sort-Object LastWriteTime -Descending | Select-Object -First 1
  if (-not $neueste) { throw 'Keine DBT-Tagebuch-APK in Downloads gefunden. Mit -Apk <Pfad> angeben.' }
  $Apk = $neueste.FullName
}
if ($Apk -like '*.zip') {
  $aus = "$EmuZiel\apk\" + [IO.Path]::GetFileNameWithoutExtension($Apk) + '-' + (Get-Date -Format 'yyyyMMdd-HHmmss')
  New-Item -ItemType Directory -Force $aus | Out-Null
  tar -xf $Apk -C $aus
  $Apk = (Get-ChildItem $aus -Filter *.apk -Recurse | Select-Object -First 1).FullName
}
Write-Host "APK: $Apk"
$ErrorActionPreference = 'Continue'   # adb schreibt Hinweise nach stderr; Fehler pruefen wir selbst

# Emulator starten, falls keiner laeuft
$laeuft = (adb devices) -match '^emulator-\d+\s+device'
if (-not $laeuft) {
  Write-Host 'Starte Emulator ...'
  Start-Process -FilePath "$env:ANDROID_SDK_ROOT\emulator\emulator.exe" -ArgumentList '-avd', $AvdName
  adb wait-for-device
  do { Start-Sleep 2; $fertig = (adb shell getprop sys.boot_completed 2>$null) } until ($fertig -match '1')
}

# Installieren: erst als Update, bei anderer Signatur neu
$r = adb install -r $Apk 2>&1 | Out-String
if ($r -notmatch 'Success') {
  if ($r -match 'INSTALL_FAILED_UPDATE_INCOMPATIBLE|signatures do not match') {
    Write-Host 'Andere Signatur - alte Test-Version im Emulator wird ersetzt.'
    adb uninstall $AppId | Out-Null
    $r = adb install $Apk 2>&1 | Out-String
  }
  if ($r -notmatch 'Success') { throw "Installation fehlgeschlagen:`n$r" }
}
cmd /c "adb shell monkey -p $AppId -c android.intent.category.LAUNCHER 1 >nul 2>&1"
Write-Host 'App laeuft im Emulator.'
