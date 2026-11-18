@echo off
title Preparar importador Telegram - Seu Estudio
cd /d "%~dp0"
where py >nul 2>nul
if errorlevel 1 (set "PYTHON_CMD=python") else (set "PYTHON_CMD=py -3")
%PYTHON_CMD% -m venv .venv
if errorlevel 1 goto falhou
.venv\Scripts\python.exe -m pip install -r requirements.txt
if errorlevel 1 goto falhou
.venv\Scripts\python.exe -m unittest -v test_transferidor
if errorlevel 1 goto falhou
echo Preparado. Execute Iniciar-Importador.cmd.
pause
exit /b 0
:falhou
echo Falha. Instale Python 3.10 ou mais recente, com acesso a internet, e tente novamente.
pause
exit /b 1
