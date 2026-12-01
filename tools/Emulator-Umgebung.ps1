# Gemeinsame Pfade fuer Emulator-Skripte. Gilt nur fuer das laufende Fenster.
$EmuZiel = 'D:\Programme\Portable\Android'
$jdk = Get-ChildItem "$EmuZiel\jdk" -Directory -ErrorAction SilentlyContinue | Select-Object -First 1
$env:JAVA_HOME         = if ($jdk) { $jdk.FullName } else { "$EmuZiel\jdk\jdk-21" }
$env:ANDROID_SDK_ROOT  = "$EmuZiel\sdk"
$env:ANDROID_HOME      = "$EmuZiel\sdk"
$env:ANDROID_USER_HOME = "$EmuZiel\home"      # sonst landet .android auf C:
$env:ANDROID_AVD_HOME  = "$EmuZiel\home\avd"
$env:Path = "$env:JAVA_HOME\bin;$EmuZiel\sdk\platform-tools;$EmuZiel\sdk\emulator;$env:Path"
