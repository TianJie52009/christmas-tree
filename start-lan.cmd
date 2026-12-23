@echo off
setlocal
chcp 65001 >nul
cd /d "%~dp0"
title Starlit Noel - LAN
node "%~dp0serve.mjs"
if errorlevel 1 pause

