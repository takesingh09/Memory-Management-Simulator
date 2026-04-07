class MemoryBlock:
    def __init__(self, start_address, size, is_free=True, process_id=-1):
        self.start_address = start_address
        self.size = size
        self.is_free = is_free
        self.process_id = process_id
        self.next_block = None

class MemoryManager:
    def __init__(self, total_size):
        # Initialize our pseudo-linked-list of memory
        self.head = MemoryBlock(start_address=0, size=total_size)

    def _split_block(self, block, size_needed):
        """Splits a block to avoid internal fragmentation if it's too big."""
        if block.size == size_needed:
            return # Perfect fit

        # Create leftover free space chunk
        leftover = MemoryBlock(
            start_address = block.start_address + size_needed,
            size = block.size - size_needed,
            is_free = True,
            process_id = -1
        )
        
        # Insert leftover sequentially
        leftover.next_block = block.next_block
        block.next_block = leftover
        
        # Shrink original block
        block.size = size_needed

    def _coalesce_memory(self):
        """Merges adjacent free blocks to combat external fragmentation."""
        current = self.head
        while current and current.next_block:
            if current.is_free and current.next_block.is_free:
                # Merge the two free blocks
                obsolete = current.next_block
                current.size += obsolete.size
                current.next_block = obsolete.next_block
                # Don't advance 'current' yet! The NEW next block might ALSO be free.
            else:
                current = current.next_block

    def allocate_first_fit(self, process_id, size_needed):
        current = self.head
        while current:
            if current.is_free and current.size >= size_needed:
                current.is_free = False
                current.process_id = process_id
                self._split_block(current, size_needed)
                return True
            current = current.next_block
        return False

    def allocate_best_fit(self, process_id, size_needed):
        current = self.head
        best_block = None

        while current:
            if current.is_free and current.size >= size_needed:
                if best_block is None or current.size < best_block.size:
                    best_block = current
            current = current.next_block

        if best_block:
            best_block.is_free = False
            best_block.process_id = process_id
            self._split_block(best_block, size_needed)
            return True
        
        return False

    def deallocate(self, process_id):
        current = self.head
        found = False

        while current:
            if not current.is_free and current.process_id == process_id:
                current.is_free = True
                current.process_id = -1
                found = True
            current = current.next_block
        
        if found:
            self._coalesce_memory()
            
        return found

    def get_blocks(self):
        """Helper generator to iterate blocks for the visualizer."""
        blocks = []
        current = self.head
        while current:
            blocks.append(current)
            current = current.next_block
        return blocks
