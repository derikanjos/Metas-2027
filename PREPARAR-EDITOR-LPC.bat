@echo off
setlocal
cd /d "%~dp0lpc-generator"
echo ==========================================
echo  PREPARANDO O EDITOR UNIVERSAL LPC
echo ==========================================
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js nao encontrado. Instale Node.js 22.19 ou superior.
  pause
  exit /b 1
)
node -e "const v=process.versions.node.split('.').map(Number); if(v[0]<22 || (v[0]===22 && v[1]<19)){console.error('Versao atual: '+process.version+'. Necessario Node.js 22.19 ou superior.');process.exit(1)}"
if errorlevel 1 (
  echo Atualize o Node.js e execute este arquivo novamente.
  pause
  exit /b 1
)
echo.
echo Instalando dependencias. Isso pode levar alguns minutos...
call npm ci --ignore-scripts --no-audit --no-fund
if errorlevel 1 (
  echo.
  echo Falha ao instalar dependencias. Verifique sua conexao e tente novamente.
  pause
  exit /b 1
)
echo.
echo Compilando o editor LPC...
call npm run build
if errorlevel 1 (
  echo.
  echo Falha na compilacao. Verifique as mensagens acima.
  pause
  exit /b 1
)
echo.
echo Editor LPC preparado com sucesso!
pause
