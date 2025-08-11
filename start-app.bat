@echo off
echo ==========================================
echo    Restaurant Billing System Launcher
echo ==========================================
echo.
echo Starting the application...
echo.

REM Check if Node.js is installed
node --version >nul 2>&1
if %errorlevel% neq 0 (
    echo ERROR: Node.js is not installed!
    echo Please install Node.js from https://nodejs.org/
    echo.
    pause
    exit /b 1
)

REM Check if npm dependencies are installed
if not exist "node_modules" (
    echo Installing dependencies...
    echo This may take a few minutes on first run...
    echo.
    npm install
    if %errorlevel% neq 0 (
        echo ERROR: Failed to install dependencies!
        echo.
        pause
        exit /b 1
    )
    echo.
    echo Dependencies installed successfully!
    echo.
)

REM Start the server
echo Starting Restaurant Billing System...
echo.
echo The application will open in your default browser
echo Server will run on: http://localhost:3000
echo.
echo To stop the server, close this window or press Ctrl+C
echo.
echo ==========================================
echo.

REM Start the server and open browser
start "" "http://localhost:3000"
node server.js

REM Keep window open if there's an error
if %errorlevel% neq 0 (
    echo.
    echo ==========================================
    echo ERROR: Failed to start the application!
    echo ==========================================
    echo.
    pause
)
