#!/bin/bash
# ♛ Queen Chess — Backend setup & start with venv

set -e

VENV_DIR="venv"
PYTHON=$(which python3 || which python)

echo "♛ Queen Chess Backend Setup"
echo "──────────────────────────────"

# Create venv if it doesn't exist
if [ ! -d "$VENV_DIR" ]; then
  echo "→ Creating virtual environment..."
  $PYTHON -m venv $VENV_DIR
  echo "✅ venv created at ./$VENV_DIR"
else
  echo "→ venv already exists, skipping creation."
fi

# Activate venv
echo "→ Activating venv..."
source $VENV_DIR/bin/activate

# Upgrade pip quietly
echo "→ Upgrading pip..."
pip install --upgrade pip -q

# Install dependencies
echo "→ Installing dependencies..."
pip install -r requirements.txt

echo ""
echo "✅ Setup complete!"
echo "──────────────────────────────"
echo "♛ Starting Flask server on http://localhost:5000"
echo ""

python app.py
