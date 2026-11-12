@echo off
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
 echo Instale Node.js 20 ou superior em https://nodejs.org e abra novamente.
 pause
 exit /b 1
)
node companion.mjs --configurar
if errorlevel 1 goto erro
call npm install --omit=dev
if errorlevel 1 goto erro
start "" "%~dp0editar"
node companion.mjs --acompanhar
:erro
pause
