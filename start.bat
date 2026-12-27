@echo off
cd /d "%~dp0"
where node >nul 2>nul || (echo Please install Node.js from nodejs.org first. & pause & exit /b 1)
if not exist node_modules call npm install
node server.mjs --open
pause
