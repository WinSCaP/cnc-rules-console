@echo off
setlocal
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 (
  echo Node.js 18 or newer is required. Download it from https://nodejs.org/
  pause
  exit /b 1
)

echo Starting C&C Rules Command Console...
echo Opening http://127.0.0.1:3410 in your default browser...
start "" "http://127.0.0.1:3410"
node server.mjs
pause
