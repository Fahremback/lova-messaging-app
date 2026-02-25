@echo off
cd /d "%~dp0"
echo ==========================================
echo       Compilando para Windows (.exe)
echo ==========================================
set CSC_IDENTITY_AUTO_DISCOVERY=false

echo [1/2] Building Vite...
call npm run build
if %ERRORLEVEL% NEQ 0 (
    echo [ERRO] Vite build falhou.
    pause
    exit /b %ERRORLEVEL%
)

echo [2/2] Running Electron Builder...
call npx electron-builder
if %ERRORLEVEL% NEQ 0 (
    echo [ERRO] Electron Builder falhou.
    pause
    exit /b %ERRORLEVEL%
)

echo [SUCESSO] EXE gerado na pasta release.
pause
