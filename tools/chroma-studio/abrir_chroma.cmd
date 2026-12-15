@echo off
cd /d "%~dp0"
where python >nul 2>nul
if errorlevel 1 (echo Python nao encontrado. Consulte LEIA-ME.txt. & pause & exit /b 1)
python -c "import tkinter; import PIL" >nul 2>nul
if errorlevel 1 (echo Instale Pillow: python -m pip install Pillow & pause & exit /b 1)
python chroma_studio.py
if errorlevel 1 pause
