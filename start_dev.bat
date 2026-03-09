@echo off
cd /d "%~dp0"

echo Stopper previous node processes...
taskkill /F /IM node.exe >nul 2>&1

echo Starting Backend...
start "Backend" cmd /k "cd backend && pip install -r requirements.txt && python app.py"

echo Starting Frontend...
start "Frontend" cmd /k "cd frontend && npm install && npm run dev"

echo App Started! Access at http://localhost:5173
