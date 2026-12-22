@echo off
rem Starts the character gallery and opens it in the browser.
setlocal
title Cubi gallery
cd /d "%~dp0"
set "URL=http://127.0.0.1:4180/gallery/"

rem Already running? Just open it.
curl.exe -s -f -o nul --max-time 5 "%URL%"
if not errorlevel 1 (
  echo Gallery is already running. Opening %URL%
  start "" "%URL%"
  exit /b 0
)

where node >nul 2>nul
if errorlevel 1 (
  echo Node.js was not found. Install it from https://nodejs.org and try again.
  pause
  exit /b 1
)

if not exist "node_modules\esbuild" (
  echo Installing dependencies...
  call npm ci
  if errorlevel 1 (
    pause
    exit /b 1
  )
)

rem Open the browser once the server answers (waits up to 60 seconds).
start "" /b powershell -NoProfile -Command "for($i=0;$i -lt 120;$i++){curl.exe -s -f -o nul --max-time 5 $env:URL; if($LASTEXITCODE -eq 0){Start-Process $env:URL; break}; Start-Sleep -Milliseconds 500}"

echo Starting the gallery. Keep this window open; press Ctrl+C to stop.
node gallery\server.cjs
if errorlevel 1 pause
