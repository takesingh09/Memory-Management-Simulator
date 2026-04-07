import time
import sys
from allocator import MemoryManager
from visualizer import setup_console, draw_memory_map

def main():
    setup_console()
    
    # Initialize our Simulated OS memory with 256 KB
    memory = MemoryManager(256)
    pid = 1

    while True:
        draw_memory_map(memory)
        
        print("\033[36m[ SYSTEM COMMANDS ]\033[0m")
        print("  1. Allocate Memory (First-Fit)")
        print("  2. Allocate Memory (Best-Fit)")
        print("  3. Deallocate Memory (By PID)")
        print("  4. Shutdown System\n")
        
        try:
            choice = int(input("> Execute Cmd: ").strip())
        except ValueError:
            continue
            
        if choice in [1, 2]:
            try:
                size = int(input("> Need Size (KB): ").strip())
            except ValueError:
                continue
                
            print("\033[33m[ PROCESSING ] Calculating allocation route...\033[0m")
            time.sleep(0.8)
            
            success = False
            if choice == 1:
                success = memory.allocate_first_fit(pid, size)
            else:
                success = memory.allocate_best_fit(pid, size)
                
            if success:
                print(f"\033[32m[ SUCCESS ] Allocated Block to PID {pid}.\033[0m")
                pid += 1
            else:
                print("\033[31m[ FAIL ] Not enough contiguous memory (Fragmentation!).\033[0m")
            
            time.sleep(1.5)
            
        elif choice == 3:
            try:
                target_pid = int(input("> Target PID to Kill: ").strip())
            except ValueError:
                continue
                
            if memory.deallocate(target_pid):
                print(f"\033[32m[ OK ] Memory given back by PID {target_pid} and coalesced.\033[0m")
            else:
                print(f"\033[31m[ ERROR ] PID {target_pid} not found.\033[0m")
                
            time.sleep(1.5)
            
        elif choice == 4:
            print("\033[35mShutting down simulation...\033[0m")
            time.sleep(1)
            break

if __name__ == "__main__":
    try:
        main()
    except KeyboardInterrupt:
        print("\n\033[35mForced Exit. Shutting down...\033[0m")
        sys.exit(0)
