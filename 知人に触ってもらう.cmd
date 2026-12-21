@echo off
rem Start servers and open browsers for the check (see scripts/check/start.ps1)
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\check\start.ps1" -Mode scenario
