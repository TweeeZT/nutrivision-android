@echo off
setlocal

REM Run as Administrator check
net session >nul 2>&1
if %errorlevel% neq 0 (
  echo Please run this .bat as Administrator.
  pause
  exit /b 1
)

set SCRIPT_DIR=%~dp0
powershell -ExecutionPolicy Bypass -File "%SCRIPT_DIR%setup-wsl-portproxy.ps1" %*

if %errorlevel% neq 0 (
  echo Failed to update portproxy.
  pause
  exit /b 1
)

echo Done.
pause
