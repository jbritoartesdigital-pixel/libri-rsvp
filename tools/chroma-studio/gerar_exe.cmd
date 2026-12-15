@echo off
cd /d "%~dp0"
python -m PyInstaller --noconfirm --onefile --windowed --name LibriChromaStudio chroma_studio.py
if errorlevel 1 (echo Falha. Instale PyInstaller e Pillow antes de tentar. & pause & exit /b 1)
echo Executavel em dist\LibriChromaStudio.exe. Copie ffmpeg.exe para a pasta dist se necessario.
pause
