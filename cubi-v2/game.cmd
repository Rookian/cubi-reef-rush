@echo off
rem Starts the playable test stretch and opens it in the browser.
setlocal
title Cubi game
cd /d "%~dp0"
set "URL=http://127.0.0.1:4181/"

rem Already running? Just open it.
curl.exe -s -f -o nul --max-time 5 "%URL%"
if not errorlevel 1 (
  echo The game is already running. Opening %URL%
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

if not exist "game\models\anthias-mid.glb" (
  echo Preparing the light models, about a minute...
  node game\build-models.cjs
)

rem Open the browser once the server answers (waits up to 60 seconds).
start "" /b powershell -NoProfile -Command "for($i=0;$i -lt 120;$i++){curl.exe -s -f -o nul --max-time 5 $env:URL; if($LASTEXITCODE -eq 0){Start-Process $env:URL; break}; Start-Sleep -Milliseconds 500}"

echo Starting the game. Keep this window open; press Ctrl+C to stop.
node game\server.cjs
if errorlevel 1 pause
