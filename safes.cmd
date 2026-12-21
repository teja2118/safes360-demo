@echo off
rem Runs npm scripts. Uses Node.js from the runtime folder, from PATH, or from a WebStorm installation.
rem Examples:  safes setup    safes dev    safes dev:mobile    safes test
setlocal enabledelayedexpansion
cd /d "%~dp0"
if exist "%~dp0runtime\node\node.exe" set "PATH=%~dp0runtime\node;%PATH%"
where node >nul 2>nul
if errorlevel 1 (
  for /d %%W in ("%APPDATA%\JetBrains\WebStorm*") do for /d %%V in ("%%W\node\versions\2*") do if exist "%%V\npm.cmd" set "NODEDIR=%%V"
  if not defined NODEDIR (
    echo Node.js 22.12 or newer was not found. Install it from https://nodejs.org and run this again.
    exit /b 1
  )
  set "PATH=!NODEDIR!;!PATH!"
)
if not exist node_modules call npm install
call npm run %*
