# Gemeinsame Pfade fuer Emulator-Skripte. Gilt nur fuer das laufende Fenster.
$EmuZiel = 'D:\Programme\Portable\Android'
$jdk = Get-ChildItem "$EmuZiel\jdk" -Directory -ErrorAction SilentlyContinue | Select-Object -First 1
$env:JAVA_HOME         = if ($jdk) { $jdk.FullName } else { "$EmuZiel\jdk\jdk-21" }
$env:ANDROID_SDK_ROOT  = "$EmuZiel\sdk"
$env:ANDROID_HOME      = "$EmuZiel\sdk"
$env:ANDROID_USER_HOME = "$EmuZiel\home"      # sonst landet .android auf C:
$env:ANDROID_AVD_HOME  = "$EmuZiel\home\avd"
$env:GRADLE_USER_HOME  = "$EmuZiel\gradle"    # Gradle-Cache nicht auf C:
$env:npm_config_cache  = "$EmuZiel\npm-cache"
$node = Get-ChildItem "$EmuZiel\node" -Directory -ErrorAction SilentlyContinue | Select-Object -First 1
$nodePfad = if ($node) { "$($node.FullName);" } else { '' }
$env:Path = "$env:JAVA_HOME\bin;$nodePfad$EmuZiel\sdk\platform-tools;$EmuZiel\sdk\emulator;$env:Path"
