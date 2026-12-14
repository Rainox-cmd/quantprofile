@echo off
setlocal EnableExtensions
cd /d "%~dp0"

echo ============================================================
echo   Quantfolio - Initial Setup
echo ============================================================
echo.

if not exist "package.json" (
    echo [ERROR] package.json not found in "%CD%".
    echo Please run setup.bat from the Quantfolio project root directory.
    pause
    exit /b 1
)

where node >nul 2>&1
if errorlevel 1 (
    echo [ERROR] Node.js is not installed or not on PATH.
    echo Please install Node.js LTS from https://nodejs.org/ and try again.
    pause
    exit /b 1
)

where npm >nul 2>&1
if errorlevel 1 (
    echo [ERROR] npm is not available on PATH.
    echo Please reinstall Node.js LTS and try again.
    pause
    exit /b 1
)

for /f "delims=" %%v in ('node -v') do set "NODE_VER=%%v"
for /f "delims=" %%v in ('call npm -v') do set "NPM_VER=%%v"
echo [OK] Node.js detected: %NODE_VER%
echo [OK] npm detected:     v%NPM_VER%
echo.

set "NEED_INSTALL=0"
if not exist "node_modules\" (
    set "NEED_INSTALL=1"
) else (
    echo Checking existing node_modules installation...
    call npm ls --depth=0 >nul 2>&1
    if errorlevel 1 (
        set "NEED_INSTALL=1"
    )
)

if "%NEED_INSTALL%"=="1" (
    echo Installing project-local dependencies...
    call npm install
    if errorlevel 1 (
        echo.
        echo [ERROR] npm install failed. Please check the output above.
        pause
        exit /b 1
    )
    echo [OK] Dependencies installed successfully.
) else (
    echo [OK] Existing dependencies are valid. Skipping npm install.
)
echo.

if exist ".env.local" (
    echo [OK] .env.local detected.
) else if exist ".env" (
    echo [OK] .env detected.
) else (
    echo [WARNING] Neither .env.local nor .env was found.
    echo Firebase Authentication and Cloud Firestore require manual configuration.
    echo Copy .env.example to .env.local and fill in your Firebase Web App values.
    echo.
)

echo Running production build check...
call npm run build
if errorlevel 1 (
    echo.
    echo [ERROR] Production build failed. See errors above.
    pause
    exit /b 1
)

echo.
echo ============================================================
echo   Setup complete! Run run.bat to start Quantfolio.
echo ============================================================
pause
exit /b 0
