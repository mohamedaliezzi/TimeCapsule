@echo off
chcp 65001 >nul
title TimeCapsule Launcher

echo.
echo   TimeCapsule - The Internet of Things Without IoT
echo   ================================================
echo.

where php >nul 2>nul
if %errorlevel% neq 0 (
  echo [INFO] PHP not on PATH; using XAMPP PHP.
)

echo [1/3] Checking MySQL on port 3307...
powershell -NoProfile -Command "try { $c = New-Object System.Net.Sockets.TcpClient('127.0.0.1',3307); $c.Close(); Write-Host '      MySQL port 3307 is listening.' } catch { Write-Host '      WARNING: port 3307 is closed. Start XAMPP MySQL from the control panel.' }"

echo [2/3] Starting PHP API on http://127.0.0.1:8000 ...
start "TimeCapsule API" /MIN cmd /c ""D:\xampp\php\php.exe" -S 127.0.0.1:8000 -t "D:\xampp\htdocs\TimeCapsule\backend\public" "D:\xampp\htdocs\TimeCapsule\backend\public\router.php" ^& pause"

echo [3/3] Starting Vite app on http://127.0.0.1:5173 ...
start "TimeCapsule App" cmd /c "cd /d "D:\xampp\htdocs\TimeCapsule\frontend" ^& "C:\Program Files\nodejs\npm.cmd" run dev ^& pause"

echo.
echo   Open http://127.0.0.1:5173
echo   Login: demo@timecapsule.test  /  Demo@1234
echo.
pause
