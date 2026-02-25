@echo off
echo ==========================================
echo       Compilando para Android (.apk)
echo ==========================================
set "JAVA_HOME=C:\Program Files\Android\Android Studio\jbr"
set "PATH=%JAVA_HOME%\bin;%PATH%"

echo Usando JAVA_HOME: %JAVA_HOME%

echo [1/3] Building Vite...
call npx vite build
if %ERRORLEVEL% NEQ 0 (
    echo [ERRO] Vite build falhou.
    pause
    exit /b %ERRORLEVEL%
)

echo [2/3] Syncing Capacitor...
call npx cap sync
if %ERRORLEVEL% NEQ 0 (
    echo [ERRO] Capacitor sync falhou.
    pause
    exit /b %ERRORLEVEL%
)

echo [3/3] Building Android APK...
cd android
call gradlew assembleDebug
if %ERRORLEVEL% NEQ 0 (
    echo [ERRO] Gradle build falhou.
    pause
    exit /b %ERRORLEVEL%
)

echo [SUCESSO] APK gerado em android/app/build/outputs/apk/debug/
pause
