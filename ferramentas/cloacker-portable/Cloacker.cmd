@echo off
title Cloacker
cd /d "%~dp0"
set CLOACKER_FFMPEG=%~dp0bin\ffmpeg.exe
set CLOACKER_FFPROBE=%~dp0bin\ffprobe.exe
set ESTUDIO_PASTA=%~dp0
echo Iniciando o Cloacker...
echo.
"%~dp0bin\node.exe" servidor.mjs
echo.
echo Cloacker encerrado. Pode fechar esta janela.
pause >nul
