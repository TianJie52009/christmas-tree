@echo off
setlocal
chcp 65001 >nul
node "%~dp0serve.mjs" --stop
if errorlevel 1 pause

