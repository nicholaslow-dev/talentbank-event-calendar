// Global State for Public Candidate & Employer Portal
let allEvents = [];
let activeTrack = 'all';
let searchQuery = '';
let currentView = 'timeline'; // Default to Timeline Agenda matching official site
let calendarCurrentDate = new Date();

// Initialize on DOM Ready
document.addEventListener('DOMContentLoaded', () => {
  initApp();
  setupEventListeners();
  setupGoToTop();
});

async function initApp() {
  await refreshData();
}

async function refreshData() {
  await Promise.all([loadEvents(), loadStats()]);
}

// Go To Top Scroll Handler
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

// Event Listeners Setup
function setupEventListeners() {
  // Track Filter Pills
  const pills = document.querySelectorAll('#trackFilters .pill');
  pills.forEach(pill => {
    pill.addEventListener('click', (e) => {
      pills.forEach(p => p.classList.remove('active'));
      pill.classList.add('active');
      activeTrack = pill.getAttribute('data-track');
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

  // Close modals on Escape key
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      closeRegModal();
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
    
    const totalEl = document.getElementById('statTotal');
    const activeEl = document.getElementById('statActive');
    const candEl = document.getElementById('statCandidates');
    const boothEl = document.getElementById('statBooths');

    if (totalEl) totalEl.innerText = stats.total_events || 0;
    if (activeEl) activeEl.innerText = stats.active_events || 0;
    if (candEl) candEl.innerText = stats.total_candidate_registrations || 0;
    if (boothEl) boothEl.innerText = stats.total_employer_booths_booked || 0;
  } catch (err) {
    console.error('Failed to load stats', err);
  }
}

// View Mode Switcher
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
    // Hide DRAFT events from public visitors
    if (event.status === 'DRAFT') {
      return false;
    }

    const matchesTrack = activeTrack === 'all' || 
                         event.track.toLowerCase().includes(activeTrack.toLowerCase()) ||
                         activeTrack.toLowerCase().includes(event.track.toLowerCase());
                         
    const matchesSearch = !searchQuery || (
      event.title.toLowerCase().includes(searchQuery) ||
      event.description.toLowerCase().includes(searchQuery) ||
      event.location.toLowerCase().includes(searchQuery)
    );
    return matchesTrack && matchesSearch;
  });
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

// Render Cards Grid for Candidates & Employers
function renderEventsGrid(events) {
  const grid = document.getElementById('eventsGrid');
  if (events.length === 0) {
    grid.innerHTML = `<div style="grid-column: 1/-1; text-align: center; padding: 48px; color: var(--warm-grey);">
      <i class="fa-solid fa-calendar-xmark" style="font-size: 36px; margin-bottom: 12px;"></i>
      <p>No career fairs found matching filters.</p>
    </div>`;
    return;
  }

  grid.innerHTML = events.map(evt => {
    const sDate = new Date(evt.start_time);
    const dateStr = sDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
    const timeStr = sDate.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
    
    const ticketPct = Math.min(100, Math.round((evt.registered_tickets / evt.capacity_tickets) * 100));
    const isFullyBooked = evt.status === 'FULLY_BOOKED' || (evt.registered_tickets >= evt.capacity_tickets && evt.booked_booths >= evt.capacity_booths);

    return `
      <div class="event-card">
        <div class="card-banner" style="background-image: url('${evt.banner_url || 'https://images.unsplash.com/photo-1540575467063-178a50c2df87?w=1200&q=80'}');">
          <span class="status-badge status-${evt.status}">${evt.status}</span>
        </div>
        
        <div class="card-body">
          <div class="card-track">${evt.track} • ${evt.category}</div>
          <h3 class="card-title">${evt.title}</h3>
          
          <div class="card-location">
            <i class="fa-solid fa-location-dot" style="color: var(--red-accent);"></i>
            <span>${evt.location} (${evt.hall})</span>
          </div>
          
          <div class="card-location">
            <i class="fa-regular fa-clock" style="color: var(--champagne-deep);"></i>
            <span>${dateStr} @ ${timeStr}</span>
          </div>

          <div class="card-location">
            <i class="fa-solid fa-ticket" style="color: var(--champagne-deep);"></i>
            <span>Candidate Tickets: <strong>${evt.registered_tickets} / ${evt.capacity_tickets}</strong></span>
          </div>

          <div class="progress-bar" style="margin-bottom: 16px;">
            <div class="progress-fill" style="width: ${ticketPct}%;"></div>
          </div>

          <div class="card-footer">
            ${isFullyBooked ? `
              <button class="btn-gold-action" onclick="openRegModal('${evt.id}', 'CANDIDATE')" style="width: 100%; justify-content: center; background: var(--navy-900); color: var(--paper); border: 1.5px solid var(--navy-900);">
                JOIN WAITLIST →
              </button>
            ` : `
              <button class="btn-gold-action" onclick="openRegModal('${evt.id}', 'CANDIDATE')" style="width: 100%; justify-content: center;">
                REGISTER TO ATTEND →
              </button>
              <button class="btn-red-action" onclick="openRegModal('${evt.id}', 'EMPLOYER')" style="width: 100%; justify-content: center; padding: 10px 16px;">
                JOIN AS EMPLOYER →
              </button>
            `}
          </div>
        </div>
      </div>
    `;
  }).join('');
}

// Dynamic Month Grid Calendar Component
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
          <div class="calendar-event-tag tag-${e.status}" onclick="openRegModal('${e.id}', 'CANDIDATE')" title="${e.title} (${e.status})">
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

// Render Timeline / Agenda View (100% Replica of Official Site)
function renderTimelineView(events) {
  const container = document.getElementById('timelineView');
  if (!container) return;

  if (events.length === 0) {
    container.innerHTML = `<div style="text-align: center; padding: 48px; color: var(--warm-grey);">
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
                  <div class="timeline-event-title">${evt.title}</div>
                  <div class="timeline-event-meta">
                    <span>${evt.location}</span>
                    <span>•</span>
                    ${countdown}
                  </div>
                </div>
                <div class="timeline-actions">
                  <button class="btn-gold-action" onclick="openRegModal('${evt.id}', 'CANDIDATE')">
                    REGISTER TO ATTEND →
                  </button>
                  <button class="btn-red-action" onclick="openRegModal('${evt.id}', 'EMPLOYER')">
                    JOIN AS EMPLOYER →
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

// Registration Modal Handlers
function openRegModal(eventId, regType) {
  const evt = allEvents.find(e => e.id === eventId) || allEvents[0];
  if (!evt) return;

  document.getElementById('regEventId').value = evt.id;
  document.getElementById('regType').value = regType;
  document.getElementById('regEventName').innerText = evt.title;
  document.getElementById('regTypeName').innerText = regType === 'CANDIDATE' ? 'Candidate Free Entry Pass' : 'Employer Booth Request';

  document.getElementById('regPanel').classList.add('active');
  document.getElementById('regBackdrop').classList.add('active');
}

function closeRegModal() {
  document.getElementById('regPanel').classList.remove('active');
  document.getElementById('regBackdrop').classList.remove('active');
}

async function handleRegistrationSubmit(e) {
  e.preventDefault();
  const eventId = document.getElementById('regEventId').value;
  const regType = document.getElementById('regType').value;

  const payload = {
    event_id: eventId,
    full_name: document.getElementById('regName').value,
    email: document.getElementById('regEmail').value,
    registration_type: regType,
    organization_or_university: document.getElementById('regOrg').value
  };

  try {
    const res = await fetch(`/api/events/${eventId}/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });

    if (!res.ok) {
      const errData = await res.json();
      throw new Error(errData.detail || 'Registration failed');
    }

    showToast('Registration successful! Confirmation sent.', 'success');
    closeRegModal();
    await refreshData();
  } catch (err) {
    showToast('Registration Error: ' + err.message, 'error');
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
