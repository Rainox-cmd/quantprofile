@echo off
setlocal EnableExtensions
cd /d "%~dp0"

echo ============================================================
echo   Quantfolio - Launch Development Server
echo ============================================================
echo.

if not exist "package.json" (
    echo [ERROR] package.json not found in "%CD%".
    echo Please run run.bat from the Quantfolio project root directory.
    pause
    exit /b 1
)

where node >nul 2>&1
if errorlevel 1 (
    echo [ERROR] Node.js is not installed or not on PATH.
    pause
    exit /b 1
)

where npm >nul 2>&1
if errorlevel 1 (
    echo [ERROR] npm is not available on PATH.
    pause
    exit /b 1
)

if not exist "node_modules\.bin\vite.cmd" (
    echo [ERROR] Project dependencies are not installed.
    echo Please run setup.bat first to install dependencies.
    pause
    exit /b 1
)

netstat -ano 2>nul | findstr /R ":5173 .*LISTENING" >nul 2>&1
if not errorlevel 1 (
    echo [WARNING] Port 5173 is already in use. Another dev server may already be running.
    echo Open http://localhost:5173 in your browser, or stop the existing server first.
    pause
    exit /b 1
)

echo Starting Vite development server...
echo Press Ctrl+C to stop the server.
echo.
call npm run dev
exit /b %ERRORLEVEL%
