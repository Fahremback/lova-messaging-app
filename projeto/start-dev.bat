@echo off
chcp 65001 >nul
title Backend - Desenvolvimento

echo ========================================
echo 🔧 INICIANDO BACKEND EM MODO DEV
echo ========================================
echo.

REM Navegar para o diretório do backend
cd /d "%~dp0"

echo 📂 Diretório: %CD%
echo.

echo ⚙️  Executando: npm run dev
echo ℹ️  Nodemon ativo - auto-reload habilitado
echo.

REM Executar o comando de desenvolvimento
npm run dev

echo.
echo ========================================
echo ⚠️  O servidor foi encerrado
echo ========================================
pause
