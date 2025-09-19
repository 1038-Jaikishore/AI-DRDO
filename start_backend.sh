#!/bin/bash

echo "🚀 Starting AI-Powered DRDO IDP Backend..."

# Check if Python is installed
if ! command -v python3 &> /dev/null; then
    echo "❌ Python3 is not installed. Please install Python3 first."
    exit 1
fi

# Check if pip is installed
if ! command -v pip3 &> /dev/null; then
    echo "❌ pip3 is not installed. Please install pip3 first."
    exit 1
fi

# Install Python dependencies
echo "📦 Installing Python dependencies..."
pip3 install -r requirements.txt

# Create uploads directory if it doesn't exist
mkdir -p uploads

# Start the Flask backend
echo "🔥 Starting Flask backend on http://localhost:5000"
cd backend
python3 app.py
