@echo off
setlocal
title SafeS 360 - keep this window open
cd /d "%~dp0"
if not exist "scripts\start.mjs" goto notextracted
if not exist "runtime\node\node.exe" goto noruntime
set "PATH=%~dp0runtime\node;%PATH%"
node "scripts\start.mjs"
if errorlevel 1 goto end
goto :eof
:notextracted
echo.
echo Please extract the ZIP first, then run SETUP.bat and START.bat from the extracted folder.
goto end
:noruntime
echo.
echo The "runtime" folder is missing. Extract SafeS360.zip again.
:end
echo.
if not defined SAFES_NO_PAUSE pause
