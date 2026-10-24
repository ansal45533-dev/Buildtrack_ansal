@echo off
setlocal EnableExtensions
cd /d "%~dp0"
title BuildTrack - Start

if not exist ".env" (
  echo ERROR: the .env file is missing in this folder.
  echo Copy .env.example to .env and set JWT_SECRET. See README.md.
  pause
  exit /b 1
)

set "WEB_PORT=8080"
for /f "usebackq tokens=1,* delims==" %%a in (`findstr /b /c:"WEB_PORT=" ".env"`) do set "WEB_PORT=%%b"

docker info >nul 2>&1
if not errorlevel 1 goto docker_ready

echo Docker Desktop is not running. Starting it, please wait...
set "DOCKER_EXE=%ProgramFiles%\Docker\Docker\Docker Desktop.exe"
if not exist "%DOCKER_EXE%" (
  echo Docker Desktop was not found. Please install it or start it by hand.
  pause
  exit /b 1
)
start "" "%DOCKER_EXE%"

set /a tries=0
:wait_docker
timeout /t 5 /nobreak >nul
docker info >nul 2>&1
if not errorlevel 1 goto docker_ready
set /a tries+=1
if %tries% geq 48 (
  echo Docker did not become ready in 4 minutes.
  echo Open Docker Desktop, wait for Engine running, then run this again.
  pause
  exit /b 1
)
echo   waiting for Docker... %tries% of 48
goto wait_docker

:docker_ready
echo Starting BuildTrack...
docker compose up -d
if errorlevel 1 (
  echo.
  echo Could not start BuildTrack. Run docker compose logs in this folder to see why.
  pause
  exit /b 1
)

echo Waiting for the app to answer...
set /a tries=0
:wait_app
curl.exe -s -f -o nul "http://localhost:%WEB_PORT%/api/health"
if not errorlevel 1 goto app_ready
set /a tries+=1
if %tries% geq 45 (
  echo The app did not answer in time.
  echo Run docker compose ps and docker compose logs api in this folder.
  pause
  exit /b 1
)
timeout /t 2 /nobreak >nul
goto wait_app

:app_ready
echo.
echo BuildTrack is running at http://localhost:%WEB_PORT%
start "" "http://localhost:%WEB_PORT%"
echo.
echo Sign in with one of these demo accounts:
echo   Administrator : admin@buildtrack.test       / Admin@12345
echo   Supervisor    : supervisor@buildtrack.test  / Super@12345
echo   Site User     : site@buildtrack.test        / Site@12345
echo.
echo You can close this window. The app keeps running.
echo To stop it, use Stop BuildTrack.
timeout /t 20 >nul
