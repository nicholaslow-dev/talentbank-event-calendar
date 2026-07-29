// Admin Portal State
let allEvents = [];
let activeStatusFilter = 'all';
let searchQuery = '';
let currentView = 'grid'; // Default to Grid View
let editingEventId = null;
let calendarCurrentDate = new Date();

// Initialize on DOM Ready
document.addEventListener('DOMContentLoaded', () => {
  checkAuthAndInitialize();
  setupEventListeners();
  setupGoToTop();
});

function setupGoToTop() {
  window.addEventListener('scroll', () => {
    const topBtn = document.getElementById('goToTopBtn');
    if (topBtn) {
      if (window.scrollY > 300) {
        topBtn.classList.add('visible');
      } else {
        topBtn.classList.remove('visible');
      }
    }
  });
}

function scrollToTop() {
  window.scrollTo({
    top: 0,
    behavior: 'smooth'
  });
}

function checkAuthAndInitialize() {
  const token = sessionStorage.getItem('tb_admin_token');
  const loginSection = document.getElementById('adminLoginSection');
  const dashboardSection = document.getElementById('adminDashboardSection');
  const headerActions = document.getElementById('adminHeaderActions');

  if (token) {
    if (loginSection) loginSection.style.display = 'none';
    if (dashboardSection) dashboardSection.style.display = 'block';
    if (headerActions) headerActions.style.display = 'flex';
    initApp();
  } else {
    if (loginSection) loginSection.style.display = 'block';
    if (dashboardSection) dashboardSection.style.display = 'none';
    if (headerActions) headerActions.style.display = 'none';
  }
}

function autoFillDemoCredentials() {
  document.getElementById('loginUsername').value = 'admin';
  document.getElementById('loginPassword').value = 'admin123';
}

async function handleAdminLoginSubmit(e) {
  e.preventDefault();
  const username = document.getElementById('loginUsername').value.trim();
  const password = document.getElementById('loginPassword').value.trim();

  try {
    const res = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: username, password: password })
    });

    if (!res.ok) {
      const err = await res.json();
      throw new Error(err.detail || 'Invalid username or password');
    }

    const data = await res.json();
    sessionStorage.setItem('tb_admin_token', data.token);
    showToast('🔑 Authentication successful! Welcome Events Admin.', 'success');
    checkAuthAndInitialize();
  } catch (err) {
    showToast(err.message, 'error');
  }
}

function logoutAdmin() {
  sessionStorage.removeItem('tb_admin_token');
  checkAuthAndInitialize();
  showToast('Logged out of Admin Portal.', 'info');
}

async function initApp() {
  await refreshData();
}

async function refreshData() {
  await Promise.all([loadEvents(), loadStats()]);
}

function setupEventListeners() {
  // Status Filter Pills
  const pills = document.querySelectorAll('#statusFilters .pill');
  pills.forEach(pill => {
    pill.addEventListener('click', (e) => {
      pills.forEach(p => p.classList.remove('active'));
      pill.classList.add('active');
      activeStatusFilter = pill.getAttribute('data-status');
      renderCurrentView();
    });
  });

  // Search Input
  const searchInput = document.getElementById('searchInput');
  if (searchInput) {
    searchInput.addEventListener('input', (e) => {
      searchQuery = e.target.value.toLowerCase();
      renderCurrentView();
    });
  }

  // Close drawers on Escape key
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      closeAdminDrawer();
      closeAIDrawer();
    }
  });
}

// API Calls
async function loadEvents() {
  try {
    const res = await fetch('/api/events');
    if (!res.ok) throw new Error('Failed to load events');
    allEvents = await res.json();
    
    // Set initial calendar date to first event's date if present
    if (allEvents.length > 0) {
      calendarCurrentDate = new Date(allEvents[0].start_time);
    }

    renderCurrentView();
  } catch (err) {
    showToast('Error loading events: ' + err.message, 'error');
  }
}

async function loadStats() {
  try {
    const res = await fetch('/api/stats');
    if (!res.ok) return;
    const stats = await res.json();
    document.getElementById('statTotal').innerText = stats.total_events || 0;
    document.getElementById('statActive').innerText = stats.active_events || 0;
    document.getElementById('statCandidates').innerText = stats.total_candidate_registrations || 0;
    document.getElementById('statBooths').innerText = stats.total_employer_booths_booked || 0;
    
    const clashEl = document.getElementById('statClashes');
    clashEl.innerText = stats.detected_schedule_clashes || 0;
    if (stats.detected_schedule_clashes > 0) {
      clashEl.className = 'stat-value warning';
    } else {
      clashEl.className = 'stat-value success';
    }
  } catch (err) {
    console.error('Failed to load stats', err);
  }
}

// View Switcher
function switchView(mode) {
  currentView = mode;
  document.getElementById('viewBtnGrid').classList.toggle('active', mode === 'grid');
  document.getElementById('viewBtnCalendar').classList.toggle('active', mode === 'calendar');
  const btnTimeline = document.getElementById('viewBtnTimeline');
  if (btnTimeline) btnTimeline.classList.toggle('active', mode === 'timeline');
  renderCurrentView();
}

// Calendar Month Navigation Handlers
function prevCalendarMonth() {
  calendarCurrentDate.setMonth(calendarCurrentDate.getMonth() - 1);
  renderCurrentView();
}

function nextCalendarMonth() {
  calendarCurrentDate.setMonth(calendarCurrentDate.getMonth() + 1);
  renderCurrentView();
}

function todayCalendarMonth() {
  calendarCurrentDate = new Date();
  renderCurrentView();
}

function filterEvents() {
  return allEvents.filter(event => {
    // By default when 'all' is selected, hide COMPLETED events unless the manager clicks the dedicated COMPLETED pill
    let matchesStatus = false;
    if (activeStatusFilter === 'all') {
      matchesStatus = event.status !== 'COMPLETED';
    } else {
      matchesStatus = event.status === activeStatusFilter;
    }

    const matchesSearch = !searchQuery || (
      event.title.toLowerCase().includes(searchQuery) ||
      event.description.toLowerCase().includes(searchQuery) ||
      event.location.toLowerCase().includes(searchQuery)
    );
    return matchesStatus && matchesSearch;
  });
}

function exportFilteredCSV() {
  const searchInput = document.getElementById('searchInput');
  const searchVal = searchInput ? searchInput.value.trim() : '';
  let url = `/api/export/csv?status=${activeStatusFilter}`;
  if (searchVal) {
    url += `&search=${encodeURIComponent(searchVal)}`;
  }
  window.location.href = url;
}

function renderCurrentView() {
  const filtered = filterEvents();
  const gridEl = document.getElementById('eventsGrid');
  const calEl = document.getElementById('calendarView');
  const timeEl = document.getElementById('timelineView');

  gridEl.style.display = currentView === 'grid' ? 'grid' : 'none';
  calEl.style.display = currentView === 'calendar' ? 'block' : 'none';
  if (timeEl) timeEl.style.display = currentView === 'timeline' ? 'flex' : 'none';

  if (currentView === 'grid') {
    renderEventsGrid(filtered);
  } else if (currentView === 'calendar') {
    renderCalendarView(filtered);
  } else if (currentView === 'timeline') {
    renderTimelineView(filtered);
  }
}

// Render Admin Cards Grid
function renderEventsGrid(events) {
  const grid = document.getElementById('eventsGrid');
  if (events.length === 0) {
    grid.innerHTML = `<div style="grid-column: 1/-1; text-align: center; padding: 48px; color: var(--warm-grey-light);">
      <i class="fa-solid fa-calendar-xmark" style="font-size: 36px; margin-bottom: 12px;"></i>
      <p>No events found matching filters.</p>
    </div>`;
    return;
  }

  grid.innerHTML = events.map(evt => {
    const sDate = new Date(evt.start_time);
    const dateStr = sDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
    const timeStr = sDate.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });

    return `
      <div class="event-card">
        <div class="card-banner" style="background-image: url('${evt.banner_url || 'https://images.unsplash.com/photo-1540575467063-178a50c2df87?w=1200&q=80'}');"></div>
        
        <div class="card-body">
          <div class="card-track-header">
            <span class="card-track">${evt.track} • ${evt.category}</span>
            <span class="status-badge status-${evt.status}">${evt.status}</span>
          </div>
          <h3 class="card-title">${evt.title}</h3>
          
          <div class="card-location">
            <i class="fa-solid fa-location-dot" style="color: var(--red-accent);"></i>
            <span>${evt.location} (${evt.hall})</span>
          </div>
          
          <div class="card-location">
            <i class="fa-regular fa-clock" style="color: var(--champagne);"></i>
            <span>${dateStr} @ ${timeStr}</span>
          </div>

          <div class="card-location">
            <i class="fa-solid fa-ticket" style="color: var(--champagne);"></i>
            <span>Candidate Tickets: <strong>${evt.registered_tickets} / ${evt.capacity_tickets}</strong></span>
          </div>

          <div class="card-location" style="margin-bottom: 16px;">
            <i class="fa-solid fa-store" style="color: var(--champagne);"></i>
            <span>Employer Booths: <strong>${evt.booked_booths} / ${evt.capacity_booths}</strong></span>
          </div>

          <div class="card-footer">
            <button class="btn-gold-action" onclick="openAdminDrawer('${evt.id}')" style="width: 100%; justify-content: center;">
              <i class="fa-solid fa-pen-to-square"></i> EDIT EVENT
            </button>
            <button class="btn-navy-outline" onclick="deleteEvent('${evt.id}')" title="Delete Event" style="width: 100%; justify-content: center;">
              <i class="fa-solid fa-trash" style="color: var(--red-accent);"></i> DELETE
            </button>
          </div>
        </div>
      </div>
    `;
  }).join('');
}

// Render Admin Dynamic Month Grid Calendar View
function renderCalendarView(events) {
  const grid = document.getElementById('calendarGrid');
  const monthTitle = document.getElementById('calendarMonthTitle');
  if (!grid) return;

  const year = calendarCurrentDate.getFullYear();
  const month = calendarCurrentDate.getMonth();

  const monthNames = ["January", "February", "March", "April", "May", "June", 
                      "July", "August", "September", "October", "November", "December"];
  if (monthTitle) {
    monthTitle.innerText = `${monthNames[month]} ${year}`;
  }

  const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  let html = days.map(d => `<div class="calendar-day-head">${d}</div>`).join('');

  const firstDayIndex = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const prevMonthDays = new Date(year, month, 0).getDate();

  const today = new Date();
  const isCurrentMonth = today.getFullYear() === year && today.getMonth() === month;

  for (let x = firstDayIndex; x > 0; x--) {
    const pDay = prevMonthDays - x + 1;
    html += `
      <div class="calendar-day-cell other-month">
        <span class="calendar-day-num">${pDay}</span>
      </div>
    `;
  }

  for (let day = 1; day <= daysInMonth; day++) {
    const isToday = isCurrentMonth && today.getDate() === day;
    
    const dayEvts = events.filter(e => {
      const ed = new Date(e.start_time);
      return ed.getFullYear() === year && ed.getMonth() === month && ed.getDate() === day;
    });

    const hasEvts = dayEvts.length > 0;
    html += `
      <div class="calendar-day-cell ${isToday ? 'today' : ''} ${hasEvts ? 'has-events' : ''}">
        <span class="calendar-day-num">${day} ${isToday ? '• TODAY' : ''}</span>
        ${dayEvts.map(e => `
          <div class="calendar-event-tag tag-${e.status}" onclick="openAdminDrawer('${e.id}')" title="Edit ${e.title} (${e.status})">
            ${e.title}
          </div>
        `).join('')}
      </div>
    `;
  }

  const totalCells = firstDayIndex + daysInMonth;
  const nextDays = (totalCells % 7 === 0) ? 0 : 7 - (totalCells % 7);
  for (let j = 1; j <= nextDays; j++) {
    html += `
      <div class="calendar-day-cell other-month">
        <span class="calendar-day-num">${j}</span>
      </div>
    `;
  }

  grid.innerHTML = html;
}

// Render Admin Timeline View
function renderTimelineView(events) {
  const container = document.getElementById('timelineView');
  if (!container) return;

  if (events.length === 0) {
    container.innerHTML = `<div style="text-align: center; padding: 48px; color: var(--warm-grey-light);">
      <i class="fa-solid fa-calendar-xmark" style="font-size: 36px; margin-bottom: 12px;"></i>
      <p>No events found matching filters.</p>
    </div>`;
    return;
  }

  const sorted = [...events].sort((a, b) => new Date(a.start_time) - new Date(b.start_time));
  const groups = {};
  sorted.forEach(evt => {
    const d = new Date(evt.start_time);
    const key = d.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
    if (!groups[key]) groups[key] = [];
    groups[key].push(evt);
  });

  const now = new Date();
  let html = '';
  for (const [monthName, evtList] of Object.entries(groups)) {
    html += `
      <div class="timeline-month-block">
        <div class="timeline-month-header">
          <h3 class="timeline-month-title">${monthName}</h3>
          <span class="timeline-month-count">${evtList.length} ${evtList.length === 1 ? 'EVENT' : 'EVENTS'} ⌃</span>
        </div>
        <div class="timeline-events-list">
          ${evtList.map(evt => {
            const d = new Date(evt.start_time);
            const dayNum = d.getDate();
            const monthShort = d.toLocaleDateString('en-US', { month: 'short' });
            
            const diffTime = d - now;
            const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
            let countdown = '';
            if (diffDays > 0) {
              countdown = `<span class="countdown-badge">🔴 Happening in ${diffDays} ${diffDays === 1 ? 'day' : 'days'}</span>`;
            } else if (diffDays === 0) {
              countdown = `<span class="countdown-badge" style="color: var(--accent-green);">🟢 Happening Today!</span>`;
            }

            return `
              <div class="timeline-event-row">
                <div class="date-pillar">
                  <span class="date-day">${dayNum}</span>
                  <span class="date-month">${monthShort}</span>
                </div>
                <div class="timeline-event-info">
                  <div class="timeline-event-title">${evt.title} <span class="status-badge status-${evt.status}">${evt.status}</span></div>
                  <div class="timeline-event-meta">
                    <span>${evt.location} (${evt.hall})</span>
                    <span>•</span>
                    ${countdown}
                  </div>
                </div>
                <div class="timeline-actions">
                  <button class="btn-gold-action" onclick="openAdminDrawer('${evt.id}')">
                    <i class="fa-solid fa-pen-to-square"></i> EDIT EVENT
                  </button>
                  <button class="btn-navy-outline" onclick="deleteEvent('${evt.id}')" title="Delete Event" style="padding: 10px 16px;">
                    <i class="fa-solid fa-trash" style="color: var(--red-accent);"></i>
                  </button>
                </div>
              </div>
            `;
          }).join('')}
        </div>
      </div>
    `;
  }
  container.innerHTML = html;
}

// Admin Drawer Handlers
function openAdminDrawer(eventId = null) {
  editingEventId = eventId;
  const panel = document.getElementById('adminPanel');
  const backdrop = document.getElementById('adminBackdrop');
  const titleEl = document.getElementById('adminDrawerTitle');
  const clashBox = document.getElementById('adminClashBox');
  clashBox.style.display = 'none';

  if (eventId) {
    const evt = allEvents.find(e => e.id === eventId);
    if (evt) {
      titleEl.innerHTML = '<i class="fa-solid fa-pen-to-square"></i> Edit Career Fair';
      document.getElementById('formEventId').value = evt.id;
      document.getElementById('formTitle').value = evt.title;
      document.getElementById('formTrack').value = evt.track;
      document.getElementById('formCategory').value = evt.category;
      document.getElementById('formLocation').value = evt.location;
      document.getElementById('formHall').value = evt.hall;
      document.getElementById('formStartTime').value = evt.start_time.substring(0, 16);
      document.getElementById('formEndTime').value = evt.end_time.substring(0, 16);
      document.getElementById('formCapBooths').value = evt.capacity_booths;
      document.getElementById('formCapTickets').value = evt.capacity_tickets;
      document.getElementById('formStatus').value = evt.status;
      document.getElementById('formDesc').value = evt.description;
    }
  } else {
    titleEl.innerHTML = '<i class="fa-solid fa-plus"></i> Add New Career Fair';
    document.getElementById('adminForm').reset();
    document.getElementById('formEventId').value = '';
    
    const d = new Date();
    d.setDate(d.getDate() + 30);
    d.setHours(10, 0, 0, 0);
    const d2 = new Date(d);
    d2.setHours(18, 0, 0, 0);

    document.getElementById('formStartTime').value = d.toISOString().substring(0, 16);
    document.getElementById('formEndTime').value = d2.toISOString().substring(0, 16);
  }

  panel.classList.add('active');
  backdrop.classList.add('active');
}

function closeAdminDrawer() {
  document.getElementById('adminPanel').classList.remove('active');
  document.getElementById('adminBackdrop').classList.remove('active');
}

async function auditClashLive() {
  const location = document.getElementById('formLocation').value;
  const hall = document.getElementById('formHall').value;
  const startVal = document.getElementById('formStartTime').value;
  const endVal = document.getElementById('formEndTime').value;
  const eventId = document.getElementById('formEventId').value;
  const clashBox = document.getElementById('adminClashBox');

  if (!location || !hall || !startVal || !endVal) return;

  try {
    const res = await fetch('/api/events/check-clash', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        event_id: eventId || null,
        location: location,
        hall: hall,
        start_time: new Date(startVal).toISOString(),
        end_time: new Date(endVal).toISOString()
      })
    });
    const data = await res.json();
    if (data.has_clash) {
      clashBox.style.display = 'block';
      document.getElementById('adminClashMessage').innerText = data.message;
    } else {
      clashBox.style.display = 'none';
    }
  } catch (err) {
    console.error('Clash audit error', err);
  }
}

async function handleAdminFormSubmit(e) {
  e.preventDefault();
  const eventId = document.getElementById('formEventId').value;
  
  const payload = {
    title: document.getElementById('formTitle').value,
    track: document.getElementById('formTrack').value,
    category: document.getElementById('formCategory').value,
    location: document.getElementById('formLocation').value,
    hall: document.getElementById('formHall').value,
    start_time: new Date(document.getElementById('formStartTime').value).toISOString(),
    end_time: new Date(document.getElementById('formEndTime').value).toISOString(),
    capacity_booths: parseInt(document.getElementById('formCapBooths').value),
    capacity_tickets: parseInt(document.getElementById('formCapTickets').value),
    status: document.getElementById('formStatus').value,
    description: document.getElementById('formDesc').value
  };

  try {
    let url = '/api/events';
    let method = 'POST';
    if (eventId) {
      url = `/api/events/${eventId}`;
      method = 'PUT';
    }

    const res = await fetch(url, {
      method: method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });

    if (!res.ok) throw new Error('Failed to save event');
    showToast('Event saved successfully!', 'success');
    closeAdminDrawer();
    await refreshData();
  } catch (err) {
    showToast('Error saving event: ' + err.message, 'error');
  }
}

async function deleteEvent(eventId) {
  if (!confirm('Are you sure you want to delete this event?')) return;
  try {
    const res = await fetch(`/api/events/${eventId}`, { method: 'DELETE' });
    if (!res.ok) throw new Error('Failed to delete event');
    showToast('Event deleted successfully', 'success');
    await refreshData();
  } catch (err) {
    showToast('Delete error: ' + err.message, 'error');
  }
}

// AI Drawer Handlers
function openAIDrawer() {
  document.getElementById('aiPanel').classList.add('active');
  document.getElementById('aiBackdrop').classList.add('active');
}

function closeAIDrawer() {
  document.getElementById('aiPanel').classList.remove('active');
  document.getElementById('aiBackdrop').classList.remove('active');
}

async function handleAISubmit(e) {
  e.preventDefault();
  const inputEl = document.getElementById('aiPrompt');
  const prompt = inputEl.value.trim();
  if (!prompt) return;

  const msgsEl = document.getElementById('aiMessages');
  
  msgsEl.innerHTML += `<div class="msg msg-user">${escapeHtml(prompt)}</div>`;
  inputEl.value = '';
  msgsEl.scrollTop = msgsEl.scrollHeight;

  try {
    const res = await fetch('/api/ai/command', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ command: prompt })
    });
    const data = await res.json();

    let aiText = data.message;
    if (data.clash_warning) {
      aiText += `<br><span style="color: var(--accent-orange);">⚠️ ${data.clash_warning.message}</span>`;
    }

    msgsEl.innerHTML += `<div class="msg msg-assistant">${aiText}</div>`;
    msgsEl.scrollTop = msgsEl.scrollHeight;
    
    await refreshData();
  } catch (err) {
    msgsEl.innerHTML += `<div class="msg msg-assistant" style="color: var(--red-accent);">Error processing command: ${err.message}</div>`;
  }
}

// Toast Notifications
function showToast(msg, type = 'info') {
  const container = document.getElementById('toastContainer');
  const toast = document.createElement('div');
  toast.className = 'toast';
  let icon = '<i class="fa-solid fa-info-circle" style="color: var(--champagne);"></i>';
  if (type === 'success') icon = '<i class="fa-solid fa-check-circle" style="color: var(--accent-green);"></i>';
  if (type === 'error') icon = '<i class="fa-solid fa-exclamation-circle" style="color: var(--red-accent);"></i>';

  toast.innerHTML = `${icon} <span>${escapeHtml(msg)}</span>`;
  container.appendChild(toast);

  setTimeout(() => {
    toast.remove();
  }, 4000);
}

function escapeHtml(str) {
  return str.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}
