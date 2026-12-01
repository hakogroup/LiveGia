@echo off
cd /d "%~dp0"
where node >nul 2>nul || (echo Chua cai Node.js. Tai tai https://nodejs.org roi chay lai. & pause & exit /b)
if not exist node_modules call npm install
node server.js
pause
