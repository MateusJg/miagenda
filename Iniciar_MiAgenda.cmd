@echo off
cd /d "%~dp0"
where node >nul 2>&1 || (echo Instala Node.js 22.12 o superior desde https://nodejs.org/ & pause & exit /b 1)
where npm >nul 2>&1 || (echo No se encontro npm. Reinstala Node.js. & pause & exit /b 1)
if not exist node_modules\.bin\vite.cmd (
  call npm install
  if errorlevel 1 (pause & exit /b 1)
)
echo Se abrira el navegador en el puerto disponible. Revisa la URL de Vite.
call npm run dev
pause
