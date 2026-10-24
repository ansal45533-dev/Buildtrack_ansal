@echo off
setlocal EnableExtensions
cd /d "%~dp0"
title BuildTrack - Stop

docker info >nul 2>&1
if errorlevel 1 (
  echo Docker Desktop is not running, so BuildTrack is already stopped.
  pause
  exit /b 0
)

echo Stopping BuildTrack. Your data is kept.
docker compose stop
echo.
echo BuildTrack is stopped. Your data is safe.
echo Never run docker compose down -v. It deletes the database.
timeout /t 10 >nul
