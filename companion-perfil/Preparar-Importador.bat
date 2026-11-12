@echo off
setlocal
cd /d "%~dp0"
where py >nul 2>nul
if not errorlevel 1 (
  py -3 -m venv .venv
) else (
  where python >nul 2>nul
  if errorlevel 1 (
    echo Instale Python 3.10 ou mais novo pelo site oficial e abra este arquivo novamente.
    start "" https://www.python.org/downloads/windows/
    pause
    exit /b 1
  )
  python -m venv .venv
)
if errorlevel 1 goto falha
.venv\Scripts\python.exe -m pip install -r requirements.txt
if errorlevel 1 goto falha
echo Pronto. Abra Iniciar-Importador.bat. Para destaques, use Entrar-no-Instagram.bat primeiro.
pause
exit /b 0
:falha
echo A preparacao falhou. Confira sua conexao e a instalacao do Python.
pause
exit /b 1
