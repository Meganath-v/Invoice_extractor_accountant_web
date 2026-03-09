@echo off
setlocal
cd /d "%~dp0"

echo ==========================================
echo      Invoice App - Auto Launcher
echo ==========================================

:: 1. Backend Setup & Start
echo.
echo [1/2] Setting up Backend...
if not exist "backend\venv" (
    echo Creating Python virtual environment...
    python -m venv backend\venv
)

echo Activating virtual environment...
call backend\venv\Scripts\activate

echo Installing Backend Dependencies (if needed)...
pip install -r backend\requirements.txt
if %ERRORLEVEL% NEQ 0 (
    echo [ERROR] Failed to install backend dependencies!
    pause
    exit /b %ERRORLEVEL%
)

echo Starting Backend Server...
start "Invoice Backend" cmd /k "cd backend && ..\backend\venv\Scripts\python app.py"

:: 2. Frontend Setup & Start
echo.
echo [2/2] Setting up Frontend...
cd frontend
if not exist "node_modules" (
    echo Installing Frontend Dependencies...
    call npm install
)

echo Starting Frontend Server...
start "Invoice Frontend" cmd /k "npm run dev"

echo.
echo ==========================================
echo App is running!
echo Backend: http://127.0.0.1:5000
echo Frontend: http://localhost:5173
echo ==========================================
pause
