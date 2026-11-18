@echo off
title Importador Telegram - Seu Estudio
cd /d "%~dp0"
if not exist ".venv\Scripts\python.exe" (
echo Execute Preparar-Importador.cmd primeiro.
pause
exit /b 1
)
.venv\Scripts\python.exe transferidor.py
pause
