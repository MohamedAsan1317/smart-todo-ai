document.addEventListener('DOMContentLoaded', () => {
    // DOM Elements
    const taskForm = document.getElementById('task-form');
    const taskIdInput = document.getElementById('task-id');
    const titleInput = document.getElementById('title');
    const deadlineInput = document.getElementById('deadline');
    const importanceInput = document.getElementById('importance');
    const difficultyInput = document.getElementById('difficulty');
    
    const importanceVal = document.getElementById('importance-val');
    const difficultyVal = document.getElementById('difficulty-val');
    
    const submitBtnText = document.getElementById('submit-btn-text');
    const cancelEditBtn = document.getElementById('cancel-edit');
    
    const taskListElement = document.getElementById('task-list');
    const emptyState = document.getElementById('empty-state');

    // State
    let tasks = JSON.parse(localStorage.getItem('smart_tasks')) || [];

    // Initialize UI
    updateRangeValues();
    
    // Set default deadline to tomorrow
    if (!deadlineInput.value) {
        const tomorrow = new Date();
        tomorrow.setDate(tomorrow.getDate() + 1);
        tomorrow.setHours(12, 0, 0, 0);
        // Format to YYYY-MM-DDThh:mm
        const tzoffset = tomorrow.getTimezoneOffset() * 60000;
        const localISOTime = (new Date(tomorrow - tzoffset)).toISOString().slice(0, 16);
        deadlineInput.value = localISOTime;
    }

    renderTasks();

    // Event Listeners
    importanceInput.addEventListener('input', () => importanceVal.textContent = importanceInput.value);
    difficultyInput.addEventListener('input', () => difficultyVal.textContent = difficultyInput.value);

    taskForm.addEventListener('submit', (e) => {
        e.preventDefault();
        saveOrUpdateTask();
    });

    cancelEditBtn.addEventListener('click', resetForm);

    // Core Logic
    function updateRangeValues() {
        importanceVal.textContent = importanceInput.value;
        difficultyVal.textContent = difficultyInput.value;
    }

    function calculatePriority(deadlineStr, importanceStr, difficultyStr) {
        const importance = parseInt(importanceStr, 10);
        const difficulty = parseInt(difficultyStr, 10);
        
        // Urgency Calculation
        const now = new Date();
        const deadline = new Date(deadlineStr);
        const diffMs = deadline - now;
        const diffDays = diffMs / (1000 * 60 * 60 * 24);
        
        let urgency = 0;
        if (diffDays <= 0) {
            urgency = 10; // Overdue or today
        } else if (diffDays <= 14) {
            // max urgency is 10, drops linearly over 14 days
            urgency = Math.max(0, 10 - (diffDays * (10/14)));
        }
        
        // AI Scoring Algorithm (Weights: Imp 45%, Urg 40%, Diff 15%)
        // High difficulty slightly increases priority as it needs more time/effort
        const score = (importance * 0.45) + (urgency * 0.40) + (difficulty * 0.15);
        
        const finalScore = parseFloat(score.toFixed(1));
        
        let level = 'Low';
        if (finalScore >= 7.0) {
            level = 'High';
        } else if (finalScore >= 4.5) {
            level = 'Medium';
        }

        return { score: finalScore, level: level };
    }

    function saveOrUpdateTask() {
        const id = taskIdInput.value;
        const priorityCalc = calculatePriority(
            deadlineInput.value, 
            importanceInput.value, 
            difficultyInput.value
        );

        const taskData = {
            title: titleInput.value.trim(),
            deadline: deadlineInput.value,
            importance: importanceInput.value,
            difficulty: difficultyInput.value,
            priorityScore: priorityCalc.score,
            priorityLevel: priorityCalc.level,
            updatedAt: new Date().toISOString()
        };

        if (id) {
            // Update
            const index = tasks.findIndex(t => t.id === id);
            if (index !== -1) {
                tasks[index] = { ...tasks[index], ...taskData };
            }
        } else {
            // Add new
            taskData.id = crypto.randomUUID ? crypto.randomUUID() : 'task-' + Date.now();
            taskData.createdAt = new Date().toISOString();
            tasks.push(taskData);
        }

        saveToLocalStorage();
        renderTasks();
        resetForm();
    }

    // Expose for inline buttons (could also use event delegation)
    window.editTask = function(id) {
        const task = tasks.find(t => t.id === id);
        if (!task) return;

        taskIdInput.value = task.id;
        titleInput.value = task.title;
        deadlineInput.value = task.deadline;
        importanceInput.value = task.importance;
        difficultyInput.value = task.difficulty;
        
        updateRangeValues();

        submitBtnText.textContent = 'Update Task';
        cancelEditBtn.classList.remove('hidden');
        
        // Scroll to form
        document.querySelector('.task-form-section').scrollIntoView({ behavior: 'smooth' });
    };

    window.deleteTask = function(id) {
        if (confirm('Are you sure you want to delete this task?')) {
            tasks = tasks.filter(t => t.id !== id);
            saveToLocalStorage();
            renderTasks();
        }
    };

    function resetForm() {
        taskForm.reset();
        taskIdInput.value = '';
        submitBtnText.textContent = 'Add Task';
        cancelEditBtn.classList.add('hidden');
        
        // Reset default deadline
        const tomorrow = new Date();
        tomorrow.setDate(tomorrow.getDate() + 1);
        tomorrow.setHours(12, 0, 0, 0);
        const tzoffset = tomorrow.getTimezoneOffset() * 60000;
        deadlineInput.value = (new Date(tomorrow - tzoffset)).toISOString().slice(0, 16);
        
        updateRangeValues();
    }

    function saveToLocalStorage() {
        localStorage.setItem('smart_tasks', JSON.stringify(tasks));
    }

    function renderTasks() {
        taskListElement.innerHTML = '';

        if (tasks.length === 0) {
            emptyState.classList.remove('hidden');
            return;
        }

        emptyState.classList.add('hidden');

        // Sort by priorityScore descending
        const sortedTasks = [...tasks].sort((a, b) => b.priorityScore - a.priorityScore);

        sortedTasks.forEach(task => {
            const dateObj = new Date(task.deadline);
            const dateStr = dateObj.toLocaleDateString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
            
            const isOverdue = dateObj < new Date() ? '<span style="color:var(--priority-high)"> (Overdue)</span>' : '';

            const card = document.createElement('div');
            card.className = `task-card priority-${task.priorityLevel}`;
            
            card.innerHTML = `
                <div class="task-content">
                    <h3 class="task-title">${escapeHTML(task.title)}</h3>
                    
                    <div class="task-meta">
                        <div class="meta-item" title="Deadline">
                            <i class="ri-calendar-event-line"></i> ${dateStr} ${isOverdue}
                        </div>
                        <div class="meta-item" title="User importance parameter">
                            <i class="ri-star-line"></i> Imp: ${task.importance}/10
                        </div>
                        <div class="meta-item" title="User difficulty parameter">
                            <i class="ri-bar-chart-line"></i> Diff: ${task.difficulty}/10
                        </div>
                    </div>
                    
                    <div class="task-badges">
                        <span class="badge badge-priority ${task.priorityLevel}">${task.priorityLevel} Priority</span>
                        <span class="badge badge-score"><i class="ri-ai-generate"></i> AI Score: ${task.priorityScore}</span>
                    </div>
                </div>
                
                <div class="task-actions">
                    <button class="action-btn" onclick="editTask('${task.id}')" title="Edit">
                        <i class="ri-pencil-line"></i>
                    </button>
                    <button class="action-btn delete" onclick="deleteTask('${task.id}')" title="Delete">
                        <i class="ri-delete-bin-line"></i>
                    </button>
                </div>
            `;
            
            taskListElement.appendChild(card);
        });
    }

    // Helper to prevent XSS
    function escapeHTML(str) {
        return str.replace(/[&<>'"]/g, 
            tag => ({
                '&': '&amp;',
                '<': '&lt;',
                '>': '&gt;',
                "'": '&#39;',
                '"': '&quot;'
            }[tag] || tag)
        );
    }
});
