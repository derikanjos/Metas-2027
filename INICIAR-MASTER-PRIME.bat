@echo off
cd /d "%~dp0"
echo Master-Prime sera servido em http://localhost:8000
echo Mantenha esta janela aberta enquanto estiver usando o jogo.
echo Para encerrar, pressione Ctrl+C.
py -m http.server 8000
if errorlevel 1 python -m http.server 8000
pause
