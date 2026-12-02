@echo off
setlocal
title Hydra Scale - Importacao no NOVO Supabase
where node.exe >nul 2>nul
if errorlevel 1 (
 echo Node.js nao foi encontrado.
 pause
 exit /b 1
)
node.exe "%~dp004-IMPORTAR-DADOS.mjs"
set "IMPORT_RESULT=%ERRORLEVEL%"
pause
exit /b %IMPORT_RESULT%
