import os
import time
import sys

# ANSI Color Codes
COLOR_RESET  = "\033[0m"
COLOR_GREEN  = "\033[32m"
COLOR_RED    = "\033[31m"
COLOR_YELLOW = "\033[33m"
COLOR_CYAN   = "\033[36m"

def setup_console():
    """Enables ANSI escape code processing on modern Windows cmd."""
    if os.name == 'nt':
        os.system('color')

def draw_memory_map(memory_manager):
    # Clear screen natively
    os.system('cls' if os.name == 'nt' else 'clear')

    print(f"{COLOR_CYAN}========================================================{COLOR_RESET}")
    print(f"{COLOR_YELLOW}               [ REAL-TIME MEMORY MONITOR ]               {COLOR_RESET}")
    print(f"{COLOR_CYAN}========================================================\n{COLOR_RESET}")

    blocks = memory_manager.get_blocks()
    
    for block_index, block in enumerate(blocks):
        # Print Header
        print(f" Block {block_index:02d} | Address: 0x{block.start_address:04X} | Size: {block.size:3d} KB | ", end="")
        
        if block.is_free:
            print(f"{COLOR_GREEN}[ FREE ]{COLOR_RESET}")
        else:
            print(f"{COLOR_RED}[ PID {block.process_id:02d} ]{COLOR_RESET}")
            
        # Draw Visual Bar
        print(" Visual  : ", end="")
        visual_length = max(1, block.size // 2)
        
        if block.is_free:
            print(COLOR_GREEN, end="")
            for _ in range(visual_length):
                print(".", end="")
                sys.stdout.flush()
                time.sleep(0.005) # 5ms delay
        else:
            print(COLOR_RED, end="")
            for _ in range(visual_length):
                print("#", end="")
                sys.stdout.flush()
                time.sleep(0.005)
                
        print(f"{COLOR_RESET}\n--------------------------------------------------------")
        
    print("\n")
