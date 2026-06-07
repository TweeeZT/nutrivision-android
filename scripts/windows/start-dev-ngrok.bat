@echo off
setlocal

net session >nul 2>&1
if %errorlevel% neq 0 (
  echo Please run this .bat as Administrator.
  pause
  exit /b 1
)

set SCRIPT_DIR=%~dp0
powershell -ExecutionPolicy Bypass -File "%SCRIPT_DIR%start-dev-ngrok.ps1" %*

if %errorlevel% neq 0 (
  echo Failed to start NutriVision dev stack.
  pause
  exit /b 1
)

pause
