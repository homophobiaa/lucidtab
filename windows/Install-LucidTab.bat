@echo off
rem Starts install.ps1 from the same folder in PowerShell 7.
setlocal
title Install LucidTab
if not exist "%~dp0install.ps1" (
  echo install.ps1 is missing. Download it from the same release and keep both files in one folder.
  pause
  exit /b 1
)
where pwsh >nul 2>nul
if errorlevel 1 (
  echo LucidTab needs PowerShell 7.4 or newer. Install it with:
  echo.
  echo     winget install --id Microsoft.PowerShell --source winget
  echo.
  echo Then run this file again.
  pause
  exit /b 1
)
rem Windows marks downloads as coming from the internet. This clears the mark on this one script only.
set "LUCID_SCRIPT=%~dp0install.ps1"
pwsh -NoProfile -Command "Unblock-File -LiteralPath $env:LUCID_SCRIPT; & $env:LUCID_SCRIPT"
echo.
pause
