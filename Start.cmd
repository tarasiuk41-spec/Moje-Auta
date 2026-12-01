@echo off
where node >nul 2>nul
if errorlevel 1 (
  echo Do uruchomienia potrzebny jest Node.js.
  pause
  exit /b 1
)
node "%~dp0server.mjs" --open
if errorlevel 1 pause
