// ========================================
// State - NO LOCAL STORAGE
// ========================================
let events = [];
let editingId = null;
let pendingAction = null;
let currentFilter = 'all';

// ========================================
// DOM Elements
// ========================================
const menuToggle = document.getElementById('menuToggle');
const dropdownPanel = document.getElementById('dropdownPanel');
const closePanel = document.getElementById('closePanel');
const backdrop = document.getElementById('backdrop');
const eventForm = document.getElementById('eventForm');
const eventDate = document.getElementById('eventDate');
const eventTitle = document.getElementById('eventTitle');
const eventPrice = document.getElementById('eventPrice');
const submitBtn = document.getElementById('submitBtn');
const importBtn = document.getElementById('importBtn');
const exportBtn = document.getElementById('exportBtn');
const fileInput = document.getElementById('fileInput');
const eventsList = document.getElementById('eventsList');
const filterBtns = document.querySelectorAll('.filter-btn');

const totalEventsEl = document.getElementById('totalEvents');
const upcomingEventsEl = document.getElementById('upcomingEvents');
const attendedEventsEl = document.getElementById('attendedEvents');
const totalSpentEl = document.getElementById('totalSpent');

const modalOverlay = document.getElementById('modalOverlay');
const modalIcon = document.getElementById('modalIcon');
const modalTitle = document.getElementById('modalTitle');
const modalMessage = document.getElementById('modalMessage');
const modalCancel = document.getElementById('modalCancel');
const modalConfirm = document.getElementById('modalConfirm');

const toast = document.getElementById('toast');
const toastMessage = document.getElementById('toastMessage');

// ========================================
// Initialize
// ========================================
document.addEventListener('DOMContentLoaded', () => {
    renderEvents();
    updateStats();
    setupListeners();
});

function setupListeners() {
    menuToggle.addEventListener('click', openPanel);
    closePanel.addEventListener('click', closePanelHandler);
    backdrop.addEventListener('click', closePanelHandler);
    eventForm.addEventListener('submit', handleSubmit);
    importBtn.addEventListener('click', () => fileInput.click());
    fileInput.addEventListener('change', handleImport);
    exportBtn.addEventListener('click', handleExport);
    
    filterBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            filterBtns.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            currentFilter = btn.dataset.filter;
            renderEvents();
        });
    });
    
    modalCancel.addEventListener('click', closeModal);
    modalOverlay.addEventListener('click', (e) => {
        if (e.target === modalOverlay) closeModal();
    });
    modalConfirm.addEventListener('click', () => {
        if (pendingAction) pendingAction();
        closeModal();
    });
    
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            closePanelHandler();
            closeModal();
        }
    });
}

// ========================================
// Panel Functions
// ========================================
function openPanel() {
    dropdownPanel.classList.add('active');
    backdrop.classList.add('active');
    document.body.style.overflow = 'hidden';
    eventTitle.focus();
}

function closePanelHandler() {
    dropdownPanel.classList.remove('active');
    backdrop.classList.remove('active');
    document.body.style.overflow = '';
    clearForm();
}

// ========================================
// Date Parser
// ========================================
function parseDate(input) {
    if (!input || !input.trim()) return null;
    const text = input.toLowerCase().trim();
    const today = new Date();
    today.setHours(12, 0, 0, 0);
    
    if (text === 'today') return new Date(today);
    if (text === 'tomorrow') {
        const d = new Date(today);
        d.setDate(d.getDate() + 1);
        return d;
    }
    if (text === 'yesterday') {
        const d = new Date(today);
        d.setDate(d.getDate() - 1);
        return d;
    }
    
    const days = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
    
    const nextMatch = text.match(/^next\s+(sunday|monday|tuesday|wednesday|thursday|friday|saturday)$/);
    if (nextMatch) {
        const target = days.indexOf(nextMatch[1]);
        const current = today.getDay();
        let diff = target - current;
        if (diff <= 0) diff += 7;
        const d = new Date(today);
        d.setDate(d.getDate() + diff);
        return d;
    }
    
    const thisMatch = text.match(/^this\s+(sunday|monday|tuesday|wednesday|thursday|friday|saturday)$/);
    if (thisMatch) {
        const target = days.indexOf(thisMatch[1]);
        const current = today.getDay();
        let diff = target - current;
        if (diff < 0) diff += 7;
        const d = new Date(today);
        d.setDate(d.getDate() + diff);
        return d;
    }
    
    const dayIdx = days.indexOf(text);
    if (dayIdx !== -1) {
        const current = today.getDay();
        let diff = dayIdx - current;
        if (diff <= 0) diff += 7;
        const d = new Date(today);
        d.setDate(d.getDate() + diff);
        return d;
    }
    
    const inMatch = text.match(/^in\s+(\d+)\s+(day|days|week|weeks|month|months)$/);
    if (inMatch) {
        const num = parseInt(inMatch[1]);
        const unit = inMatch[2];
        const d = new Date(today);
        if (unit.startsWith('day')) d.setDate(d.getDate() + num);
        else if (unit.startsWith('week')) d.setDate(d.getDate() + num * 7);
        else if (unit.startsWith('month')) d.setMonth(d.getMonth() + num);
        return d;
    }
    
    if (text === 'next week') {
        const d = new Date(today);
        d.setDate(d.getDate() + 7);
        return d;
    }
    if (text === 'next month') {
        const d = new Date(today);
        d.setMonth(d.getMonth() + 1);
        return d;
    }
    
    const parsed = new Date(input);
    if (!isNaN(parsed.getTime())) return parsed;
    
    return null;
}

function formatDateParts(dateStr) {
    const date = new Date(dateStr);
    const months = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
    return {
        day: date.getDate(),
        month: months[date.getMonth()],
        year: date.getFullYear()
    };
}

function formatDateShort(dateStr) {
    const date = new Date(dateStr);
    const month = date.getMonth() + 1;
    const day = date.getDate();
    const year = date.getFullYear();
    return `${month}/${day}/${year}`;
}

function formatDateForInput(date) {
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

// ========================================
// Status Toggling Logic
// ========================================
function toggleStatus(id, targetStatus) {
    const ev = events.find(e => e.id === id);
    if (!ev) return;

    const newStatus = ev.status === targetStatus ? 'upcoming' : targetStatus;
    
    const messages = {
        'attended': `Mark "${ev.title}" as attended? This will add $${ev.price.toFixed(2)} to your total.`,
        'cancelled': `Mark "${ev.title}" as cancelled?`,
        'upcoming': `Reset "${ev.title}" back to upcoming?`
    };

    const types = {
        'attended': 'success',
        'cancelled': 'warning',
        'upcoming': 'info'
    };

    showModal({
        title: 'Change Status',
        message: messages[newStatus],
        type: types[newStatus],
        onConfirm: () => {
            ev.status = newStatus;
            renderEvents();
            updateStats();
            showToast(`Status updated to ${newStatus}`);
        }
    });
}

function deleteEvent(id) {
    const ev = events.find(e => e.id === id);
    if (!ev) return;
    
    showModal({
        title: 'Delete Event',
        message: `Permanently delete "${ev.title}"?`,
        type: 'danger',
        onConfirm: () => {
            events = events.filter(e => e.id !== id);
            renderEvents();
            updateStats();
            showToast('Event deleted');
        }
    });
}

function editEvent(id) {
    const ev = events.find(e => e.id === id);
    if (!ev) return;
    
    editingId = id;
    eventDate.value = formatDateForInput(new Date(ev.date));
    eventTitle.value = ev.title;
    eventPrice.value = ev.price;
    submitBtn.innerHTML = '<i class="fas fa-save"></i> UPDATE EVENT';
    openPanel();
}

// ========================================
// Rendering
// ========================================
function renderEvents() {
    events.sort((a, b) => new Date(a.date) - new Date(b.date));
    
    let filtered = events;
    if (currentFilter !== 'all') {
        filtered = events.filter(e => e.status === currentFilter);
    }
    
    if (filtered.length === 0) {
        const msg = currentFilter === 'all' 
            ? 'No events yet. Click "New Event" to add one.'
            : `No ${currentFilter} events.`;
        eventsList.innerHTML = `
            <div class="empty-state">
                <i class="fas fa-calendar-times"></i>
                <h3>No Events</h3>
                <p>${msg}</p>
            </div>
        `;
        return;
    }
    
    eventsList.innerHTML = filtered.map(ev => createEventRow(ev)).join('');
}

function createEventRow(ev) {
    const dateParts = formatDateParts(ev.date);
    const dateShort = formatDateShort(ev.date);
    
    const statusIcons = {
        upcoming: 'fa-clock',
        attended: 'fa-check-circle',
        cancelled: 'fa-times-circle'
    };
    
    const statusLabels = {
        upcoming: 'Upcoming',
        attended: 'Attended',
        cancelled: 'Cancelled'
    };

    return `
        <div class="event-row ${ev.status}" data-id="${ev.id}">
            <div class="event-date-block">
                <span class="date-month">${dateParts.month}</span>
                <span class="date-day">${dateParts.day}</span>
                <span class="date-year">${dateParts.year}</span>
            </div>
            <div class="event-details">
                <span class="event-date-text">${dateShort}</span>
                <h3 class="event-name">${escapeHtml(ev.title)}</h3>
                <div class="event-meta">
                    <span class="event-status-badge status-${ev.status}">
                        <i class="fas ${statusIcons[ev.status]}"></i>
                        ${statusLabels[ev.status]}
                    </span>
                </div>
            </div>
            <div class="event-price-display">
                <span class="price-label">Ticket</span>
                <span class="price-value">$${ev.price.toFixed(2)}</span>
            </div>
            <div class="event-actions-group">
                <button class="event-action-btn edit" data-action="edit" data-id="${ev.id}" title="Edit">
                    <i class="fas fa-edit"></i>
                </button>
                <button class="event-action-btn attend ${ev.status === 'attended' ? 'active' : ''}" data-action="attend" data-id="${ev.id}" title="Mark Attended">
                    <i class="fas fa-check"></i>
                </button>
                <button class="event-action-btn cancel ${ev.status === 'cancelled' ? 'active' : ''}" data-action="cancel" data-id="${ev.id}" title="Mark Cancelled">
                    <i class="fas fa-ban"></i>
                </button>
                <button class="event-action-btn delete" data-action="delete" data-id="${ev.id}" title="Delete">
                    <i class="fas fa-trash"></i>
                </button>
            </div>
        </div>
    `;
}

function attachRowListeners() {
    document.querySelectorAll('.event-action-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const action = btn.dataset.action;
            const id = btn.dataset.id;
            
            switch (action) {
                case 'edit': editEvent(id); break;
                case 'attend': toggleStatus(id, 'attended'); break;
                case 'cancel': toggleStatus(id, 'cancelled'); break;
                case 'delete': deleteEvent(id); break;
            }
        });
    });
}

function updateStats() {
    const total = events.length;
    const upcoming = events.filter(e => e.status === 'upcoming').length;
    const attended = events.filter(e => e.status === 'attended').length;
    const totalSpent = events
        .filter(e => e.status === 'attended')
        .reduce((sum, e) => sum + e.price, 0);
    
    totalEventsEl.textContent = total;
    upcomingEventsEl.textContent = upcoming;
    attendedEventsEl.textContent = attended;
    totalSpentEl.textContent = `$${totalSpent.toFixed(2)}`;
}

// ========================================
// Form Handling
// ========================================
function handleSubmit(e) {
    e.preventDefault();
    
    const dateVal = eventDate.value.trim();
    const titleVal = eventTitle.value.trim();
    const priceVal = parseFloat(eventPrice.value) || 0;
    
    const parsedDate = parseDate(dateVal);
    
    if (!parsedDate) {
        showToast('Please enter a valid date', 'error');
        eventDate.focus();
        return;
    }
    
    if (!titleVal) {
        showToast('Please enter an event name', 'error');
        eventTitle.focus();
        return;
    }
    
    const eventData = {
        id: editingId || Date.now().toString(),
        date: parsedDate.toISOString(),
        title: titleVal,
        price: priceVal,
        status: 'upcoming',
        createdAt: new Date().toISOString()
    };
    
    if (editingId) {
        const idx = events.findIndex(ev => ev.id === editingId);
        if (idx !== -1) {
            eventData.status = events[idx].status;
            eventData.createdAt = events[idx].createdAt;
            events[idx] = eventData;
        }
        showToast('Event updated');
        editingId = null;
    } else {
        events.push(eventData);
        showToast('Event added');
    }
    
    renderEvents();
    updateStats();
    clearForm();
    closePanelHandler();
}

function clearForm() {
    eventDate.value = '';
    eventTitle.value = '';
    eventPrice.value = '';
    editingId = null;
    submitBtn.innerHTML = '<i class="fas fa-check"></i> SUBMIT EVENT';
}

// ========================================
// Modal
// ========================================
function showModal({ title, message, type, onConfirm }) {
    modalTitle.textContent = title;
    modalMessage.textContent = message;
    
    modalIcon.className = 'modal-icon ' + type;
    modalConfirm.className = 'modal-btn confirm-btn ' + type;
    
    const icons = {
        success: 'fa-check',
        warning: 'fa-exclamation',
        danger: 'fa-trash',
        info: 'fa-undo'
    };
    
    modalIcon.innerHTML = `<i class="fas ${icons[type] || 'fa-question'}"></i>`;
    
    pendingAction = onConfirm;
    modalOverlay.classList.add('active');
}

function closeModal() {
    modalOverlay.classList.remove('active');
    pendingAction = null;
}

// ========================================
// Toast
// ========================================
function showToast(message, type = 'success') {
    toast.className = 'toast ' + type;
    toastMessage.textContent = message;
    
    const icons = {
        success: 'fa-check-circle',
        error: 'fa-times-circle',
        warning: 'fa-exclamation-circle'
    };
    
    toast.querySelector('i').className = 'fas ' + (icons[type] || icons.success);
    toast.classList.add('show');
    
    setTimeout(() => toast.classList.remove('show'), 3000);
}

// ========================================
// Import / Export
// ========================================
function handleExport() {
    if (events.length === 0) {
        showToast('No events to export', 'warning');
        return;
    }
    
    const data = {
        exportedAt: new Date().toISOString(),
        events: events
    };
    
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `events_${new Date().toISOString().split('T')[0]}.json`;
    a.click();
    URL.revokeObjectURL(url);
    
    showToast(`Exported ${events.length} events`);
}

function handleImport(e) {
    const file = e.target.files[0];
    if (!file) return;
    
    const reader = new FileReader();
    reader.onload = (evt) => {
        try {
            const data = JSON.parse(evt.target.result);
            let imported = [];
            
            if (Array.isArray(data)) {
                imported = data;
            } else if (data.events && Array.isArray(data.events)) {
                imported = data.events;
            } else {
                throw new Error('Invalid format');
            }
            
            const valid = imported.filter(ev => ev.id && ev.date && ev.title).map(ev => ({
                id: ev.id,
                date: ev.date,
                title: ev.title,
                price: parseFloat(ev.price) || 0,
                status: ev.status || 'upcoming',
                createdAt: ev.createdAt || new Date().toISOString()
            }));
            
            if (valid.length === 0) throw new Error('No valid events');
            
            const existingIds = new Set(events.map(e => e.id));
            const newEvents = valid.filter(e => !existingIds.has(e.id));
            
            events = [...events, ...newEvents];
            renderEvents();
            updateStats();
            
            showToast(`Imported ${newEvents.length} events`);
        } catch (err) {
            showToast('Import failed: ' + err.message, 'error');
        }
    };
    
    reader.readAsText(file);
    fileInput.value = '';
}

// ========================================
// Utilities
// ========================================
function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

// ========================================
// Event Delegation for Dynamic Elements
// ========================================
document.addEventListener('click', (e) => {
    const btn = e.target.closest('.event-action-btn');
    if (!btn) return;
    
    const action = btn.dataset.action;
    const id = btn.dataset.id;
    
    switch (action) {
        case 'edit': editEvent(id); break;
        case 'attend': toggleStatus(id, 'attended'); break;
        case 'cancel': toggleStatus(id, 'cancelled'); break;
        case 'delete': deleteEvent(id); break;
    }
});