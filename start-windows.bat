@echo off
cd /d "%~dp0"
echo === ClipForge AI setup ===
where node >nul 2>nul || (echo Node.js is not installed. Install it from https://nodejs.org then run this again. & pause & exit /b 1)
where python >nul 2>nul || (echo Python is not installed. Install it from https://python.org then run this again. & pause & exit /b 1)
where ffmpeg >nul 2>nul || echo WARNING: FFmpeg not found. Install with: winget install Gyan.FFmpeg
if not exist backend\.deps-installed (
  python -m pip install -r backend\requirements.txt || (pause & exit /b 1)
  echo done> backend\.deps-installed
)
if not exist frontend\node_modules (
  pushd frontend
  call npm install || (popd & pause & exit /b 1)
  popd
)
pushd frontend
call npm run build || (popd & pause & exit /b 1)
popd
echo.
echo Open http://127.0.0.1:8000 in your browser. Press Ctrl+C here to stop.
cd backend
python run.py
pause
