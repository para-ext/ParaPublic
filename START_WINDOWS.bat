@echo off
cd /d "%~dp0"
where py >nul 2>nul
if not errorlevel 1 (
  start "" http://127.0.0.1:8780/
  py -3 -m http.server 8780 --bind 127.0.0.1
) else (
  start "" http://127.0.0.1:8780/
  python -m http.server 8780 --bind 127.0.0.1
)
pause
