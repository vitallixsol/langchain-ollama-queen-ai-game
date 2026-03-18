@echo off
REM ♛ Queen Chess — Backend setup & start with venv (Windows)

echo ♛ Queen Chess Backend Setup
echo ──────────────────────────────

REM Create venv if it doesn't exist
IF NOT EXIST "venv\" (
    echo "Creating virtual environment..."
    python -m venv venv
    echo "✅ venv created at .\venv"
) ELSE (
    echo "venv already exists, skipping creation."
)

REM Activate venv
echo "Activating venv..."
call venv\Scripts\activate.bat

REM Install dependencies
echo "Installing dependencies..."
pip install -r requirements.txt

echo.
echo "✅ Setup complete!"
echo "──────────────────────────────"
echo "♛ Starting Flask server on http://localhost:5000"
echo "."

python app.py
