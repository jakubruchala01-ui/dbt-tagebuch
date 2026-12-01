# Richtet einen Android-Emulator zum Testen der APK ein (einmalig).
# Alles landet unter D:\Programme\Portable\Android - nichts auf C:, keine System-Umgebungsvariablen.
# Quellen: Google (Android-Kommandozeilenwerkzeuge) und Eclipse Adoptium (Java 21), beide per SHA256 geprueft.
# Die Android-Lizenzen bestaetigst du selbst im Fenster (das Skript stimmt nicht fuer dich zu).

$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'

$Ziel     = 'D:\Programme\Portable\Android'
$Abbild   = 'system-images;android-35;google_apis;x86_64'   # Android 15, ohne Play Store
$AvdName  = 'DBT-Test'
$Downloads = @(
  @{ Name = 'Android-Kommandozeilenwerkzeuge'
     Url  = 'https://dl.google.com/android/repository/commandlinetools-win-15859902_latest.zip'
     Sha  = '90ae805d20434428bffcb699c290860f19bb5f66a67e6b330067e3de801fb04a'
     Datei = 'commandlinetools-win.zip' },
  @{ Name = 'Java 21 (Eclipse Temurin)'
     Url  = 'https://github.com/adoptium/temurin21-binaries/releases/download/jdk-21.0.13.1%2B2/OpenJDK21U-jdk_x64_windows_hotspot_21.0.13.1_2.zip'
     Sha  = 'bbebea1469996b276683c9299c227b294f85c847039c82633218186a4ad4fbf2'
     Datei = 'jdk21.zip' }
)

. (Join-Path $PSScriptRoot 'Emulator-Umgebung.ps1')
New-Item -ItemType Directory -Force $Ziel, "$Ziel\_downloads", $env:ANDROID_AVD_HOME, $env:ANDROID_USER_HOME | Out-Null

# 1. Herunterladen und pruefen
foreach ($d in $Downloads) {
  $pfad = Join-Path "$Ziel\_downloads" $d.Datei
  if (-not (Test-Path $pfad)) {
    Write-Host "Lade $($d.Name) ..."
    Invoke-WebRequest -Uri $d.Url -OutFile $pfad -UseBasicParsing
  }
  $ist = (Get-FileHash $pfad -Algorithm SHA256).Hash.ToLower()
  if ($ist -ne $d.Sha) { throw "Pruefsumme falsch bei $($d.Name): $ist. Datei $pfad nicht verwenden." }
  Write-Host "OK  $($d.Name) (SHA256 stimmt)"
}

# 2. Entpacken (nur wenn noch nicht da)
if (-not (Test-Path "$env:JAVA_HOME\bin\java.exe")) {
  New-Item -ItemType Directory -Force "$Ziel\jdk" | Out-Null
  tar -xf "$Ziel\_downloads\jdk21.zip" -C "$Ziel\jdk"
}
if (-not (Test-Path "$Ziel\sdk\cmdline-tools\latest\bin\sdkmanager.bat")) {
  $tmp = "$Ziel\_downloads\cmdline-entpackt"
  New-Item -ItemType Directory -Force $tmp, "$Ziel\sdk\cmdline-tools" | Out-Null
  tar -xf "$Ziel\_downloads\commandlinetools-win.zip" -C $tmp
  Move-Item "$tmp\cmdline-tools" "$Ziel\sdk\cmdline-tools\latest"
}
. (Join-Path $PSScriptRoot 'Emulator-Umgebung.ps1')   # JAVA_HOME jetzt mit dem entpackten Ordner
& "$env:JAVA_HOME\bin\java.exe" -version

# 3. Lizenzen (du liest und bestaetigst selbst) und Pakete (~2 GB)
$sdk = "$Ziel\sdk\cmdline-tools\latest\bin\sdkmanager.bat"
& $sdk --sdk_root="$env:ANDROID_SDK_ROOT" --licenses
& $sdk --sdk_root="$env:ANDROID_SDK_ROOT" 'platform-tools' 'emulator' $Abbild

# 4. Testhandy anlegen (Pixel 7, Android 15)
$vorhanden = & "$Ziel\sdk\cmdline-tools\latest\bin\avdmanager.bat" list avd -c
if ($vorhanden -notcontains $AvdName) {
  'no' | & "$Ziel\sdk\cmdline-tools\latest\bin\avdmanager.bat" create avd -n $AvdName -k $Abbild -d pixel_7
}

# 5. Beschleunigung pruefen
$cpu = Get-CimInstance Win32_Processor | Select-Object -First 1
if (-not $cpu.VirtualizationFirmwareEnabled) {
  Write-Warning 'Virtualisierung (SVM) ist im BIOS noch aus. Ohne sie startet der Emulator nicht bzw. extrem langsam.'
}
& "$env:ANDROID_SDK_ROOT\emulator\emulator.exe" -accel-check
Write-Host "`nFertig. App aufspielen: tools\App-im-Emulator.bat"
