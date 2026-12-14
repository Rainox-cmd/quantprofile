@echo off
setlocal EnableExtensions EnableDelayedExpansion
cd /d "%~dp0"

set "EXPECTED_REMOTE=git@github.com:Rainox-cmd/quantprofile.git"

echo ============================================================
echo   Quantfolio - Git Deployment Script
echo ============================================================
echo.

if not exist "package.json" (
    echo [ERROR] package.json not found in "%CD%".
    echo Please run deploy.bat from the Quantfolio project root directory.
    pause
    exit /b 1
)

where git >nul 2>&1
if errorlevel 1 (
    echo [ERROR] Git is not installed or not on PATH.
    pause
    exit /b 1
)

git rev-parse --is-inside-work-tree >nul 2>&1
if errorlevel 1 (
    echo [ERROR] This directory is not a Git repository.
    pause
    exit /b 1
)

for /f "delims=" %%b in ('git branch --show-current') do set "CURRENT_BRANCH=%%b"
if "%CURRENT_BRANCH%"=="" (
    echo [ERROR] Unable to determine current Git branch ^(detached HEAD^).
    pause
    exit /b 1
)

echo Current branch: %CURRENT_BRANCH%
echo.
git status
echo.

REM --- Check origin remote ---
set "ORIGIN_URL="
for /f "delims=" %%u in ('git remote get-url origin 2^>nul') do set "ORIGIN_URL=%%u"

if "%ORIGIN_URL%"=="" (
    echo [INFO] Remote "origin" is not configured.
    set /p "ADD_REMOTE=Add origin (%EXPECTED_REMOTE%)? (Y/N): "
    if /I not "!ADD_REMOTE!"=="Y" (
        echo Aborted by user.
        pause
        exit /b 1
    )
    git remote add origin "%EXPECTED_REMOTE%"
    if errorlevel 1 (
        echo [ERROR] Failed to add remote origin.
        pause
        exit /b 1
    )
    set "ORIGIN_URL=%EXPECTED_REMOTE%"
) else (
    if /I not "%ORIGIN_URL%"=="%EXPECTED_REMOTE%" (
        echo [ERROR] Remote "origin" points to a different repository:
        echo   Found:    %ORIGIN_URL%
        echo   Expected: %EXPECTED_REMOTE%
        echo Stopping to avoid pushing to the wrong repository.
        pause
        exit /b 1
    )
)
echo [OK] Remote origin: %ORIGIN_URL%

REM --- Check upstream ---
set "UPSTREAM_BRANCH="
for /f "delims=" %%u in ('git rev-parse --abbrev-ref --symbolic-full-name @{u} 2^>nul') do set "UPSTREAM_BRANCH=%%u"
if "%UPSTREAM_BRANCH%"=="" (
    echo [INFO] Branch "%CURRENT_BRANCH%" has no upstream tracking branch yet.
) else (
    echo [OK] Upstream tracking: %UPSTREAM_BRANCH%
)

REM --- Check remote reachability ---
echo Checking GitHub SSH reachability...
git ls-remote origin >nul 2>&1
if errorlevel 1 (
    echo [ERROR] Could not reach %ORIGIN_URL%.
    echo Check your internet connection and SSH key configuration.
    pause
    exit /b 1
)
echo [OK] Remote repository is reachable.
echo.

REM --- Security audit (never read or print .env / .env.local contents) ---
echo Running security checks...
git check-ignore -q ".env"
if errorlevel 1 (
    echo [ERROR] .env is NOT ignored by .gitignore. Aborting for safety.
    pause
    exit /b 1
)
git check-ignore -q ".env.local"
if errorlevel 1 (
    echo [ERROR] .env.local is NOT ignored by .gitignore. Aborting for safety.
    pause
    exit /b 1
)

git ls-files | findstr /R /I "^\.env$ ^\.env\.local$ serviceAccount firebase-adminsdk \.pem$ \.key$ \.p12$" >nul 2>&1
if not errorlevel 1 (
    echo [ERROR] A secret or credential file is tracked by Git!
    git ls-files | findstr /R /I "^\.env$ ^\.env\.local$ serviceAccount firebase-adminsdk \.pem$ \.key$ \.p12$"
    echo Aborting deployment. Remove tracked secrets from Git before pushing.
    pause
    exit /b 1
)
echo [OK] Environment and credential files are excluded from Git tracking.
echo.

REM --- Check for uncommitted changes ---
set "HAS_CHANGES="
for /f "delims=" %%s in ('git status --porcelain') do set "HAS_CHANGES=1"

if not defined HAS_CHANGES (
    echo Working tree is clean. Nothing to commit.
) else (
    echo Files to be included:
    git status --short
    echo.
    set /p "CONFIRM_COMMIT=Stage and commit these changes? (Y/N): "
    if /I not "!CONFIRM_COMMIT!"=="Y" (
        echo Commit cancelled by user.
        pause
        exit /b 0
    )

    set "COMMIT_MSG="
    set /p "COMMIT_MSG=Enter commit message: "
    if "!COMMIT_MSG!"=="" (
        echo [ERROR] Commit message cannot be empty.
        pause
        exit /b 1
    )

    git add .
    if errorlevel 1 (
        echo [ERROR] git add failed.
        pause
        exit /b 1
    )

    git diff --cached --name-only | findstr /R /I "^\.env$ ^\.env\.local$ serviceAccount firebase-adminsdk \.pem$ \.key$ \.p12$" >nul 2>&1
    if not errorlevel 1 (
        echo [ERROR] A secret file was staged! Unstaging and aborting.
        git reset >nul 2>&1
        pause
        exit /b 1
    )

    git commit -m "!COMMIT_MSG!"
    if errorlevel 1 (
        echo [ERROR] git commit failed.
        pause
        exit /b 1
    )
)
echo.

REM --- Inspect remote branch state before pushing ---
git fetch origin "%CURRENT_BRANCH%" >nul 2>&1
git show-ref --verify --quiet "refs/remotes/origin/%CURRENT_BRANCH%"
if not errorlevel 1 (
    for /f "delims=" %%c in ('git rev-list --count "HEAD..origin/%CURRENT_BRANCH%"') do set "BEHIND_COUNT=%%c"
    if not "!BEHIND_COUNT!"=="0" (
        echo [ERROR] Remote branch origin/%CURRENT_BRANCH% has !BEHIND_COUNT! commit^(s^) not in local %CURRENT_BRANCH%.
        echo Stopping to avoid overwriting remote history. Pull/merge manually before pushing.
        pause
        exit /b 1
    )
)

set /p "CONFIRM_PUSH=Push %CURRENT_BRANCH% to origin/%CURRENT_BRANCH%? (Y/N): "
if /I not "!CONFIRM_PUSH!"=="Y" (
    echo Push cancelled by user.
    pause
    exit /b 0
)

if "%UPSTREAM_BRANCH%"=="" (
    git push -u origin "%CURRENT_BRANCH%"
) else (
    git push origin "%CURRENT_BRANCH%"
)

if errorlevel 1 (
    echo.
    echo [ERROR] git push failed.
    pause
    exit /b 1
)

for /f "delims=" %%h in ('git rev-parse HEAD') do set "LATEST_HASH=%%h"
for /f "delims=" %%m in ('git log -1 --pretty^=%%s') do set "LATEST_MSG=%%m"
for /f "delims=" %%u in ('git rev-parse --abbrev-ref --symbolic-full-name @{u} 2^>nul') do set "FINAL_UPSTREAM=%%u"

echo.
echo ============================================================
echo   Deployment Verification
echo ============================================================
echo Current branch:   %CURRENT_BRANCH%
echo Latest commit:    %LATEST_HASH%
echo Commit message:   %LATEST_MSG%
echo Remote URL:       %ORIGIN_URL%
echo Upstream branch:  %FINAL_UPSTREAM%
echo Push result:      Success
echo.
git status
echo ============================================================
pause
exit /b 0
