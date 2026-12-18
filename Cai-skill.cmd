@echo off
setlocal
set "MODE="
if /I "%~1"=="--auto" set "MODE=--auto"
if /I "%~1"=="--offline" set "MODE=--offline"
if not "%~1"=="" if not defined MODE exit /b 2
if not "%~2"=="" exit /b 2
set "SKILLDIR=%~dp0adobe-photo-retouch"
set "CODEXNODE=%USERPROFILE%\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe"
if not exist "%CODEXNODE%" set "CODEXNODE=%ProgramFiles%\nodejs\node.exe"
if not exist "%CODEXNODE%" for %%N in (node.exe) do if not "%%~$PATH:N"=="" set "CODEXNODE=%%~$PATH:N"
if not exist "%CODEXNODE%" (
  echo Khong thay Node.js. Can Node.js 18+ hoac bo chay kem Codex.
  if not defined MODE pause
  exit /b 1
)
if not exist "%SKILLDIR%\scripts\install.cjs" (
  echo Hay giai nen toan bo goi truoc khi chay.
  if not defined MODE pause
  exit /b 1
)
if defined MODE goto auto
"%CODEXNODE%" "%SKILLDIR%\scripts\install.cjs"
if errorlevel 1 goto error
if exist "%APPDATA%\Adobe\Lightroom\Modules\CodexLightroom.lrplugin" goto done
if not exist "%APPDATA%\Adobe\Lightroom\Modules" if not exist "%ProgramFiles%\Adobe\Adobe Lightroom Classic\Lightroom.exe" goto done
echo Camera Raw va Photoshop dung duoc ma khong can plugin Lightroom Classic.
choice /C KC /N /T 30 /D K /M "Cai them plugin vao Lightroom Classic? [K] Khong  [C] Co  "
if errorlevel 3 goto error
if errorlevel 2 (
  "%CODEXNODE%" "%SKILLDIR%\scripts\install.cjs" --with-lightroom
  if errorlevel 1 goto error
)
:done
echo Xong. Mo phien Codex moi, go $adobe-photo-retouch va gui anh can chinh.
pause
exit /b 0
:error
echo Xem thong bao o tren. Khong ghi de ban cai dat khac.
pause
exit /b 1
:auto
"%CODEXNODE%" "%SKILLDIR%\scripts\install.cjs" %MODE%
exit /b %ERRORLEVEL%
