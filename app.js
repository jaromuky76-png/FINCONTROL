document.addEventListener('DOMContentLoaded', () => {
    // --- State Management ---
    let tasks = JSON.parse(localStorage.getItem('pd_tasks')) || [];
    let defaultSettings = { 
        startHour: 8, 
        endHour: 18, 
        mainAreas: ['Centro de Servicios', 'Maestros'], 
        involvedAreas: ['Compras', 'TI', 'Mercadeo', 'RRHH'] 
    };
    let settings = JSON.parse(localStorage.getItem('pd_settings')) || defaultSettings;
    // Retrocompatibility for existing users
    if (!settings.mainAreas) settings.mainAreas = defaultSettings.mainAreas;
    if (!settings.involvedAreas) settings.involvedAreas = defaultSettings.involvedAreas;

    let currentViewDays = 7;
    let currentZoom = 100;
    
    // Normalize start date to today
    let currentStartDate = new Date();
    currentStartDate.setHours(0, 0, 0, 0);

    // --- DOM Elements ---
    const inboxList = document.getElementById('inbox-list');
    const emptyInbox = document.getElementById('empty-inbox');
    const inboxCount = document.getElementById('inbox-count');
    const quickAddInput = document.getElementById('quick-add-input');
    
    const calendarHeader = document.getElementById('calendar-header');
    const calendarDaysContainer = document.getElementById('calendar-days-container');
    const calendarTimeColumn = document.querySelector('#calendar-grid .w-16');
    const calendarGrid = document.getElementById('calendar-grid');
    const calendarDateRange = document.getElementById('calendar-date-range');
    
    const taskDetailsPane = document.getElementById('task-details-pane');
    const closeDetailsBtn = document.getElementById('close-details-btn');
    const detailTitle = document.getElementById('detail-title');
    const detailDateDisplay = document.getElementById('detail-date-display');
    
    const zoomOutBtn = document.getElementById('zoom-out');
    const zoomInBtn = document.getElementById('zoom-in');
    const zoomLevelDisplay = document.getElementById('zoom-level');
    
    let activeTaskId = null;

    // --- Theme ---
    const themeToggle = document.getElementById('theme-toggle');
    const htmlElement = document.documentElement;
    themeToggle.addEventListener('click', () => {
        htmlElement.classList.toggle('dark');
        const icon = htmlElement.classList.contains('dark') ? 'moon' : 'sun';
        document.getElementById('theme-icon').setAttribute('data-lucide', icon);
        lucide.createIcons();
    });

    // --- Utils ---
    function saveTasks() { localStorage.setItem('pd_tasks', JSON.stringify(tasks)); }
    function saveSettings() { localStorage.setItem('pd_settings', JSON.stringify(settings)); }
    function generateId() { return Date.now().toString(36) + Math.random().toString(36).substr(2); }
    
    const daysArr = ['DOM', 'LUN', 'MAR', 'MIÉ', 'JUE', 'VIE', 'SÁB'];
    const monthsArr = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
    
    function formatDateRange(start, days) {
        const end = new Date(start);
        end.setDate(start.getDate() + days - 1);
        if (start.getMonth() === end.getMonth()) {
            return `${start.getDate()} - ${end.getDate()} ${monthsArr[start.getMonth()]}, ${start.getFullYear()}`;
        }
        return `${start.getDate()} ${monthsArr[start.getMonth()]} - ${end.getDate()} ${monthsArr[end.getMonth()]}, ${start.getFullYear()}`;
    }

    // --- Rendering Inbox ---
    function renderInbox() {
        const unscheduled = tasks.filter(t => !t.scheduled);
        inboxCount.textContent = unscheduled.length;
        
        // Remove existing task cards
        document.querySelectorAll('.inbox-task-card').forEach(el => el.remove());

        if (unscheduled.length === 0) {
            emptyInbox.classList.remove('hidden');
        } else {
            emptyInbox.classList.add('hidden');
            unscheduled.forEach(task => {
                const div = document.createElement('div');
                div.className = 'inbox-task-card group flex items-center justify-between p-3 bg-panelBg border border-panelBorder rounded-lg mb-2 hover:border-brandAccent/50 cursor-pointer transition-colors cursor-grab active:cursor-grabbing';
                div.draggable = true;
                div.dataset.id = task.id;
                const starColorClass = task.starred ? 'text-amber-500 fill-amber-500' : 'text-textSecondary hover:text-textPrimary';

                div.innerHTML = `
                    <div class="flex flex-col gap-2 w-full pointer-events-none">
                        <span class="text-sm font-bold text-textPrimary leading-tight">${task.title}</span>
                        <div class="flex items-center justify-between mt-1">
                            <div class="flex items-center gap-2">
                                <span class="border border-brandAccent text-brandAccent text-[10px] font-bold px-2 py-0.5 rounded truncate max-w-[100px]">Implementaci...</span>
                                <div class="flex items-center gap-1 text-textSecondary text-[10px] font-medium bg-brandBg px-1.5 py-0.5 rounded border border-panelBorder">
                                    <i data-lucide="calendar" class="w-3 h-3"></i> dd/mm/aaaa
                                </div>
                            </div>
                            <div class="flex items-center gap-2">
                                <button class="star-btn focus:outline-none pointer-events-auto" title="Destacar tarea" data-id="${task.id}">
                                    <i data-lucide="star" class="w-3 h-3 transition-colors ${starColorClass}"></i>
                                </button>
                                <div class="flex items-center gap-0.5 text-[10px] font-medium text-textSecondary">
                                    <i data-lucide="clock" class="w-3 h-3"></i> 0m
                                </div>
                            </div>
                        </div>
                    </div>
                `;
                
                div.addEventListener('click', (e) => {
                    // Prevent opening details if clicking the star button
                    if (e.target.closest('.star-btn')) {
                        task.starred = !task.starred;
                        saveTasks();
                        renderInbox();
                        return;
                    }
                    openTaskDetails(task.id);
                });
                
                div.addEventListener('dragstart', (e) => {
                    e.dataTransfer.setData('text/plain', task.id);
                    e.dataTransfer.effectAllowed = 'move';
                    setTimeout(() => div.classList.add('opacity-50'), 0);
                });
                div.addEventListener('dragend', () => div.classList.remove('opacity-50'));

                inboxList.appendChild(div);
            });
        }
        lucide.createIcons();
    }

    // --- Add Task ---
    quickAddInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter' && quickAddInput.value.trim()) {
            tasks.push({
                id: generateId(),
                title: quickAddInput.value.trim(),
                scheduled: null, // null means it's in the inbox
                duration: 30 // default 30 mins
            });
            quickAddInput.value = '';
            saveTasks();
            renderInbox();
        }
    });

    // --- Rendering Calendar Engine ---
    function renderCalendar() {
        calendarDateRange.textContent = formatDateRange(currentStartDate, currentViewDays);
        zoomLevelDisplay.textContent = `${currentZoom}%`;
        
        // Render Time Column
        calendarTimeColumn.innerHTML = '';
        const basePixelsPerHour = 80;
        const pixelsPerHour = Math.floor(basePixelsPerHour * (currentZoom / 100)); 
        const totalHours = settings.endHour - settings.startHour;
        calendarGrid.style.height = `${totalHours * pixelsPerHour}px`;
        
        // Update Grid background size for 15-minute intervals
        calendarDaysContainer.style.backgroundSize = `100% ${pixelsPerHour / 4}px`;

        for (let i = settings.startHour; i <= settings.endHour; i += 0.25) {
            // Only render up to the end hour strictly
            if (i > settings.endHour) break;
            
            const timeLabel = document.createElement('div');
            
            if (i % 1 === 0) {
                timeLabel.className = 'absolute w-full text-right pr-2 text-xs font-semibold text-textPrimary transform -translate-y-1/2';
            } else {
                timeLabel.className = 'absolute w-full text-right pr-2 text-[9px] text-textSecondary/40 transform -translate-y-1/2';
            }
            
            timeLabel.style.top = `${(i - settings.startHour) * pixelsPerHour}px`;
            timeLabel.textContent = formatHour(i);
            calendarTimeColumn.appendChild(timeLabel);
        }

        // Render Days Header & Grid Columns
        calendarHeader.innerHTML = '';
        calendarDaysContainer.innerHTML = '';

        for (let i = 0; i < currentViewDays; i++) {
            const d = new Date(currentStartDate);
            d.setDate(currentStartDate.getDate() + i);
            const dateStr = d.toISOString().split('T')[0];
            const isToday = d.toDateString() === new Date().toDateString();

            // Header
            const hCol = document.createElement('div');
            hCol.className = 'flex-1 flex flex-col items-center justify-center py-2';
            hCol.innerHTML = `
                <span class="text-[10px] font-semibold text-textSecondary uppercase">${daysArr[d.getDay()]}</span>
                <span class="text-sm font-bold mt-0.5 ${isToday ? 'bg-brandAccent text-white w-6 h-6 flex items-center justify-center rounded-full' : ''}">${d.getDate()}</span>
            `;
            calendarHeader.appendChild(hCol);

            // Grid Column (Drop Zone)
            const gCol = document.createElement('div');
            gCol.className = 'calendar-day-col flex-1 border-r border-panelBorder relative transition-colors';
            gCol.dataset.date = dateStr;
            
            // Allow Drop
            gCol.addEventListener('dragover', (e) => {
                e.preventDefault();
                gCol.classList.add('bg-brandAccent/5');
            });
            gCol.addEventListener('dragleave', () => gCol.classList.remove('bg-brandAccent/5'));
            
            gCol.addEventListener('drop', (e) => {
                e.preventDefault();
                gCol.classList.remove('bg-brandAccent/5');
                const taskId = e.dataTransfer.getData('text/plain');
                scheduleTask(taskId, dateStr, e.offsetY);
            });

            calendarDaysContainer.appendChild(gCol);
        }

        // Render Scheduled Tasks (Calendar Blocks)
        tasks.filter(t => t.scheduled).forEach(task => {
            const col = document.querySelector(`.calendar-day-col[data-date="${task.scheduled.date}"]`);
            if (col) {
                const block = document.createElement('div');
                block.className = 'absolute left-1 right-1 rounded p-2 shadow-md border border-indigo-500/30 cursor-grab active:cursor-grabbing hover:brightness-110 overflow-hidden';
                block.style.backgroundColor = 'rgba(99, 102, 241, 0.15)'; // brandAccent tinted
                
                // Calculate position
                const topPx = (task.scheduled.hour - settings.startHour) * pixelsPerHour;
                const heightPx = (task.duration / 60) * pixelsPerHour;
                
                block.style.top = `${topPx}px`;
                block.style.height = `${heightPx}px`;
                
                block.innerHTML = `
                    <div class="text-xs font-bold text-indigo-400 truncate">${task.title}</div>
                    <div class="text-[9px] text-indigo-500/80">${formatHour(task.scheduled.hour)}</div>
                `;
                
                block.draggable = true;
                block.dataset.id = task.id;
                
                block.addEventListener('click', (e) => {
                    e.stopPropagation();
                    openTaskDetails(task.id);
                });

                block.addEventListener('dragstart', (e) => {
                    e.dataTransfer.setData('text/plain', task.id);
                    e.stopPropagation(); // don't bubble
                    setTimeout(() => block.classList.add('opacity-50'), 0);
                });
                block.addEventListener('dragend', () => block.classList.remove('opacity-50'));

                col.appendChild(block);
            }
        });
    }

    function formatHour(decimalHour) {
        const h = Math.floor(decimalHour);
        const m = Math.round((decimalHour - h) * 60);
        return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}`;
    }

    function scheduleTask(taskId, dateStr, offsetY) {
        const task = tasks.find(t => t.id === taskId);
        if (!task) return;

        const pixelsPerHour = Math.floor(80 * (currentZoom / 100));
        // Calculate raw hour based on Y offset
        let rawHour = settings.startHour + (offsetY / pixelsPerHour);
        
        // Snap to 15 min (0.25 hour) blocks
        const snappedHour = Math.floor(rawHour * 4) / 4;
        
        // Ensure within bounds
        const finalHour = Math.max(settings.startHour, Math.min(settings.endHour - (task.duration/60), snappedHour));

        task.scheduled = {
            date: dateStr,
            hour: finalHour
        };
        saveTasks();
        renderInbox();
        renderCalendar();
    }

    // --- Task Details Panel ---
    const editTaskModal = document.getElementById('edit-task-modal');
    
    function openTaskDetails(taskId) {
        activeTaskId = taskId;
        const task = tasks.find(t => t.id === taskId);
        if (!task) return;

        detailTitle.value = task.title;
        if (task.scheduled) {
            detailDateDisplay.textContent = task.scheduled.date + ' ' + formatHour(task.scheduled.hour);
        } else {
            detailDateDisplay.textContent = 'Sin fecha';
        }

        taskDetailsPane.classList.remove('translate-x-full');
    }

    // Open Edit Modal from Pencil
    document.getElementById('edit-task-btn').addEventListener('click', () => {
        if (!activeTaskId) return;
        const task = tasks.find(t => t.id === activeTaskId);
        if (!task) return;

        // Populate left column
        document.getElementById('edit-modal-title').value = task.title || '';
        document.getElementById('edit-modal-desc').value = task.description || '';
        document.getElementById('edit-modal-subtasks-list').innerHTML = '';
        (task.subtasks || []).forEach(st => {
            const li = document.createElement('li');
            li.className = 'text-sm text-textSecondary flex justify-between bg-brandBg p-2 rounded';
            li.innerHTML = `<span>${st}</span> <i data-lucide="x" class="w-4 h-4 cursor-pointer hover:text-red-500" onclick="this.parentElement.remove()"></i>`;
            document.getElementById('edit-modal-subtasks-list').appendChild(li);
        });

        // Populate right column
        document.getElementById('edit-modal-priority').value = task.priority || 'medium';
        document.getElementById('edit-modal-difficulty').value = task.difficulty || 'leve';
        document.getElementById('edit-modal-level').value = task.level || 'comprador';
        document.getElementById('edit-modal-startdate').value = task.startDate || '';
        document.getElementById('edit-modal-duration-days').value = task.durationDays || 1;
        document.getElementById('edit-modal-enddate').value = task.endDate || '';
        document.getElementById('edit-modal-reminder').checked = !!task.reminder;
        document.getElementById('edit-modal-hrs').value = task.hrs || '';
        document.getElementById('edit-modal-mins').value = task.mins || '';

        // Generate Checkboxes for Main Areas
        const mainContainer = document.getElementById('edit-modal-main-areas');
        mainContainer.innerHTML = '';
        settings.mainAreas.forEach(area => {
            const isChecked = (task.mainAreas || []).includes(area) ? 'checked' : '';
            mainContainer.innerHTML += `
                <label class="flex items-center gap-2 text-sm text-textPrimary cursor-pointer hover:text-brandAccent transition-colors">
                    <input type="checkbox" value="${area}" class="area-cb-main w-4 h-4 rounded border-panelBorder bg-brandBg accent-brandAccent" ${isChecked}>
                    ${area}
                </label>
            `;
        });

        // Generate Checkboxes for Involved Areas
        const invContainer = document.getElementById('edit-modal-involved-areas');
        invContainer.innerHTML = '';
        settings.involvedAreas.forEach(area => {
            const isChecked = (task.involvedAreas || []).includes(area) ? 'checked' : '';
            invContainer.innerHTML += `
                <label class="flex items-center gap-2 text-sm text-textPrimary cursor-pointer hover:text-brandAccent transition-colors">
                    <input type="checkbox" value="${area}" class="area-cb-inv w-4 h-4 rounded border-panelBorder bg-brandBg accent-brandAccent" ${isChecked}>
                    <span class="truncate">${area}</span>
                </label>
            `;
        });

        lucide.createIcons();
        editTaskModal.classList.remove('hidden');
    });

    // Subtask add logic
    document.querySelector('#edit-modal-subtask-input').nextElementSibling.addEventListener('click', addSubtask);
    document.getElementById('edit-modal-subtask-input').addEventListener('keypress', (e) => {
        if(e.key === 'Enter') addSubtask();
    });

    function addSubtask() {
        const input = document.getElementById('edit-modal-subtask-input');
        if(!input.value.trim()) return;
        const li = document.createElement('li');
        li.className = 'text-sm text-textSecondary flex justify-between bg-brandBg p-2 rounded border border-panelBorder';
        li.innerHTML = `<span>${input.value.trim()}</span> <i data-lucide="x" class="w-4 h-4 cursor-pointer hover:text-red-500" onclick="this.parentElement.remove()"></i>`;
        document.getElementById('edit-modal-subtasks-list').appendChild(li);
        input.value = '';
        lucide.createIcons();
    }

    // Save Edit Modal
    document.getElementById('save-edit-modal-btn').addEventListener('click', () => {
        if (!activeTaskId) return;
        const task = tasks.find(t => t.id === activeTaskId);
        if (!task) return;

        task.title = document.getElementById('edit-modal-title').value;
        task.description = document.getElementById('edit-modal-desc').value;
        
        task.subtasks = Array.from(document.querySelectorAll('#edit-modal-subtasks-list li span')).map(s => s.textContent);
        
        task.priority = document.getElementById('edit-modal-priority').value;
        task.difficulty = document.getElementById('edit-modal-difficulty').value;
        task.level = document.getElementById('edit-modal-level').value;
        task.startDate = document.getElementById('edit-modal-startdate').value;
        task.durationDays = document.getElementById('edit-modal-duration-days').value;
        task.endDate = document.getElementById('edit-modal-enddate').value;
        task.reminder = document.getElementById('edit-modal-reminder').checked;
        task.hrs = document.getElementById('edit-modal-hrs').value;
        task.mins = document.getElementById('edit-modal-mins').value;

        task.mainAreas = Array.from(document.querySelectorAll('.area-cb-main:checked')).map(cb => cb.value);
        task.involvedAreas = Array.from(document.querySelectorAll('.area-cb-inv:checked')).map(cb => cb.value);

        saveTasks();
        renderInbox();
        renderCalendar();
        
        // update details pane title
        detailTitle.value = task.title;
        
        editTaskModal.classList.add('hidden');
    });

    document.getElementById('cancel-edit-modal-btn').addEventListener('click', () => {
        editTaskModal.classList.add('hidden');
    });
    
    document.getElementById('close-edit-modal-btn').addEventListener('click', () => {
        editTaskModal.classList.add('hidden');
    });

    closeDetailsBtn.addEventListener('click', () => {
        taskDetailsPane.classList.add('translate-x-full');
        // Save potential edits
        if (activeTaskId) {
            const task = tasks.find(t => t.id === activeTaskId);
            if (task) {
                task.title = detailTitle.value;
                saveTasks();
                renderInbox();
                renderCalendar();
            }
        }
        activeTaskId = null;
    });

    // Delete task from details panel (trash icon logic)
    document.getElementById('delete-task-btn').addEventListener('click', () => {
        if (activeTaskId) {
            tasks = tasks.filter(t => t.id !== activeTaskId);
            saveTasks();
            taskDetailsPane.classList.add('translate-x-full');
            renderInbox();
            renderCalendar();
            activeTaskId = null;
        }
    });

    // --- Calendar Controls ---
    document.getElementById('cal-prev').addEventListener('click', () => {
        currentStartDate.setDate(currentStartDate.getDate() - currentViewDays);
        renderCalendar();
    });

    document.getElementById('cal-next').addEventListener('click', () => {
        currentStartDate.setDate(currentStartDate.getDate() + currentViewDays);
        renderCalendar();
    });

    document.getElementById('cal-today').addEventListener('click', () => {
        currentStartDate = new Date();
        currentStartDate.setHours(0,0,0,0);
        renderCalendar();
    });

    document.querySelectorAll('[data-days]').forEach(btn => {
        btn.addEventListener('click', (e) => {
            // Update active state
            document.querySelectorAll('[data-days]').forEach(b => {
                b.classList.remove('bg-panelHover', 'text-brandAccent');
                b.classList.add('text-textSecondary');
            });
            btn.classList.add('bg-panelHover', 'text-brandAccent');
            btn.classList.remove('text-textSecondary');
            
            currentViewDays = parseInt(btn.dataset.days);
            renderCalendar();
        });
    });

    // --- Zoom Controls ---
    zoomInBtn.addEventListener('click', () => {
        if (currentZoom < 300) {
            currentZoom += 10;
            renderCalendar();
        }
    });

    zoomOutBtn.addEventListener('click', () => {
        if (currentZoom > 50) {
            currentZoom -= 10;
            renderCalendar();
        }
    });

    // --- Settings Modal ---
    const settingsModal = document.getElementById('settings-modal');
    const startHourInput = document.getElementById('settings-start-hour');
    const endHourInput = document.getElementById('settings-end-hour');
    
    function renderSettingsAreas() {
        const mList = document.getElementById('settings-main-areas-list');
        mList.innerHTML = '';
        settings.mainAreas.forEach(a => {
            mList.innerHTML += `<li class="flex justify-between bg-panelHover px-2 py-1 rounded"><span>${a}</span><button class="text-red-500 hover:text-red-400" onclick="window.removeArea('main', '${a}')"><i data-lucide="trash-2" class="w-3 h-3"></i></button></li>`;
        });
        
        const iList = document.getElementById('settings-involved-areas-list');
        iList.innerHTML = '';
        settings.involvedAreas.forEach(a => {
            iList.innerHTML += `<li class="flex justify-between bg-panelHover px-2 py-1 rounded"><span>${a}</span><button class="text-red-500 hover:text-red-400" onclick="window.removeArea('inv', '${a}')"><i data-lucide="trash-2" class="w-3 h-3"></i></button></li>`;
        });
        lucide.createIcons();
    }

    // Global func for inline onclick
    window.removeArea = function(type, name) {
        if(type === 'main') {
            settings.mainAreas = settings.mainAreas.filter(x => x !== name);
        } else {
            settings.involvedAreas = settings.involvedAreas.filter(x => x !== name);
        }
        renderSettingsAreas();
    };

    document.getElementById('add-main-area-btn').addEventListener('click', () => {
        const val = document.getElementById('new-main-area-input').value.trim();
        if(val && !settings.mainAreas.includes(val)) {
            settings.mainAreas.push(val);
            document.getElementById('new-main-area-input').value = '';
            renderSettingsAreas();
        }
    });

    document.getElementById('add-involved-area-btn').addEventListener('click', () => {
        const val = document.getElementById('new-involved-area-input').value.trim();
        if(val && !settings.involvedAreas.includes(val)) {
            settings.involvedAreas.push(val);
            document.getElementById('new-involved-area-input').value = '';
            renderSettingsAreas();
        }
    });

    document.getElementById('btn-settings').addEventListener('click', () => {
        startHourInput.value = settings.startHour;
        endHourInput.value = settings.endHour;
        renderSettingsAreas();
        settingsModal.classList.remove('hidden');
    });

    document.getElementById('close-settings').addEventListener('click', () => {
        settingsModal.classList.add('hidden');
    });

    document.getElementById('save-settings').addEventListener('click', () => {
        settings.startHour = parseInt(startHourInput.value);
        settings.endHour = parseInt(endHourInput.value);
        saveSettings();
        settingsModal.classList.add('hidden');
        renderCalendar();
    });

    // Init
    renderInbox();
    renderCalendar();
});
