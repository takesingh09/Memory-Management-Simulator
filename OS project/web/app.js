/**
 * ULTIMATE OS MEMORY MANAGEMENT VISUALIZER
 * TABS: Contiguous Memory & Virtual Page Replacement
 */

// ============================================================================
// TAB NAVIGATION LOGIC
// ============================================================================
const tabContig = document.getElementById('tabContiguous');
const tabPaging = document.getElementById('tabPaging');
const contigMode = document.getElementById('contiguousMode');
const pagingMode = document.getElementById('pagingMode');

tabContig.addEventListener('click', () => {
    tabContig.classList.add('active-tab');
    tabPaging.classList.remove('active-tab');
    contigMode.style.display = 'grid';
    pagingMode.style.display = 'none';
});

tabPaging.addEventListener('click', () => {
    tabPaging.classList.add('active-tab');
    tabContig.classList.remove('active-tab');
    pagingMode.style.display = 'grid';
    contigMode.style.display = 'none';
});


// ============================================================================
// MODULE 1: CONTIGUOUS ALLOCATION (First/Best Fit)
// ============================================================================
const FRAME_SIZE = 8;
class MemoryBlock {
    constructor(start_address, actual_size, is_free = true, process_id = -1, exec_time = 0) {
        this.start_address = start_address;
        this.frame_size = is_free ? actual_size : Math.ceil(actual_size / FRAME_SIZE) * FRAME_SIZE;
        this.actual_size = is_free ? actual_size : actual_size;
        this.internal_frag = is_free ? 0 : this.frame_size - this.actual_size;
        this.is_free = is_free;
        this.process_id = process_id;
        this.exec_time = exec_time; 
        this.max_exec = exec_time;  
        this.timer_id = null;
        this.next = null;
    }
}

class MemoryManager {
    constructor(total_size) {
        this.total_size = total_size;
        this.head = new MemoryBlock(0, total_size);
        this.page_faults_first = 0;
        this.page_faults_best = 0;
    }
    _split_block(block, size_needed, exec_time, process_id) {
        let frame_allocation = Math.ceil(size_needed / FRAME_SIZE) * FRAME_SIZE;
        if (block.frame_size === frame_allocation) {
            block.is_free = false; block.process_id = process_id; block.actual_size = size_needed;
            block.internal_frag = frame_allocation - size_needed; block.exec_time = exec_time; block.max_exec = exec_time;
            return block;
        }
        const leftover = new MemoryBlock(block.start_address + frame_allocation, block.frame_size - frame_allocation, true, -1, 0);
        leftover.next = block.next; block.next = leftover;
        block.is_free = false; block.process_id = process_id; block.actual_size = size_needed;
        block.frame_size = frame_allocation; block.internal_frag = frame_allocation - size_needed; 
        block.exec_time = exec_time; block.max_exec = exec_time;
        return block;
    }
    _coalesce_memory() {
        let current = this.head;
        while (current && current.next) {
            if (current.is_free && current.next.is_free) {
                const obsolete = current.next;
                current.frame_size += obsolete.frame_size; current.actual_size += obsolete.actual_size; current.next = obsolete.next;
            } else { current = current.next; }
        }
    }
    allocate_first_fit(process_id, size_needed, exec_time) {
        let current = this.head; let required_frames = Math.ceil(size_needed / FRAME_SIZE) * FRAME_SIZE;
        while (current) {
            if (current.is_free && current.frame_size >= required_frames) return this._split_block(current, size_needed, exec_time, process_id);
            current = current.next;
        }
        this.page_faults_first++;
        return null;
    }
    allocate_best_fit(process_id, size_needed, exec_time) {
        let current = this.head; let best_block = null; let required_frames = Math.ceil(size_needed / FRAME_SIZE) * FRAME_SIZE;
        while (current) {
            if (current.is_free && current.frame_size >= required_frames) {
                if (!best_block || current.frame_size < best_block.frame_size) best_block = current;
            }
            current = current.next;
        }
        if (best_block) return this._split_block(best_block, size_needed, exec_time, process_id);
        this.page_faults_best++;
        return null;
    }
    deallocate(process_id) {
        let current = this.head; let found = false;
        while (current) {
            if (!current.is_free && current.process_id === process_id) {
                current.is_free = true; current.process_id = -1; current.actual_size = current.frame_size; current.internal_frag = 0;
                if (current.timer_id) clearInterval(current.timer_id);
                found = true;
            }
            current = current.next;
        }
        if (found) this._coalesce_memory();
        return found;
    }
    compact_memory() {
        let allocated = []; let total_free = 0; let current = this.head;
        while (current) {
            if (current.is_free) total_free += current.frame_size; else allocated.push(current);
            current = current.next;
        }
        let cur_addr = 0; let p_head = null; let p_last = null;
        allocated.forEach(block => {
            let b = new MemoryBlock(cur_addr, block.actual_size, false, block.process_id, block.exec_time);
            b.frame_size = block.frame_size; b.internal_frag = block.internal_frag; b.max_exec = block.max_exec; b.timer_id = block.timer_id;
            if (!p_head) p_head = b; if (p_last) p_last.next = b;
            p_last = b; cur_addr += block.frame_size;
        });
        if (total_free > 0) {
            let free_mega = new MemoryBlock(cur_addr, total_free, true, -1, 0);
            if (!p_head) p_head = free_mega; if (p_last) p_last.next = free_mega;
        }
        this.head = p_head;
    }
    get_blocks() {
        const blocks = []; let current = this.head;
        while (current) { blocks.push(current); current = current.next; }
        return blocks;
    }
}

const TOTAL_MEMORY = 256;
const osMemory = new MemoryManager(TOTAL_MEMORY);
let currentPid = 1;
let waitQueue = []; 

function checkWaitQueue() {
    if (waitQueue.length === 0) return;
    let pending = [...waitQueue]; waitQueue = []; let processedAny = false;
    pending.forEach(job => {
        let block = job.algo === 'first' ? osMemory.allocate_first_fit(job.id, job.size, job.time) : osMemory.allocate_best_fit(job.id, job.size, job.time);
        if (block) { processedAny = true; setupExecutionTimer(block); } else { waitQueue.push(job); }
    });
    if (processedAny) { renderQueue(); renderContiguous(); }
}
function processDeallocation(pid) {
    if (osMemory.deallocate(pid)) { renderContiguous(); checkWaitQueue(); return true; }
    return false;
}
function setupExecutionTimer(block) {
    if (block.max_exec <= 0) return;
    block.timer_id = setInterval(() => {
        block.exec_time--;
        if (block.exec_time <= 0) { clearInterval(block.timer_id); processDeallocation(block.process_id); } else { renderContiguous(); }
    }, 1000);
}
function renderQueue() {
    const qBox = document.getElementById('waitQueueContainer'); qBox.innerHTML = '';
    if (waitQueue.length === 0) { qBox.innerHTML = '<span class="empty-msg">Queue is empty</span>'; return; }
    waitQueue.forEach(job => {
        let el = document.createElement('div'); el.className = 'queue-item';
        el.innerHTML = `<strong>PID ${job.id}</strong> - ${job.size}KB<br>Waiting for Free Memory`; qBox.appendChild(el);
    });
}
function renderContiguous(animatedBlock = null) {
    const memoryTrack = document.getElementById('memoryTrack'); memoryTrack.innerHTML = '';
    let blocks = osMemory.get_blocks(); let freeMem = 0; let allocMem = 0; let totIntFrag = 0; let freeChunks = 0; let maxFreeChunk = 0;

    blocks.forEach(block => {
        const widthPercent = (block.frame_size / TOTAL_MEMORY) * 100;
        const div = document.createElement('div');
        div.className = `mem-block ${block.is_free ? 'mem-free' : ''}`; div.style.width = `${widthPercent}%`;
        
        if (block.is_free) {
            freeMem += block.frame_size; freeChunks++; if (block.frame_size > maxFreeChunk) maxFreeChunk = block.frame_size;
            div.innerHTML = `<span class="mem-block-size">${block.frame_size}K</span>`;
        } else {
            allocMem += block.actual_size; totIntFrag += block.internal_frag;
            const percActual = (block.actual_size / block.frame_size) * 100;
            const percFrag = (block.internal_frag / block.frame_size) * 100;
            let htmlStr = `<div class="mem-actual" style="flex: ${percActual};"><span style="font-weight:bold">${block.actual_size}K</span><span class="mem-block-pid">PID ${block.process_id}</span>${block.max_exec > 0 ? `<div class="exec-progress" style="display:block; width:${(block.exec_time/block.max_exec)*100}%"></div>` : ''}</div>`;
            if (block.internal_frag > 0) htmlStr += `<div class="mem-frag" style="flex: ${percFrag};">${block.internal_frag}K Frag</div>`;
            div.innerHTML = htmlStr;
        }
        if (animatedBlock && block.start_address === animatedBlock.start_address) div.classList.add('flash');
        memoryTrack.appendChild(div);
    });

    document.getElementById('statFree').innerText = `${freeMem} KB`; document.getElementById('statAlloc').innerText = `${allocMem} KB`;
    document.getElementById('statInternal').innerText = `${totIntFrag} KB`;
    document.getElementById('statExternal').innerText = (freeChunks > 1) ? `High (Max Block is ${maxFreeChunk}KB)` : `None (Space is Contiguous)`;
    document.getElementById('statExternal').className = freeChunks > 1 ? 'accent-red' : 'accent-blue';
}

document.getElementById('allocateBtn').addEventListener('click', () => {
    let size = parseInt(document.getElementById('sizeInput').value);
    let time = parseInt(document.getElementById('timeInput').value) || 0;
    if (isNaN(size) || size <= 0) return alert("Enter valid Size!");
    let algo = document.getElementById('algoSelect').value;
    let blockInfo = algo === 'first' ? osMemory.allocate_first_fit(currentPid, size, time) : osMemory.allocate_best_fit(currentPid, size, time);
    if (blockInfo) { setupExecutionTimer(blockInfo); renderContiguous(blockInfo); } else { waitQueue.push({ id: currentPid, size, time, algo }); renderQueue(); }
    currentPid++; document.getElementById('sizeInput').value = ''; document.getElementById('timeInput').value = '';
});

document.getElementById('deallocateBtn').addEventListener('click', () => {
    let pid = parseInt(document.getElementById('pidInput').value);
    if (!isNaN(pid)) { if (!processDeallocation(pid)) alert("PID not found!"); document.getElementById('pidInput').value = ''; }
});

document.getElementById('compactBtn').addEventListener('click', () => {
    osMemory.compact_memory(); renderContiguous(); setTimeout(() => { checkWaitQueue(); }, 700); 
});

renderContiguous();

const modal = document.getElementById('statsModal'); let perfChart = null;
document.getElementById('statsBtn').addEventListener('click', () => {
    modal.style.display = 'flex'; const ctx = document.getElementById('performanceChart').getContext('2d');
    if (perfChart) perfChart.destroy();
    perfChart = new Chart(ctx, {
        type: 'bar', data: { labels: ['First-Fit', 'Best-Fit'], datasets: [{ label: 'Fragmentation Fails (Lower is Better)', data: [osMemory.page_faults_first, osMemory.page_faults_best], backgroundColor: ['rgba(139, 92, 246, 0.6)', 'rgba(59, 130, 246, 0.6)'], borderColor: ['rgba(139, 92, 246, 1)', 'rgba(59, 130, 246, 1)'], borderWidth: 2 }] },
        options: { responsive: true, maintainAspectRatio: false, scales: { y: { beginAtZero: true, grid: { color: 'rgba(255,255,255,0.1)' }, ticks: { color: 'white', stepSize: 1 } }, x: { ticks: { color: 'white' } } }, plugins: { legend: { labels: { color: 'white' } } } }
    });
});
document.getElementById('closeModal').addEventListener('click', () => { modal.style.display = 'none'; });



// ============================================================================
// MODULE 2: VIRTUAL MEMORY PAGE REPLACEMENT (FIFO / LRU)
// ============================================================================

let pr_ReferenceSeq = [];
let pr_CurrentStepIndex = 0;
let pr_FramesCount = 4;
let pr_PhysicalFrames = []; 
// physicalFrames is an array of objects: { pageData: string, lastUsed: int, insertedAt: int }
let pr_Hits = 0;
let pr_Faults = 0;
let pr_TimeCounter = 0;
let pr_AutoPlayInterval = null;

const loadBtn = document.getElementById('loadPagingBtn');
const stepBtn = document.getElementById('stepPageBtn');
const autoPlayBtn = document.getElementById('autoPlayPageBtn');
const frameContainer = document.getElementById('frameContainer');
const historyTape = document.getElementById('historyTape');
const pTargetDisplay = document.getElementById('targetPageDisplay');

function resetPagingEnvironment() {
    pr_FramesCount = parseInt(document.getElementById('frameCount').value);
    pr_PhysicalFrames = Array(pr_FramesCount).fill(null);
    pr_CurrentStepIndex = 0; pr_Hits = 0; pr_Faults = 0; pr_TimeCounter = 0;
    
    // Parse Input
    let strInput = document.getElementById('refString').value;
    pr_ReferenceSeq = strInput.split(',').map(s => s.trim()).filter(s => s !== '');
    
    historyTape.innerHTML = '';
    pTargetDisplay.innerText = '--';
    
    updatePagingUI();
    stepBtn.disabled = false;
    autoPlayBtn.disabled = false;
}

loadBtn.addEventListener('click', () => {
    if (pr_AutoPlayInterval) { clearInterval(pr_AutoPlayInterval); pr_AutoPlayInterval = null; autoPlayBtn.innerText = "⏩ Auto Play"; }
    resetPagingEnvironment();
});

function stepNextPage() {
    if (pr_CurrentStepIndex >= pr_ReferenceSeq.length) return false;
    
    const targetPage = pr_ReferenceSeq[pr_CurrentStepIndex];
    const algo = document.getElementById('pageAlgoSelect').value;
    pTargetDisplay.innerText = targetPage;
    pr_TimeCounter++;

    // Check if Page is already Hit
    let isHit = false;
    let frameHitIndex = -1;
    
    for (let i = 0; i < pr_PhysicalFrames.length; i++) {
        if (pr_PhysicalFrames[i] && pr_PhysicalFrames[i].pageData === targetPage) {
            isHit = true;
            frameHitIndex = i;
            pr_PhysicalFrames[i].lastUsed = pr_TimeCounter; // Update LRU tracking
            break;
        }
    }

    if (isHit) {
        pr_Hits++;
        drawHistoryTape(targetPage, true);
    } else {
        pr_Faults++;
        drawHistoryTape(targetPage, false);
        // Page Fault! Find an empty frame, or enforce replacement.
        let emptyIndex = pr_PhysicalFrames.findIndex(f => f === null);
        
        if (emptyIndex !== -1) {
            // Space available
            pr_PhysicalFrames[emptyIndex] = { pageData: targetPage, lastUsed: pr_TimeCounter, insertedAt: pr_TimeCounter };
            frameHitIndex = emptyIndex;
        } else {
            // Replacement required
            let victimIndex = 0;
            if (algo === 'fifo') {
                // Find oldest inserted
                let oldestInsert = Infinity;
                for (let i = 0; i < pr_PhysicalFrames.length; i++) {
                    if (pr_PhysicalFrames[i].insertedAt < oldestInsert) {
                        oldestInsert = pr_PhysicalFrames[i].insertedAt;
                        victimIndex = i;
                    }
                }
            } else if (algo === 'lru') {
                // Find least recently used
                let oldestUsed = Infinity;
                for (let i = 0; i < pr_PhysicalFrames.length; i++) {
                    if (pr_PhysicalFrames[i].lastUsed < oldestUsed) {
                        oldestUsed = pr_PhysicalFrames[i].lastUsed;
                        victimIndex = i;
                    }
                }
            } else if (algo === 'optimal') {
                // Find page accessed furthest in the future
                let furthestAccess = -1;
                for (let i = 0; i < pr_PhysicalFrames.length; i++) {
                    let pageMemory = pr_PhysicalFrames[i].pageData;
                    
                    // Look ahead in the reference string
                    let nextUse = -1;
                    for (let j = pr_CurrentStepIndex + 1; j < pr_ReferenceSeq.length; j++) {
                        if (pr_ReferenceSeq[j] === pageMemory) {
                            nextUse = j;
                            break;
                        }
                    }
                    
                    // If never used again, this is our absolutely perfect victim
                    if (nextUse === -1) {
                        victimIndex = i;
                        break;
                    }
                    
                    // Otherwise, find the one used furthest away
                    if (nextUse > furthestAccess) {
                        furthestAccess = nextUse;
                        victimIndex = i;
                    }
                }
            }
            
            // Swap out victim
            pr_PhysicalFrames[victimIndex] = { pageData: targetPage, lastUsed: pr_TimeCounter, insertedAt: pr_TimeCounter };
            frameHitIndex = victimIndex; // For UI flash
        }
    }

    pr_CurrentStepIndex++;
    updatePagingUI(frameHitIndex);
    return true;
}

// -------------------------------------------------------------
// Paging DOM Updaters
// -------------------------------------------------------------
function updatePagingUI(flashIndex = -1) {
    document.getElementById('statPagesLeft').innerText = pr_ReferenceSeq.length - pr_CurrentStepIndex;
    document.getElementById('statPageHits').innerText = pr_Hits;
    document.getElementById('statPageFaults').innerText = pr_Faults;

    frameContainer.innerHTML = '';
    for (let i = 0; i < pr_FramesCount; i++) {
        let frameSlot = document.createElement('div');
        
        if (pr_PhysicalFrames[i]) {
            frameSlot.className = 'frame-slot filled';
            frameSlot.innerText = pr_PhysicalFrames[i].pageData;
            if (i === flashIndex) {
                frameSlot.classList.add('just-updated');
            }
        } else {
            frameSlot.className = 'frame-slot';
            frameSlot.innerText = '-';
        }
        frameContainer.appendChild(frameSlot);
    }

    if (pr_CurrentStepIndex >= pr_ReferenceSeq.length) {
        stepBtn.disabled = true;
        autoPlayBtn.disabled = true;
        if (pr_AutoPlayInterval) { clearInterval(pr_AutoPlayInterval); autoPlayBtn.innerText = "⏩ Auto Play"; }
    }
}

function drawHistoryTape(val, isHit) {
    let el = document.createElement('span');
    el.className = `history-item ${isHit ? 'hit-pill' : 'fault-pill'}`;
    el.innerText = `${val}`;
    historyTape.appendChild(el);
}

stepBtn.addEventListener('click', () => {
    stepNextPage();
});

autoPlayBtn.addEventListener('click', () => {
    if (pr_AutoPlayInterval) {
        clearInterval(pr_AutoPlayInterval);
        pr_AutoPlayInterval = null;
        autoPlayBtn.innerText = "⏩ Auto Play";
    } else {
        autoPlayBtn.innerText = "⏸ Pause";
        pr_AutoPlayInterval = setInterval(() => {
            if (!stepNextPage()) {
                clearInterval(pr_AutoPlayInterval);
                pr_AutoPlayInterval = null;
                autoPlayBtn.innerText = "⏩ Auto Play";
            }
        }, 800); // Step every 0.8 seconds
    }
});

// Initialize Paging with defaults so it's not blank
resetPagingEnvironment();
