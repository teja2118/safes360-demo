@echo off
setlocal
title SafeS 360 - Mobile app
cd /d "%~dp0"
if not exist "runtime\node\node.exe" goto noruntime
set "PATH=%~dp0runtime\node;%PATH%"
echo.
echo   How do you want to see the mobile app?
echo.
echo   1 = In the browser on this computer (easiest)
echo   2 = On my phone, with the Expo Go app
echo.
choice /c 12 /n /m "Press 1 or 2: "
set "MODE=browser"
if errorlevel 2 set "MODE=phone"
node "scripts\start-mobile.mjs" %MODE%
goto end
:noruntime
echo.
echo The "runtime" folder is missing. Extract SafeS360.zip again, then run SETUP.bat.
:end
echo.
if not defined SAFES_NO_PAUSE pause
