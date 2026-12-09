@echo off
setlocal EnableDelayedExpansion

if exist ".venv\Scripts\python.exe" (
    set "PY=.venv\Scripts\python.exe"
) else (
    set "PY=python"
)

if "%~1"=="" (
    echo Kullanim: make [dev^|lint^|test^|audit]
    exit /b 1
)

for %%T in (%*) do (
    call :run_target %%T
    if errorlevel 1 exit /b !errorlevel!
)
exit /b 0

:run_target
if /I "%~1"=="dev" (
    start "SarjAI Backend" cmd /k "%PY% -m uvicorn app.main:app --app-dir backend --reload --port 8000"
    pushd frontend
    call npm run dev
    set "ERR=!errorlevel!"
    popd
    exit /b !ERR!
)
if /I "%~1"=="lint" (
    "%PY%" -m ruff check backend
    if errorlevel 1 exit /b !errorlevel!
    "%PY%" -m mypy backend/app
    if errorlevel 1 exit /b !errorlevel!
    pushd frontend
    call npm run lint
    set "ERR=!errorlevel!"
    popd
    exit /b !ERR!
)
if /I "%~1"=="test" (
    "%PY%" -m pytest backend --maxfail=1
    if errorlevel 1 exit /b !errorlevel!
    pushd frontend
    call npm test -- --run
    if errorlevel 1 (
        set "ERR=!errorlevel!"
        popd
        exit /b !ERR!
    )
    call npm run build
    set "ERR=!errorlevel!"
    popd
    exit /b !ERR!
)
if /I "%~1"=="audit" (
    "%PY%" -m pip_audit -r backend/requirements.txt
    if errorlevel 1 exit /b !errorlevel!
    pushd frontend
    call npm audit --audit-level=high
    set "ERR=!errorlevel!"
    popd
    exit /b !ERR!
)
echo Bilinmeyen hedef: %~1
exit /b 1
