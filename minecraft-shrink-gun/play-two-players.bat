@echo off
chcp 65001 >nul
title Shrink Gun - two players
cd /d "%~dp0"

echo ==================================================
echo    Mini Shrink Gun - server + 2 players (Shai, Friend)
echo ==================================================
echo.

rem ---- Java 25 is required ----
java -version 2>&1 | findstr /c:"version \"25" >nul
if errorlevel 1 (
    echo Java 25 is not installed.
    echo A download page will open: choose "JDK 25", Windows, .msi, install it,
    echo and tick "Set JAVA_HOME" and "Add to PATH" in the installer.
    echo Then run this file again.
    start "" "https://adoptium.net/temurin/releases/?version=25&os=windows&package=jdk"
    pause
    exit /b 1
)

rem ---- One-time server setup ----
if not exist run mkdir run
if not exist run\eula.txt (
    echo The Minecraft server needs you to accept the Minecraft EULA:
    echo https://aka.ms/MinecraftEULA
    choice /c YN /m "Do you accept it"
    if errorlevel 2 exit /b 1
    echo eula=true> run\eula.txt
)
if not exist run\server.properties (
    > run\server.properties (
        echo online-mode=false
        echo enforce-secure-profile=false
        echo gamemode=creative
        echo difficulty=peaceful
        echo spawn-protection=0
        echo motd=Shrink Gun Test Server
    )
)

rem ---- Skip first-launch screens for both players ----
for %%D in (run-shai run-friend) do (
    if not exist %%D mkdir %%D
    if not exist %%D\options.txt (
        > %%D\options.txt (
            echo onboardAccessibility:false
            echo tutorialStep:none
            echo skipMultiplayerWarning:true
            echo joinedFirstServer:true
            echo pauseOnLostFocus:false
            echo lang:he_il
        )
    )
)

echo Starting the server (the first time downloads Minecraft, it can take 5-10 minutes)...
start "Shrink Gun SERVER - close this window to stop the server" cmd /k gradlew.bat runServer --args=nogui

echo Waiting for the server to be ready...
:wait
timeout /t 5 /nobreak >nul
netstat -an | findstr ":25565" | findstr "LISTENING" >nul
if errorlevel 1 goto wait

echo Server is up. Opening player 1: Shai
start "Player Shai" cmd /c gradlew.bat runPlayerOne
timeout /t 25 /nobreak >nul
echo Opening player 2: Friend
start "Player Friend" cmd /c gradlew.bat runPlayerTwo

echo.
echo Both players are joining the server.
echo In the server window you can type commands, for example:
echo     give Shai shrinkgun:shrink_gun
echo     give Friend shrinkgun:shrink_gun
echo.
echo Controls: right click = shoot, R = switch magazine, comma (,) = shoot yourself
echo Switch between the two game windows with Alt+Tab.
pause
