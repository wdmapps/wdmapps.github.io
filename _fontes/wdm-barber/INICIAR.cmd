@echo off
setlocal
cd /d "%~dp0"
if not exist "runtime\node.exe" (
  echo Extraia o ZIP inteiro antes de iniciar.
  pause
  exit /b 1
)
runtime\node.exe local.cjs --abrir
if errorlevel 1 pause
