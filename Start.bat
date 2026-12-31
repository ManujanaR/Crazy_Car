@echo off
cd /d "%~dp0"
if exist node.exe (node.exe Start.mjs %*) else (node Start.mjs %*)
if errorlevel 1 pause
