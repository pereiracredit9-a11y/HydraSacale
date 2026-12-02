@echo off
setlocal
title Hydra Scale - Backup do banco antigo
where node.exe >nul 2>nul
if errorlevel 1 (
  echo Node.js nao foi encontrado. Instale a versao LTS em https://nodejs.org
  pause
  exit /b 1
)
node.exe "%~dp003-BACKUP-BANCO.mjs"
set "BACKUP_RESULT=%ERRORLEVEL%"
pause
exit /b %BACKUP_RESULT%
