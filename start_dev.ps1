$host.ui.RawUI.WindowTitle = "Invoice App Launcher"

Write-Host "Starting Backend..." -ForegroundColor Green
Start-Process -FilePath "cmd" -ArgumentList "/k cd backend && pip install -r requirements.txt && python app.py" -NoNewWindow

Write-Host "Starting Frontend..." -ForegroundColor Green
Start-Process -FilePath "cmd" -ArgumentList "/k cd frontend && npm install && npm run dev" -NoNewWindow

Write-Host "App is starting..."
