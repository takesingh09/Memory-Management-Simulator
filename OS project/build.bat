@echo off
echo [BUILD] Compiling OS Memory Simulator...
gcc main.c allocator.c visualizer.c -o memory_sim.exe
if %ERRORLEVEL% NEQ 0 (
    echo [ERROR] Compilation failed.
) else (
    echo [SUCCESS] Build complete. Run memory_sim.exe to start.
)
pause
