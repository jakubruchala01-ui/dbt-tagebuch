@echo off
rem Doppelklick: neueste DBT-Tagebuch-APK aus Downloads in den Emulator spielen.
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0App-im-Emulator.ps1" %*
pause
