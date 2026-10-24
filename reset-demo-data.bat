@echo off
setlocal EnableExtensions
cd /d "%~dp0"
title BuildTrack - Reset demo data

echo This DELETES ALL data in the BuildTrack database and loads fresh demo data.
echo Use it before a demo. Do not use it if you want to keep your entries.
echo.
set "CONFIRM="
set /p "CONFIRM=Type YES and press Enter to continue: "
if /i not "%CONFIRM%"=="YES" (
  echo Cancelled. Nothing was changed.
  pause
  exit /b 0
)

docker info >nul 2>&1
if errorlevel 1 (
  echo Docker Desktop is not running. Run Start BuildTrack first.
  pause
  exit /b 1
)

docker compose up -d
docker compose run --rm tools npm run seed
if errorlevel 1 (
  echo.
  echo The demo data could not be loaded.
  pause
  exit /b 1
)

echo.
echo Demo data loaded. Refresh the browser page and sign in again.
pause
