@echo off
setlocal
cd /d "%~dp0"
echo Master-Prime sera servido em http://localhost:8000
echo Mantenha esta janela aberta enquanto estiver usando o jogo.
echo Para encerrar, pressione Ctrl+C.
set "PY_LAUNCHER=%LOCALAPPDATA%\Programs\Python\Launcher\py.exe"
if exist "%PY_LAUNCHER%" goto use_launcher
where py >nul 2>nul
if not errorlevel 1 goto use_path_launcher
set "PYTHON_EXE=%LOCALAPPDATA%\Programs\Python\Python313\python.exe"
if exist "%PYTHON_EXE%" goto use_python_exe
where python >nul 2>nul
if not errorlevel 1 goto use_path_python
echo Python 3 nao encontrado. Instale Python 3 e tente novamente.
pause
exit /b 1

:use_launcher
"%PY_LAUNCHER%" -3 -m http.server 8000 --bind 127.0.0.1
goto server_finished

:use_path_launcher
py -3 -m http.server 8000 --bind 127.0.0.1
goto server_finished

:use_python_exe
"%PYTHON_EXE%" -m http.server 8000 --bind 127.0.0.1
goto server_finished

:use_path_python
python -m http.server 8000 --bind 127.0.0.1

:server_finished
if errorlevel 1 echo O servidor foi encerrado ou nao conseguiu iniciar.
pause
