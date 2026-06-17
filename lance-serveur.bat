@echo off
echo Demarrage du serveur portfolio...
cd /d "%~dp0server"

where node >nul 2>&1
if %errorlevel% equ 0 (
  if not exist "node_modules" (
    echo Installation des dependances Node.js...
    call npm install
  )
  echo.
  node index.js
) else (
  where python >nul 2>&1
  if %errorlevel% equ 0 (
    python server.py
  ) else (
    where py >nul 2>&1
    if %errorlevel% equ 0 (
      py server.py
    ) else (
      echo.
      echo Erreur : Node.js ou Python requis.
      echo Installez Node.js : https://nodejs.org
      echo ou Python : https://python.org
      echo.
    )
  )
)
pause
