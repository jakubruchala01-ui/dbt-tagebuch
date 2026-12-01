@echo off
rem Doppelklick: APK hier bauen, nach Downloads legen und in den Emulator spielen.
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0APK-lokal-bauen.ps1" -Emulator %*
pause
