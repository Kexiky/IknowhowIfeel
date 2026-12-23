@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo Запуск интерактивной рабочей тетради «Осознанное самосострадание»...
start "" cmd /c "timeout /t 2 /nobreak >nul && start http://localhost:3333"
node server.mjs
pause
