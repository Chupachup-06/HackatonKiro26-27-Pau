@echo off
rem Arranca la aplicacion. Con Python: servidor local y base de datos SQLite.
rem Sin Python: abre la aplicacion en modo navegador (los datos se guardan en este navegador).
cd /d "%~dp0"
set PY=
set PYARGS=
python --version >nul 2>nul && set PY=python
if not defined PY if exist "%LOCALAPPDATA%\Programs\Python\Python312\python.exe" set PY=%LOCALAPPDATA%\Programs\Python\Python312\python.exe
if not defined PY py -3 --version >nul 2>nul && (set PY=py) && (set PYARGS=-3)
if defined PY goto con_servidor
echo No se ha encontrado Python. Se abre la aplicacion en modo navegador.
start "" "%~dp0src\index.html"
goto fin
:con_servidor
start "" http://localhost:8000
"%PY%" %PYARGS% backend\servidor.py
:fin
pause
