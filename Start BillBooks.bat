@echo off
title BillBooks - Billing Software
echo Starting BillBooks...
powershell -ExecutionPolicy Bypass -File "%~dp0server.ps1"
pause
