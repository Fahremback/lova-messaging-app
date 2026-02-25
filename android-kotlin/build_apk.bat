@echo off
cd /d "%~dp0"
call gradlew.bat assembleDebug
echo.
echo APK gerado em: app\build\outputs\apk\debug\app-debug.apk
pause
