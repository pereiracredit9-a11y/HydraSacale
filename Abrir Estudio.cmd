@echo off
title Estudio de Conteudo
cd /d "%~dp0"
where node >nul 2>nul || (echo Falta instalar o Node.js: https://nodejs.org & pause & exit /b 1)
node server.mjs
pause
