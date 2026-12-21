@echo off
setlocal
title SafeS 360 - Setup
cd /d "%~dp0"
if not exist "package-lock.json" goto notextracted
if not exist "scripts\install.mjs" goto notextracted
if not exist "runtime\node\node.exe" goto noruntime
if not exist "runtime\pgsql\bin\postgres.exe" goto noruntime
if /i "%PROCESSOR_ARCHITECTURE%"=="x86" if not defined PROCESSOR_ARCHITEW6432 goto not64
set "PATH=%~dp0runtime\node;%PATH%"

node "scripts\check-folder.mjs"
if errorlevel 1 goto end

if exist "%SystemRoot%\System32\vcruntime140.dll" goto install
echo.
echo This computer needs a free Microsoft component (Visual C++ Redistributable).
echo It will be downloaded from Microsoft. Windows will ask for permission: choose Yes.
echo.
curl.exe -fL -o "%TEMP%\safes360_vc_redist.x64.exe" https://aka.ms/vs/17/release/vc_redist.x64.exe
if errorlevel 1 goto vcfail
"%TEMP%\safes360_vc_redist.x64.exe" /install /passive /norestart
del "%TEMP%\safes360_vc_redist.x64.exe" >nul 2>nul
if not exist "%SystemRoot%\System32\vcruntime140.dll" goto vcfail

:install
node "scripts\install.mjs"
goto end

:vcfail
echo.
echo The Microsoft component could not be installed. Download and run it yourself:
echo https://aka.ms/vs/17/release/vc_redist.x64.exe
echo Then run SETUP.bat again.
goto end
:notextracted
echo.
echo Please extract the ZIP first: right-click SafeS360.zip, choose "Extract All",
echo then open the extracted folder and run SETUP.bat from there.
goto end
:noruntime
echo.
echo The "runtime" folder is missing or incomplete. Extract SafeS360.zip again.
goto end
:not64
echo.
echo SafeS 360 needs a 64-bit version of Windows 10 or 11.
:end
echo.
if not defined SAFES_NO_PAUSE pause
