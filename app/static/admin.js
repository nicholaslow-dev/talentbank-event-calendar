// Admin Portal State
let allEvents = [];
let activeStatusFilter = 'all';
let searchQuery = '';
let currentView = 'grid'; // Default to Grid View
let editingEventId = null;
let calendarCurrentDate = new Date();

// Initialize on DOM Ready
document.addEventListener('DOMContentLoaded', () => {
  populateComboboxes();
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
  populateComboboxes();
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
    }
  });
}

// API Calls
async function loadEvents() {
  try {
    const res = await fetch('/api/events');
    if (!res.ok) throw new Error('Failed to load events');
    allEvents = await res.json();
    
    // Set initial calendar date to nearest active event month
    if (allEvents.length > 0) {
      setNearestEventCalendarDate();
    }

    renderCurrentView();
  } catch (err) {
    showToast('Error loading events: ' + err.message, 'error');
  }
}

async function loadStats() {
  try {
    const periodSelect = document.getElementById('kpiPeriodSelect');
    const period = periodSelect ? periodSelect.value : 'year';

    const res = await fetch(`/api/stats?period=${period}`);
    if (!res.ok) return;
    const stats = await res.json();
    
    document.getElementById('statTotal').innerText = stats.total_events || 0;
    document.getElementById('statActive').innerText = stats.active_events || 0;
    document.getElementById('statCandidates').innerText = (stats.total_candidate_registrations || 0).toLocaleString();
    document.getElementById('statBooths').innerText = (stats.total_employer_booths_booked || 0).toLocaleString();
    
    // Update Candidate Target & Progress Bar
    const candTarget = stats.candidate_target || 20000;
    const candPct = stats.candidate_pct || 0;
    const candTargetEl = document.getElementById('statCandTarget');
    const candPctEl = document.getElementById('statCandPct');
    const candBarEl = document.getElementById('statCandBar');
    if (candTargetEl) candTargetEl.innerText = candTarget.toLocaleString();
    if (candPctEl) candPctEl.innerText = `${candPct}% Goal`;
    if (candBarEl) candBarEl.style.width = `${candPct}%`;

    // Update Booth Target & Progress Bar
    const boothTarget = stats.booth_target || 1000;
    const boothPct = stats.booth_pct || 0;
    const boothTargetEl = document.getElementById('statBoothTarget');
    const boothPctEl = document.getElementById('statBoothPct');
    const boothBarEl = document.getElementById('statBoothBar');
    if (boothTargetEl) boothTargetEl.innerText = boothTarget.toLocaleString();
    if (boothPctEl) boothPctEl.innerText = `${boothPct}% Goal`;
    if (boothBarEl) boothBarEl.style.width = `${boothPct}%`;

    // Update Clash Status
    const clashEl = document.getElementById('statClashes');
    if (clashEl) {
      clashEl.innerText = stats.detected_schedule_clashes || 0;
      if (stats.detected_schedule_clashes > 0) {
        clashEl.className = 'stat-value warning';
      } else {
        clashEl.className = 'stat-value success';
      }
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

function setNearestEventCalendarDate() {
  const activeEvents = allEvents.filter(e => e.status !== 'CANCELLED');
  if (activeEvents.length > 0) {
    const now = new Date();
    const sorted = [...activeEvents].sort((a, b) => new Date(a.start_time) - new Date(b.start_time));
    const future = sorted.find(e => new Date(e.start_time) >= now);
    if (future) {
      calendarCurrentDate = new Date(future.start_time);
    } else {
      calendarCurrentDate = new Date(sorted[sorted.length - 1].start_time);
    }
  } else {
    calendarCurrentDate = new Date();
  }
}

function todayCalendarMonth() {
  setNearestEventCalendarDate();
  renderCurrentView();
}

// State & Field Options for Searchable Comboboxes (Matching User Portal)
const stateOptionsList = [
  "All states", "Johor", "Klang Valley", "Kuala Lumpur", "Melacca", "Negeri Sembilan", 
  "Pahang", "Penang", "Perak", "Sabah", "Sarawak", "Selangor", "Terengganu"
];

const fieldOptionsList = [
  "All fields", "Accounting", "Accounting & Finance", "Agriculture", "American Education", 
  "Animation", "Applied Innovation", "Applied Science", "Applied Sciences", "Arabic Studies", 
  "Architecture", "Art & Design", "Arts", "Arts & Social Sciences", "Aviation", "Banking", 
  "Biosciences", "Biotechnology", "Build Environment & Architecture", "Built Environment", 
  "Business", "Business & Economics", "Business Administration", "Business and Finance", 
  "Chinese Studies", "Communication", "Computer Management", "Computer Science", "Computing", 
  "Counseling", "Culinary", "Data & Mathematics", "Dentistry", "Design", "Earth & Marine Science", 
  "Economics", "Education", "Engineering", "Engineering & Tech", "ESG & Sustainability", 
  "Environment", "Fashion", "Film and Television", "Finance", "Finance & Business", "Food Science", 
  "Games and Animation", "Graduate Choice", "Health Sciences", "Health & Lifesciences", "Hospitality", 
  "Hospitality & Tourism Management", "Human Resource", "Humanities", "Information Technology", 
  "Insurance", "Interior Design", "Law", "Management & Marketing", "Maritime Studies", 
  "Mass Communication", "Medical & Life Sciences", "Medicine", "Multimedia", "Nursing", 
  "Pharmacy", "Psychology", "Science & Technology", "Semiconductor", "Social Sciences", 
  "Tech & AI", "Technology Management", "Tourism & Hospitality"
];

function populateComboboxes() {
  const dropdownState = document.getElementById('dropdownState');
  if (dropdownState) {
    dropdownState.innerHTML = stateOptionsList.map(opt => `
      <div class="cf-option" onclick="selectComboboxOption('stateInput', 'dropdownState', '${opt}')">${opt}</div>
    `).join('');
  }

  const dropdownField = document.getElementById('dropdownField');
  if (dropdownField) {
    dropdownField.innerHTML = fieldOptionsList.map(opt => `
      <div class="cf-option" onclick="selectComboboxOption('fieldInput', 'dropdownField', '${opt}')">${opt}</div>
    `).join('');
  }
}
populateComboboxes();

let currentSelectedFields = [];

function focusFieldInput() {
  const input = document.getElementById('tagInputField');
  if (input) input.focus();
}

function renderFieldChips() {
  const wrapper = document.getElementById('chipsWrapper');
  if (wrapper) {
    wrapper.innerHTML = currentSelectedFields.map(field => `
      <span class="field-chip">
        ${field}
        <i class="fa-solid fa-xmark chip-remove" onclick="removeFieldTag('${field.replace(/'/g, "\\'")}')" title="Remove ${field}"></i>
      </span>
    `).join('');
  }

  renderFieldsPickerDropdown();
}

function renderFieldsPickerDropdown(filterTerm = '') {
  const dropdown = document.getElementById('fieldsPickerDropdown');
  if (!dropdown) return;

  const term = (filterTerm || '').trim().toLowerCase();
  const available = fieldOptionsList.filter(f => f !== 'All fields');
  const filtered = available.filter(f => f.toLowerCase().includes(term));

  dropdown.innerHTML = filtered.map(field => {
    const isSelected = currentSelectedFields.includes(field);
    return `
      <div class="fields-picker-item ${isSelected ? 'selected' : ''}" onclick="toggleFieldTag('${field.replace(/'/g, "\\'")}')">
        <span>${field}</span>
        ${isSelected ? '<i class="fa-solid fa-check" style="color: #27ae60;"></i>' : '<i class="fa-solid fa-plus" style="color: #b8860b; opacity: 0.6;"></i>'}
      </div>
    `;
  }).join('');
}

function toggleFieldTag(field) {
  if (currentSelectedFields.includes(field)) {
    removeFieldTag(field);
  } else {
    addFieldTag(field);
  }
}

function addFieldTag(field) {
  const trimmed = field.trim();
  if (!trimmed) return;
  if (!currentSelectedFields.includes(trimmed)) {
    currentSelectedFields.push(trimmed);
  }
  const input = document.getElementById('tagInputField');
  if (input) input.value = '';
  renderFieldChips();
}

function removeFieldTag(field) {
  currentSelectedFields = currentSelectedFields.filter(f => f !== field);
  renderFieldChips();
}

function handleTagInputKey(e) {
  if (e.key === 'Enter' || e.key === ',') {
    e.preventDefault();
    const val = e.target.value;
    if (val.trim()) {
      addFieldTag(val);
    }
  } else if (e.key === 'Backspace' && e.target.value === '') {
    if (currentSelectedFields.length > 0) {
      currentSelectedFields.pop();
      renderFieldChips();
    }
  }
}

function filterFieldsPickerOptions(val) {
  renderFieldsPickerDropdown(val);
}

function openCombobox(dropdownId) {
  document.querySelectorAll('.cf-combobox-dropdown').forEach(d => {
    if (d.id !== dropdownId) d.classList.remove('open');
  });

  const dropdown = document.getElementById(dropdownId);
  if (dropdown) {
    dropdown.classList.add('open');
    const wrapper = dropdown.closest('.cf-combobox-wrapper');
    if (wrapper) {
      document.querySelectorAll('.cf-combobox-wrapper').forEach(w => w.style.zIndex = '1');
      wrapper.style.zIndex = '999';
    }
  }
}

function toggleCombobox(dropdownId, e) {
  if (e) {
    e.stopPropagation();
  }
  const dropdown = document.getElementById(dropdownId);
  if (dropdown) {
    if (dropdown.classList.contains('open')) {
      dropdown.classList.remove('open');
    } else {
      openCombobox(dropdownId);
    }
  }
}

function selectComboboxOption(inputId, dropdownId, val) {
  const input = document.getElementById(inputId);
  if (input) {
    if (val === 'All states' || val === 'All fields' || val === 'All years') {
      input.value = '';
    } else {
      input.value = val;
    }
    input.placeholder = val;
  }
  const dropdown = document.getElementById(dropdownId);
  if (dropdown) {
    dropdown.classList.remove('open');
  }
  renderCurrentView();
}

function filterComboboxOptions(dropdownId, searchVal) {
  openCombobox(dropdownId);
  const dropdown = document.getElementById(dropdownId);
  if (!dropdown) return;

  const options = dropdown.querySelectorAll('.cf-option');
  const term = searchVal.trim().toLowerCase();

  options.forEach(opt => {
    const txt = opt.textContent.toLowerCase();
    if (txt.includes(term)) {
      opt.style.display = 'block';
    } else {
      opt.style.display = 'none';
    }
  });

  renderCurrentView();
}

document.addEventListener('click', (e) => {
  if (!e.target.closest('.cf-combobox-wrapper')) {
    document.querySelectorAll('.cf-combobox-dropdown').forEach(d => d.classList.remove('open'));
  }
});

function filterEvents() {
  const whenVal = document.getElementById('whenInput')?.value.trim().toLowerCase() || '';
  const stateVal = document.getElementById('stateInput')?.value.trim().toLowerCase() || '';
  const fieldVal = document.getElementById('fieldInput')?.value.trim().toLowerCase() || '';
  const statusVal = document.getElementById('statusInput')?.value.trim().toUpperCase() || '';
  const searchInput = document.getElementById('searchInput')?.value.trim().toLowerCase() || '';

  return allEvents.filter(evt => {
    // 1. Year filter
    const evtYear = (evt.year || (evt.start_time ? new Date(evt.start_time).getFullYear().toString() : '')).toLowerCase();
    const matchesYear = !whenVal || (whenVal === 'all years') || evtYear.includes(whenVal);

    // 2. State filter
    const evtState = (evt.state || '').toLowerCase();
    const evtLocation = (evt.location || '').toLowerCase();
    const matchesState = !stateVal || (stateVal === 'all states') || 
      evtState.includes(stateVal) || 
      evtLocation.includes(stateVal);

    // 3. Field filter
    const evtField = (evt.track || evt.field || '').toLowerCase();
    const evtFields = (evt.fields || []).map(f => f.toLowerCase());
    const matchesField = !fieldVal || (fieldVal === 'all fields') || 
      evtField.includes(fieldVal) ||
      evtFields.some(f => f.includes(fieldVal));

    // 4. Status filter
    let matchesStatus = true;
    if (statusVal === 'ALL STATUSES' || statusVal === 'ALL') {
      matchesStatus = true; // Shows ALL statuses including COMPLETED and CANCELLED
    } else if (!statusVal || statusVal.includes('ACTIVE / DRAFT') || statusVal.includes('ACTIVE/DRAFT')) {
      // Default view: show ACTIVE, DRAFT, FULLY_BOOKED
      matchesStatus = ['ACTIVE', 'DRAFT', 'FULLY_BOOKED'].includes(evt.status.toUpperCase());
    } else {
      matchesStatus = (evt.status.toUpperCase() === statusVal);
    }

    // 5. Keyword search filter
    const matchesSearch = !searchInput || (
      evt.title.toLowerCase().includes(searchInput) ||
      evt.description.toLowerCase().includes(searchInput) ||
      evt.location.toLowerCase().includes(searchInput) ||
      (evt.hall && evt.hall.toLowerCase().includes(searchInput)) ||
      (evt.track && evt.track.toLowerCase().includes(searchInput))
    );

    return matchesYear && matchesState && matchesField && matchesStatus && matchesSearch;
  });
}

function resetAdminFilters() {
  const whenIn = document.getElementById('whenInput');
  const stateIn = document.getElementById('stateInput');
  const fieldIn = document.getElementById('fieldInput');
  const statusIn = document.getElementById('statusInput');
  const searchIn = document.getElementById('searchInput');

  if (whenIn) { whenIn.value = ''; whenIn.placeholder = 'All years'; }
  if (stateIn) { stateIn.value = ''; stateIn.placeholder = 'All states'; }
  if (fieldIn) { fieldIn.value = ''; fieldIn.placeholder = 'All fields'; }
  if (statusIn) { statusIn.value = ''; statusIn.placeholder = 'Active / Draft / Full'; }
  if (searchIn) searchIn.value = '';

  renderCurrentView();
}

function exportFilteredCSV() {
  const events = filterEvents();
  if (!events || events.length === 0) {
    showToast('No matching events to export.', 'info');
    return;
  }

  const headers = [
    "Event ID", "Title", "Field / Track", "State", "Location", "Hall",
    "Start Time", "End Time", "Status", "Registered Candidates",
    "Candidate Capacity", "Booked Booths", "Booth Capacity"
  ];

  const escapeCsv = (str) => {
    if (str === null || str === undefined) return '""';
    const val = String(str).replace(/"/g, '""');
    return `"${val}"`;
  };

  const rows = events.map(evt => [
    escapeCsv(evt.id),
    escapeCsv(evt.title),
    escapeCsv(evt.track || evt.field || ''),
    escapeCsv(evt.state || ''),
    escapeCsv(evt.location || ''),
    escapeCsv(evt.hall || ''),
    escapeCsv(evt.start_time || ''),
    escapeCsv(evt.end_time || ''),
    escapeCsv(evt.status || ''),
    escapeCsv(evt.registered_tickets || 0),
    escapeCsv(evt.capacity_tickets || 0),
    escapeCsv(evt.booked_booths || 0),
    escapeCsv(evt.capacity_booths || 0)
  ]);

  const csvContent = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute('download', `talentbank_filtered_events_${new Date().toISOString().slice(0, 10)}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);

  showToast(`Exported ${events.length} filtered event${events.length === 1 ? '' : 's'} to CSV.`, 'success');
}

function renderCurrentView() {
  const filtered = filterEvents();
  const gridEl = document.getElementById('eventsGrid');
  const calEl = document.getElementById('calendarView');
  const timeEl = document.getElementById('timelineView');
  const countEl = document.getElementById('adminFilteredCount');

  if (countEl) {
    countEl.innerText = `Showing ${filtered.length} event${filtered.length === 1 ? '' : 's'}`;
  }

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

          <div class="card-footer" style="display: flex; flex-direction: column; gap: 8px;">
            <button class="btn-gold-action" onclick="openAdminDrawer('${evt.id}')" style="width: 100%; justify-content: center;">
              <i class="fa-solid fa-pen-to-square"></i> EDIT EVENT
            </button>
            <div style="display: flex; gap: 8px;">
              <button onclick="openAddEmployerModal('${evt.id}')" style="flex: 1.2; padding: 9px 10px; background: #ecfdf5; color: #059669; border: 1.5px solid #a7f3d0; border-radius: 8px; font-size: 11.5px; font-weight: 800; cursor: pointer; display: inline-flex; align-items: center; justify-content: center; gap: 5px; transition: all 0.2s ease;">
                <i class="fa-solid fa-store"></i> + Employer Booth
              </button>
              <button class="btn-navy-outline" onclick="deleteEvent('${evt.id}')" title="Delete Event" style="flex: 0.8; justify-content: center;">
                <i class="fa-solid fa-trash-can" style="color: #dc2626;"></i> DELETE
              </button>
            </div>
          </div>
        </div>
      </div>
    `;
  }).join('');
}

// Render Admin Dynamic Month Grid Calendar View
function renderCalendarView(events) {
  const grid = document.getElementById('calendarGrid');
  if (!grid) return;

  const year = calendarCurrentDate.getFullYear();
  const month = calendarCurrentDate.getMonth();

  const monthTitle = document.getElementById('calendarMonthTitle');
  if (monthTitle) {
    const d = new Date(year, month, 1);
    monthTitle.innerText = d.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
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
    const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    const holiday = typeof MALAYSIA_HOLIDAYS !== 'undefined' ? MALAYSIA_HOLIDAYS[dateStr] : null;
    
    const dayEvts = events.filter(e => {
      const ed = new Date(e.start_time);
      return ed.getFullYear() === year && ed.getMonth() === month && ed.getDate() === day;
    });

    const hasEvts = dayEvts.length > 0;
    html += `
      <div class="calendar-day-cell ${isToday ? 'today' : ''} ${hasEvts ? 'has-events' : ''} ${holiday ? 'has-holiday' : ''}">
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px;">
          <span class="calendar-day-num">${day} ${isToday ? '• TODAY' : ''}</span>
          ${holiday ? `
            <span class="holiday-pill" onclick="openHolidayModal('${dateStr}')" title="${holiday.name} (${holiday.category}) - Click for details" style="cursor: pointer;">
              <i class="fa-solid fa-circle-info" style="color: #c0392b; font-size: 10px;"></i>
              <span style="font-size: 10px; font-weight: 700; color: #b03a2e;">${holiday.icon} ${holiday.shortName || holiday.name}</span>
            </span>
          ` : ''}
        </div>
        ${dayEvts.map(e => `
          <div class="calendar-event-tag tag-${e.status}" onclick="openEventDetailModal('${e.id}')" title="Click to view details for ${e.title}">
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

function toggleTimelineMonth(headerEl) {
  const block = headerEl.closest('.timeline-month-block');
  if (!block) return;
  
  block.classList.toggle('collapsed');
  const icon = headerEl.querySelector('.toggle-icon');
  if (icon) {
    if (block.classList.contains('collapsed')) {
      icon.className = 'fa-solid fa-chevron-down toggle-icon';
    } else {
      icon.className = 'fa-solid fa-chevron-up toggle-icon';
    }
  }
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
  let monthIndex = 0;

  for (const [monthName, evtList] of Object.entries(groups)) {
    const isCollapsed = monthIndex >= 3;
    monthIndex++;

    html += `
      <div class="timeline-month-block ${isCollapsed ? 'collapsed' : ''}">
        <div class="timeline-month-header" onclick="toggleTimelineMonth(this)" style="cursor: pointer; user-select: none;">
          <h3 class="timeline-month-title">${monthName}</h3>
          <span class="timeline-month-count">${evtList.length} ${evtList.length === 1 ? 'EVENT' : 'EVENTS'} <i class="fa-solid ${isCollapsed ? 'fa-chevron-down' : 'fa-chevron-up'} toggle-icon" style="font-size: 11px; margin-left: 4px;"></i></span>
        </div>
        <div class="timeline-events-list">
          ${evtList.map(evt => {
            const d = new Date(evt.start_time);
            const dayNum = d.getDate();
            const monthShort = d.toLocaleDateString('en-US', { month: 'short' });
            
            const diffTime = d - now;
            const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
            let countdown = '';
            if (diffDays > 0 && diffDays <= 7) {
              countdown = `<span class="countdown-badge-urgent"><span class="red-glowing-dot"></span>Happening in ${diffDays} ${diffDays === 1 ? 'day' : 'days'}</span>`;
            } else if (diffDays > 7) {
              countdown = `<span class="countdown-badge-gold">Happening in ${diffDays} ${diffDays === 1 ? 'day' : 'days'}</span>`;
            } else if (diffDays === 0) {
              countdown = `<span class="countdown-badge-urgent" style="color: #10b981;"><span class="red-glowing-dot" style="background: #10b981; box-shadow: 0 0 0 0 rgba(16, 185, 129, 0.7);"></span>Happening Today!</span>`;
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
                <div class="timeline-actions" style="display: flex; flex-direction: column; gap: 8px; min-width: 140px;">
                  <button class="btn-gold-action" onclick="openAdminDrawer('${evt.id}')" style="justify-content: center;">
                    <i class="fa-solid fa-pen-to-square"></i> EDIT EVENT
                  </button>
                  <button class="btn-navy-outline" onclick="deleteEvent('${evt.id}')" title="Delete Event" style="justify-content: center;">
                    <i class="fa-solid fa-trash-can" style="color: #dc2626;"></i> DELETE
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

  populateComboboxes();

  if (eventId) {
    const evt = allEvents.find(e => e.id === eventId);
    if (evt) {
      titleEl.innerHTML = '<i class="fa-solid fa-pen-to-square"></i> Edit Career Fair';
      document.getElementById('formEventId').value = evt.id;
      document.getElementById('formTitle').value = evt.title;
      document.getElementById('formTrack').value = evt.track || evt.field || 'Tech & AI';
      document.getElementById('formCategory').value = evt.category || 'Career Fair';
      if (document.getElementById('formYear')) document.getElementById('formYear').value = evt.year || '2026';
      if (document.getElementById('formState')) document.getElementById('formState').value = evt.state || 'Kuala Lumpur';
      if (document.getElementById('formBannerUrl')) document.getElementById('formBannerUrl').value = evt.banner_url || '';
      
      currentSelectedFields = evt.fields ? [...evt.fields] : [];
      renderFieldChips();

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
    if (document.getElementById('formBannerUrl')) document.getElementById('formBannerUrl').value = '';
    
    currentSelectedFields = [];
    renderFieldChips();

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
  auditClashLive();
}

function closeAdminDrawer() {
  document.getElementById('adminPanel').classList.remove('active');
  document.getElementById('adminBackdrop').classList.remove('active');
}

window.currentClashData = null;
window.pendingSaveData = null;

async function auditClashLive() {
  const location = document.getElementById('formLocation').value;
  const hall = document.getElementById('formHall').value;
  const startVal = document.getElementById('formStartTime').value;
  const endVal = document.getElementById('formEndTime').value;
  const eventId = document.getElementById('formEventId').value;
  const clashBox = document.getElementById('adminClashBox');

  if (!location || !hall || !startVal || !endVal) return;

  const startTimeStr = startVal.length === 16 ? startVal + ':00' : startVal;
  const endTimeStr = endVal.length === 16 ? endVal + ':00' : endVal;

  try {
    const res = await fetch('/api/events/check-clash', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        event_id: eventId || null,
        location: location,
        hall: hall,
        start_time: startTimeStr,
        end_time: endTimeStr
      })
    });
    const data = await res.json();
    window.currentClashData = data;

    if (data.has_clash || data.has_same_date_warning) {
      clashBox.style.display = 'block';
      if (data.is_hard_clash) {
        clashBox.style.background = '#fff5f5';
        clashBox.style.borderColor = '#fecaca';
        clashBox.style.color = '#991b1b';
      } else {
        clashBox.style.background = '#fffbeb';
        clashBox.style.borderColor = '#fde68a';
        clashBox.style.color = '#92400e';
      }
      document.getElementById('adminClashMessage').innerText = data.message;
    } else {
      clashBox.style.display = 'none';
    }
  } catch (err) {
    console.error('Clash audit error', err);
  }
}

function openSaveConflictModal(msg) {
  const msgEl = document.getElementById('saveConflictMessage');
  if (msgEl) msgEl.innerText = msg;
  const backdrop = document.getElementById('saveConflictBackdrop');
  if (!backdrop) return;
  backdrop.classList.add('active');
  backdrop.style.display = 'flex';
  setTimeout(() => {
    backdrop.style.opacity = '1';
    const modal = backdrop.querySelector('.modal-content');
    if (modal) modal.style.transform = 'scale(1)';
  }, 10);
}

function closeSaveConflictModal() {
  const backdrop = document.getElementById('saveConflictBackdrop');
  if (!backdrop) return;
  backdrop.style.opacity = '0';
  const modal = backdrop.querySelector('.modal-content');
  if (modal) modal.style.transform = 'scale(0.95)';
  setTimeout(() => {
    backdrop.classList.remove('active');
    backdrop.style.display = 'none';
  }, 250);
}

async function openDetectedClashesModal() {
  const backdrop = document.getElementById('detectedClashesBackdrop');
  if (!backdrop) return;

  const container = document.getElementById('detectedClashesList');
  container.innerHTML = '<div style="text-align: center; color: #888; padding: 30px 0;"><i class="fa-solid fa-spinner fa-spin" style="font-size: 24px;"></i><br><br>Loading clashes & schedule risks...</div>';

  backdrop.classList.add('active');
  backdrop.style.display = 'flex';
  setTimeout(() => {
    backdrop.style.opacity = '1';
    const modal = backdrop.querySelector('.modal-content');
    if (modal) modal.style.transform = 'scale(1)';
  }, 10);

  const periodSelect = document.getElementById('kpiPeriodSelect');
  const period = periodSelect ? periodSelect.value : 'year';

  try {
    const res = await fetch(`/api/clashes?period=${period}`);
    const data = await res.json();
    renderDetectedClashesList(data);
  } catch (err) {
    container.innerHTML = `<div style="color: #dc2626; text-align: center; padding: 20px;">Failed to load clashes: ${err.message}</div>`;
  }
}

function closeDetectedClashesModal() {
  const backdrop = document.getElementById('detectedClashesBackdrop');
  if (!backdrop) return;
  backdrop.style.opacity = '0';
  const modal = backdrop.querySelector('.modal-content');
  if (modal) modal.style.transform = 'scale(0.95)';
  setTimeout(() => {
    backdrop.classList.remove('active');
    backdrop.style.display = 'none';
  }, 250);
}

function renderDetectedClashesList(data) {
  const container = document.getElementById('detectedClashesList');
  if (!data || !data.clashes || data.clashes.length === 0) {
    container.innerHTML = `
      <div style="text-align: center; padding: 40px 20px; background: #f0fdf4; border: 1px solid #bbf7d0; border-radius: 12px;">
        <i class="fa-solid fa-circle-check" style="font-size: 38px; color: #16a34a; margin-bottom: 10px; display: block;"></i>
        <strong style="font-size: 16px; color: #15803d;">No Schedule Clashes or Date Risks Detected!</strong>
        <p style="font-size: 13px; color: #4b5563; margin-top: 4px; margin-bottom: 0;">All scheduled events have clear venue allocations and single-event dates.</p>
      </div>
    `;
    return;
  }

  let html = '';
  data.clashes.forEach((item) => {
    const isHard = item.type === 'HARD_VENUE_CLASH';
    const bg = isHard ? '#fff5f5' : '#fffbeb';
    const border = isHard ? '#fecaca' : '#fde68a';
    const badgeBg = isHard ? '#dc2626' : '#b8860b';
    const badgeText = isHard ? '🚨 HARD VENUE CLASH' : '⚠️ SAME-DATE OVERLAP';

    html += `
      <div style="background: ${bg}; border: 1px solid ${border}; border-radius: 12px; padding: 16px; transition: all 0.2s ease;">
        <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 10px;">
          <span style="background: ${badgeBg}; color: #ffffff; font-size: 11px; font-weight: 800; padding: 4px 10px; border-radius: 6px; letter-spacing: 0.05em;">
            ${badgeText}
          </span>
          <span style="font-size: 13px; font-weight: 800; color: #0a1f44;">
            <i class="fa-regular fa-calendar-days" style="margin-right: 5px; color: #b8860b;"></i> ${item.date}
          </span>
        </div>

        <p style="font-size: 13px; font-weight: 600; color: #1e293b; margin: 0 0 12px 0;">
          ${item.description}
        </p>

        <div style="display: flex; flex-direction: column; gap: 8px;">
    `;

    item.events.forEach(ev => {
      const statusColor = ev.status === 'ACTIVE' ? '#16a34a' : ev.status === 'DRAFT' ? '#d97706' : '#2563eb';
      html += `
          <div style="background: #ffffff; border: 1px solid rgba(0,0,0,0.08); border-radius: 8px; padding: 10px 14px; display: flex; justify-content: space-between; align-items: center; gap: 10px;">
            <div>
              <strong style="font-size: 13.5px; color: #0a1f44; display: block;">${ev.title}</strong>
              <span style="font-size: 12px; color: #64748b;">
                <i class="fa-solid fa-location-dot" style="margin-right: 4px; color: #dc2626;"></i> ${ev.location} (${ev.hall})
              </span>
            </div>
            <div style="text-align: right; min-width: 140px;">
              <span style="font-size: 11.5px; font-weight: 700; color: #475569; display: block;">
                <i class="fa-regular fa-clock" style="margin-right: 3px;"></i> ${ev.time}
              </span>
              <span style="font-size: 10px; font-weight: 800; color: ${statusColor}; text-transform: uppercase;">
                ${ev.status}
              </span>
            </div>
          </div>
      `;
    });

    html += `
        </div>
      </div>
    `;
  });

  container.innerHTML = html;
}

async function executeActualSaveEvent() {
  closeSaveConflictModal();
  if (!window.pendingSaveData) return;

  const { url, method, payload } = window.pendingSaveData;
  window.pendingSaveData = null;

  try {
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

async function handleAdminFormSubmit(e) {
  e.preventDefault();
  const eventId = document.getElementById('formEventId').value;

  const startVal = document.getElementById('formStartTime').value;
  const endVal = document.getElementById('formEndTime').value;
  const startTimeStr = startVal.length === 16 ? startVal + ':00' : startVal;
  const endTimeStr = endVal.length === 16 ? endVal + ':00' : endVal;
  
  const payload = {
    title: document.getElementById('formTitle').value,
    track: document.getElementById('formTrack').value,
    fields: currentSelectedFields.length > 0 ? currentSelectedFields : [document.getElementById('formTrack').value],
    category: document.getElementById('formCategory').value,
    year: document.getElementById('formYear') ? document.getElementById('formYear').value : '2026',
    state: document.getElementById('formState') ? document.getElementById('formState').value : 'Kuala Lumpur',
    banner_url: document.getElementById('formBannerUrl') ? document.getElementById('formBannerUrl').value : null,
    location: document.getElementById('formLocation').value,
    hall: document.getElementById('formHall').value,
    start_time: startTimeStr,
    end_time: endTimeStr,
    capacity_booths: parseInt(document.getElementById('formCapBooths').value),
    capacity_tickets: parseInt(document.getElementById('formCapTickets').value),
    status: document.getElementById('formStatus').value,
    description: document.getElementById('formDesc').value
  };

  let url = '/api/events';
  let method = 'POST';
  if (eventId) {
    url = `/api/events/${eventId}`;
    method = 'PUT';
  }

  window.pendingSaveData = { url, method, payload };

  // If status is switching to or from CANCELLED, intercept with status change safeguard modal!
  if (eventId) {
    const existing = allEvents.find(e => e.id === eventId);
    if (existing) {
      if (existing.status !== 'CANCELLED' && payload.status === 'CANCELLED') {
        openStatusChangeConfirmModal(existing, 'CANCELLED');
        return;
      } else if (existing.status === 'CANCELLED' && payload.status === 'ACTIVE') {
        openStatusChangeConfirmModal(existing, 'ACTIVE');
        return;
      }
    }
  }

  // If a clash or same-date warning is active, pop confirmation dialog first!
  if (window.currentClashData && (window.currentClashData.has_clash || window.currentClashData.has_same_date_warning)) {
    openSaveConflictModal(window.currentClashData.message);
    return;
  }

  // Otherwise, save immediately!
  await executeActualSaveEvent();
}

function openStatusChangeConfirmModal(evt, targetStatus) {
  const iconBg = document.getElementById('statusChangeModalIconBg');
  const icon = document.getElementById('statusChangeModalIcon');
  const title = document.getElementById('statusChangeModalTitle');
  const message = document.getElementById('statusChangeModalMessage');
  const banner = document.getElementById('statusChangeModalBanner');
  const submitBtn = document.getElementById('statusChangeConfirmSubmitBtn');

  if (targetStatus === 'CANCELLED') {
    if (iconBg) iconBg.style.background = '#fff1f2';
    if (icon) { icon.className = 'fa-solid fa-triangle-exclamation'; icon.style.color = '#e11d48'; }
    if (title) { title.innerText = '🚨 CRITICAL WARNING: Cancel Event & Notify Attendees?'; title.style.color = '#9f1239'; }
    if (banner) { banner.style.background = '#fff1f2'; banner.style.borderColor = '#fecdd3'; }
    if (message) {
      message.innerHTML = `This event currently has <strong>${evt.registered_tickets || 0} registered candidate tickets</strong> and <strong>${evt.booked_booths || 0} employer booths</strong>.<br><br>Changing status to <strong>CANCELLED</strong> will immediately dispatch cancellation email notices to all attendees.`;
      message.style.color = '#9f1239';
    }
    if (submitBtn) {
      submitBtn.style.background = '#dc2626';
      submitBtn.innerHTML = '<i class="fa-solid fa-paper-plane"></i> Confirm Cancellation & Notify All';
    }
  } else if (targetStatus === 'ACTIVE') {
    if (iconBg) iconBg.style.background = '#ecfdf5';
    if (icon) { icon.className = 'fa-solid fa-circle-check'; icon.style.color = '#059669'; }
    if (title) { title.innerText = '🟢 Reactivate Event & Notify Attendees?'; title.style.color = '#065f46'; }
    if (banner) { banner.style.background = '#ecfdf5'; banner.style.borderColor = '#a7f3d0'; }
    if (message) {
      message.innerHTML = `Reactivating <strong>"${evt.title}"</strong> will send an update email letter to all <strong>${evt.registered_tickets || 0} attendees</strong> announcing that the fair is <strong>BACK ON</strong>!`;
      message.style.color = '#065f46';
    }
    if (submitBtn) {
      submitBtn.style.background = '#059669';
      submitBtn.innerHTML = '<i class="fa-solid fa-paper-plane"></i> Confirm Reactivation & Notify All';
    }
  }

  const backdrop = document.getElementById('statusChangeConfirmBackdrop');
  if (backdrop) {
    backdrop.style.display = 'flex';
    setTimeout(() => {
      backdrop.style.opacity = '1';
      const modal = backdrop.querySelector('.modal-content');
      if (modal) modal.style.transform = 'scale(1)';
    }, 10);
  }
}

function closeStatusChangeConfirmModal() {
  const backdrop = document.getElementById('statusChangeConfirmBackdrop');
  if (backdrop) {
    backdrop.style.opacity = '0';
    const modal = backdrop.querySelector('.modal-content');
    if (modal) modal.style.transform = 'scale(0.95)';
    setTimeout(() => {
      backdrop.style.display = 'none';
    }, 250);
  }
}

async function executePendingStatusChange() {
  closeStatusChangeConfirmModal();
  if (window.currentClashData && (window.currentClashData.has_clash || window.currentClashData.has_same_date_warning)) {
    openSaveConflictModal(window.currentClashData.message);
    return;
  }
  await executeActualSaveEvent();
}

let pendingDeleteTimer = null;
let pendingDeleteEvent = null;

function deleteEvent(eventId) {
  const evt = allEvents.find(e => e.id === eventId);
  if (!evt) return;

  document.getElementById('deleteConfirmTitle').innerText = `"${evt.title}"`;
  document.getElementById('deleteConfirmWarningText').innerText = 
    `This event currently has ${evt.booked_booths} employer booths and ${evt.registered_tickets} registered candidate tickets allocated.`;
  
  window.targetDeleteId = eventId;

  const backdrop = document.getElementById('deleteConfirmBackdrop');
  backdrop.classList.add('active');
  backdrop.style.display = 'flex';
  setTimeout(() => {
    backdrop.style.opacity = '1';
    const modal = backdrop.querySelector('.modal-content');
    if (modal) modal.style.transform = 'scale(1)';
  }, 10);
}

function closeDeleteConfirmModal() {
  const backdrop = document.getElementById('deleteConfirmBackdrop');
  if (!backdrop) return;
  backdrop.style.opacity = '0';
  const modal = backdrop.querySelector('.modal-content');
  if (modal) modal.style.transform = 'scale(0.95)';
  setTimeout(() => {
    backdrop.classList.remove('active');
    backdrop.style.display = 'none';
    window.targetDeleteId = null;
  }, 250);
}

async function confirmDeleteEventExecution() {
  const eventId = window.targetDeleteId;
  closeDeleteConfirmModal();
  if (!eventId) return;

  if (pendingDeleteTimer && pendingDeleteEvent) {
    await commitPendingDelete(pendingDeleteEvent.id);
  }

  const evtIndex = allEvents.findIndex(e => e.id === eventId);
  if (evtIndex === -1) return;

  const deletedEvt = allEvents[evtIndex];
  pendingDeleteEvent = deletedEvt;

  allEvents.splice(evtIndex, 1);
  renderCurrentView();

  showUndoToast(`🗑️ "${deletedEvt.title}" moved to Trash.`, 8000);

  pendingDeleteTimer = setTimeout(async () => {
    if (pendingDeleteEvent && pendingDeleteEvent.id === eventId) {
      await commitPendingDelete(eventId);
    }
  }, 8000);
}

async function commitPendingDelete(eventId) {
  try {
    await fetch(`/api/events/${eventId}`, { method: 'DELETE' });
  } catch (err) {
    console.error('Delete event error:', err);
  } finally {
    if (pendingDeleteEvent && pendingDeleteEvent.id === eventId) {
      pendingDeleteEvent = null;
      pendingDeleteTimer = null;
    }
  }
}

function undoDeleteEvent() {
  if (!pendingDeleteEvent) return;

  if (pendingDeleteTimer) {
    clearTimeout(pendingDeleteTimer);
    pendingDeleteTimer = null;
  }

  const restoredTitle = pendingDeleteEvent.title;
  allEvents.unshift(pendingDeleteEvent);
  pendingDeleteEvent = null;

  renderCurrentView();
  showToast(`✅ Restored "${restoredTitle}" successfully!`, 'success');
}

function showUndoToast(msg, durationMs = 8000) {
  const toastContainer = document.getElementById('toastContainer');
  if (!toastContainer) return;

  toastContainer.innerHTML = `
    <div class="toast toast-undo" style="display: flex; align-items: center; justify-content: space-between; gap: 16px; background: #0a1f44; color: #ffffff; padding: 12px 18px; border-radius: 10px; box-shadow: 0 10px 25px rgba(0,0,0,0.3); border: 1px solid rgba(201, 166, 107, 0.4); animation: slideUp 0.3s ease;">
      <div style="font-size: 13px; font-weight: 600; display: flex; align-items: center; gap: 8px;">
        <span>${msg}</span>
      </div>
      <button onclick="undoDeleteEvent()" style="padding: 6px 14px; background: #b8860b; color: #ffffff; border: none; border-radius: 6px; font-weight: 800; font-size: 12px; cursor: pointer; display: inline-flex; align-items: center; gap: 6px; transition: all 0.2s ease;">
        <i class="fa-solid fa-rotate-left"></i> UNDO
      </button>
    </div>
  `;

  setTimeout(() => {
    const toast = toastContainer.querySelector('.toast-undo');
    if (toast && pendingDeleteEvent) {
      toast.style.opacity = '0';
      setTimeout(() => toast.remove(), 300);
    }
  }, durationMs);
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

// Official Malaysia Public Holidays Dictionary (2026 & 2027)
const MALAYSIA_HOLIDAYS = {
  // 2026
  "2026-01-01": { name: "New Year's Day", shortName: "New Year", category: "National Public Holiday", icon: "🎉" },
  "2026-01-14": { name: "YDB N. Sembilan's Birthday", shortName: "State Holiday", category: "State Holiday", icon: "👑" },
  "2026-01-25": { name: "Thaipusam", shortName: "Thaipusam", category: "Public Holiday (Selangor, KL, Penang, Perak)", icon: "🛕" },
  "2026-02-01": { name: "Federal Territory Day", shortName: "FT Day", category: "Public Holiday (KL, Putrajaya, Labuan)", icon: "🏛️" },
  "2026-02-17": { name: "Chinese New Year (Day 1)", shortName: "CNY Day 1", category: "National Public Holiday", icon: "🧧" },
  "2026-02-18": { name: "Chinese New Year (Day 2)", shortName: "CNY Day 2", category: "National Public Holiday", icon: "🧧" },
  "2026-03-20": { name: "Hari Raya Aidilfitri (Day 1)", shortName: "Raya Day 1", category: "National Public Holiday", icon: "🌙" },
  "2026-03-21": { name: "Hari Raya Aidilfitri (Day 2)", shortName: "Raya Day 2", category: "National Public Holiday", icon: "🌙" },
  "2026-05-01": { name: "Labour Day", shortName: "Labour Day", category: "National Public Holiday", icon: "🛠️" },
  "2026-05-27": { name: "Hari Raya Haji (Aidiladha)", shortName: "Raya Haji", category: "National Public Holiday", icon: "🕋" },
  "2026-05-31": { name: "Wesak Day", shortName: "Wesak Day", category: "National Public Holiday", icon: "🪷" },
  "2026-06-01": { name: "Agong's Birthday", shortName: "Agong's Bday", category: "National Public Holiday", icon: "👑" },
  "2026-06-16": { name: "Awal Muharram", shortName: "Awal Muharram", category: "National Public Holiday", icon: "🕌" },
  "2026-08-25": { name: "Maulidur Rasul", shortName: "Maulidur Rasul", category: "National Public Holiday", icon: "🕌" },
  "2026-08-31": { name: "Malaysia National Day (Hari Merdeka)", shortName: "Merdeka Day", category: "National Public Holiday", icon: "🇲🇾" },
  "2026-09-16": { name: "Malaysia Day (Hari Malaysia)", shortName: "Malaysia Day", category: "National Public Holiday", icon: "🇲🇾" },
  "2026-11-08": { name: "Deepavali", shortName: "Deepavali", category: "National Public Holiday", icon: "🪔" },
  "2026-12-25": { name: "Christmas Day", shortName: "Christmas", category: "National Public Holiday", icon: "🎄" },

  // 2027
  "2027-01-01": { name: "New Year's Day", shortName: "New Year", category: "National Public Holiday", icon: "🎉" },
  "2027-02-06": { name: "Chinese New Year (Day 1)", shortName: "CNY Day 1", category: "National Public Holiday", icon: "🧧" },
  "2027-02-07": { name: "Chinese New Year (Day 2)", shortName: "CNY Day 2", category: "National Public Holiday", icon: "🧧" },
  "2027-03-09": { name: "Hari Raya Aidilfitri (Day 1)", shortName: "Raya Day 1", category: "National Public Holiday", icon: "🌙" },
  "2027-03-10": { name: "Hari Raya Aidilfitri (Day 2)", shortName: "Raya Day 2", category: "National Public Holiday", icon: "🌙" },
  "2027-05-01": { name: "Labour Day", shortName: "Labour Day", category: "National Public Holiday", icon: "🛠️" },
  "2027-05-16": { name: "Hari Raya Haji", shortName: "Raya Haji", category: "National Public Holiday", icon: "🕋" },
  "2027-05-20": { name: "Wesak Day", shortName: "Wesak Day", category: "National Public Holiday", icon: "🪷" },
  "2027-06-07": { name: "Agong's Birthday", shortName: "Agong's Bday", category: "National Public Holiday", icon: "👑" },
  "2027-08-31": { name: "Malaysia National Day (Hari Merdeka)", shortName: "Merdeka Day", category: "National Public Holiday", icon: "🇲🇾" },
  "2027-09-16": { name: "Malaysia Day (Hari Malaysia)", shortName: "Malaysia Day", category: "National Public Holiday", icon: "🇲🇾" },
  "2027-10-28": { name: "Deepavali", shortName: "Deepavali", category: "National Public Holiday", icon: "🪔" },
  "2027-12-25": { name: "Christmas Day", shortName: "Christmas", category: "National Public Holiday", icon: "🎄" }
};

function openEventDetailModal(eventId) {
  const evt = allEvents.find(e => e.id === eventId);
  if (!evt) return;

  const backdrop = document.getElementById('eventDetailBackdrop');
  const contentEl = document.getElementById('eventDetailCardContent');
  if (!backdrop || !contentEl) return;

  const startDate = new Date(evt.start_time);
  const dateStr = startDate.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
  const timeStr = startDate.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });

  const bannerImg = evt.banner_url || 'https://images.unsplash.com/photo-1540575467063-178a50c2df87?w=1200&q=80';
  const candPct = evt.capacity_tickets > 0 ? Math.min(100, Math.round((evt.registered_tickets / evt.capacity_tickets) * 100)) : 0;
  const boothPct = evt.capacity_booths > 0 ? Math.min(100, Math.round((evt.booked_booths / evt.capacity_booths) * 100)) : 0;

  contentEl.innerHTML = `
    <div style="width: 100%; height: 210px; overflow: hidden; position: relative;">
      <img src="${bannerImg}" alt="${evt.title}" style="width: 100%; height: 100%; object-fit: cover;">
      <div style="position: absolute; inset: 0; background: linear-gradient(to top, rgba(10,31,68,0.85) 0%, transparent 60%);"></div>
      
      <span class="status-badge status-${evt.status}" style="position: absolute; bottom: 14px; left: 16px; font-size: 11px; padding: 5px 12px; border-radius: 20px; font-weight: 800; letter-spacing: 0.05em; backdrop-filter: blur(4px); box-shadow: 0 4px 12px rgba(0,0,0,0.25);">
        ${evt.status}
      </span>

      ${evt.state ? `
        <span style="position: absolute; bottom: 14px; right: 16px; font-size: 11px; padding: 5px 12px; border-radius: 20px; font-weight: 800; background: rgba(255, 255, 255, 0.9); color: #0a1f44; backdrop-filter: blur(4px); box-shadow: 0 4px 12px rgba(0,0,0,0.15);">
          📍 ${evt.state}
        </span>
      ` : ''}
    </div>

    <div style="padding: 24px; text-align: left;">
      <div style="font-size: 11.5px; font-weight: 800; letter-spacing: 0.08em; color: #b8860b; text-transform: uppercase; margin-bottom: 6px;">
        ${evt.track || 'Career Fair'} • ${evt.category || 'Event'}
      </div>
      
      <h3 style="font-family: var(--font-serif); font-size: 22px; font-weight: 700; color: #0a1f44; margin-bottom: 10px; line-height: 1.3;">
        ${evt.title}
      </h3>
      
      <p style="font-size: 13.5px; color: #4b5563; line-height: 1.55; margin-bottom: 20px;">
        ${evt.description || 'Join us for this premier networking and career expo event.'}
      </p>

      <!-- Venue & Schedule Card Box -->
      <div style="background: #fdfbf7; border: 1px solid #e2dac7; border-radius: 12px; padding: 14px 16px; margin-bottom: 16px;">
        <div style="display: flex; align-items: flex-start; gap: 10px; margin-bottom: 10px; font-size: 13px; color: #1e293b;">
          <i class="fa-solid fa-location-dot" style="color: #dc2626; font-size: 15px; margin-top: 2px;"></i>
          <div>
            <strong style="color: #0a1f44;">${evt.location}</strong>
            <div style="font-size: 12px; color: #64748b; margin-top: 1px;">${evt.hall || 'Main Hall'}</div>
          </div>
        </div>
        <div style="display: flex; align-items: center; gap: 10px; font-size: 13px; color: #1e293b;">
          <i class="fa-regular fa-clock" style="color: #b8860b; font-size: 15px;"></i>
          <div>
            <strong style="color: #0a1f44;">${dateStr}</strong>
            <span style="font-size: 12px; color: #64748b; margin-left: 6px;">${timeStr}</span>
          </div>
        </div>
      </div>

      <!-- Occupancy Progress Bars Box -->
      <div style="background: #ffffff; border: 1px solid #e2e8f0; border-radius: 12px; padding: 14px 16px; margin-bottom: 24px; box-shadow: 0 2px 8px rgba(0,0,0,0.03);">
        
        <!-- Candidate Tickets Progress -->
        <div style="margin-bottom: 12px;">
          <div style="display: flex; justify-content: space-between; align-items: center; font-size: 12.5px; margin-bottom: 6px;">
            <span style="font-weight: 700; color: #0a1f44; display: flex; align-items: center; gap: 6px;">
              <i class="fa-solid fa-ticket" style="color: #6366f1;"></i> Candidate Tickets
            </span>
            <span style="font-weight: 800; color: #1e293b;">${evt.registered_tickets.toLocaleString()} <span style="font-weight: 500; color: #94a3b8;">/ ${evt.capacity_tickets.toLocaleString()}</span></span>
          </div>
          <div style="width: 100%; height: 7px; background: #e2e8f0; border-radius: 10px; overflow: hidden;">
            <div style="width: ${candPct}%; height: 100%; background: linear-gradient(90deg, #6366f1, #4f46e5); border-radius: 10px; transition: width 0.4s ease;"></div>
          </div>
        </div>

        <!-- Employer Booths Progress -->
        <div>
          <div style="display: flex; justify-content: space-between; align-items: center; font-size: 12.5px; margin-bottom: 6px;">
            <span style="font-weight: 700; color: #0a1f44; display: flex; align-items: center; gap: 6px;">
              <i class="fa-solid fa-store" style="color: #059669;"></i> Employer Booths
            </span>
            <span style="font-weight: 800; color: #1e293b;">${evt.booked_booths} <span style="font-weight: 500; color: #94a3b8;">/ ${evt.capacity_booths}</span></span>
          </div>
          <div style="width: 100%; height: 7px; background: #e2e8f0; border-radius: 10px; overflow: hidden;">
            <div style="width: ${boothPct}%; height: 100%; background: linear-gradient(90deg, #10b981, #059669); border-radius: 10px; transition: width 0.4s ease;"></div>
          </div>
        </div>

      </div>

      <!-- Action Buttons -->
      <div style="display: flex; gap: 12px; align-items: center;">
        <button class="btn-hdr-gold" onclick="closeEventDetailModal(); openAdminDrawer('${evt.id}');" style="flex: 1; height: 42px; background: #0a1f44; color: #ffffff; border: none; border-radius: 10px; font-size: 12px; font-weight: 800; letter-spacing: 0.05em; cursor: pointer; display: inline-flex; align-items: center; justify-content: center; gap: 8px; box-shadow: 0 4px 12px rgba(10, 31, 68, 0.2); transition: all 0.2s ease;">
          <i class="fa-solid fa-pen-to-square"></i> EDIT SCHEDULE
        </button>
        <button class="btn-navy-outline" onclick="closeEventDetailModal(); deleteEvent('${evt.id}');" style="flex: 1; height: 42px; justify-content: center; border-radius: 10px;">
          <i class="fa-solid fa-trash-can" style="color: #dc2626;"></i> DELETE EVENT
        </button>
      </div>
    </div>
  `;

  backdrop.classList.add('active');
  backdrop.style.display = 'flex';
  setTimeout(() => {
    backdrop.style.opacity = '1';
    const modal = backdrop.querySelector('.modal-content');
    if (modal) modal.style.transform = 'scale(1)';
  }, 10);
}

function closeEventDetailModal() {
  const backdrop = document.getElementById('eventDetailBackdrop');
  if (!backdrop) return;
  backdrop.style.opacity = '0';
  const modal = backdrop.querySelector('.modal-content');
  if (modal) modal.style.transform = 'scale(0.95)';
  setTimeout(() => {
    backdrop.classList.remove('active');
    backdrop.style.display = 'none';
  }, 250);
}

function openHolidayModal(dateStr) {
  const holiday = MALAYSIA_HOLIDAYS[dateStr];
  if (!holiday) return;

  const dateObj = new Date(dateStr + 'T00:00:00');
  const fmtDate = dateObj.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });

  const iconEl = document.getElementById('holidayModalIcon');
  const nameEl = document.getElementById('holidayModalName');
  const dateEl = document.getElementById('holidayModalDate');
  const catEl = document.getElementById('holidayModalCategory');

  if (iconEl) iconEl.innerText = holiday.icon || '🇲🇾';
  if (nameEl) nameEl.innerText = holiday.name;
  if (dateEl) dateEl.innerText = fmtDate;
  if (catEl) catEl.innerText = holiday.category;

  const backdrop = document.getElementById('holidayDetailBackdrop');
  if (!backdrop) return;
  backdrop.classList.add('active');
  backdrop.style.display = 'flex';
  setTimeout(() => {
    backdrop.style.opacity = '1';
    const modal = backdrop.querySelector('.modal-content');
    if (modal) modal.style.transform = 'scale(1)';
  }, 10);
}

function closeHolidayModal() {
  const backdrop = document.getElementById('holidayDetailBackdrop');
  if (!backdrop) return;
  backdrop.style.opacity = '0';
  const modal = backdrop.querySelector('.modal-content');
  if (modal) modal.style.transform = 'scale(0.95)';
  setTimeout(() => {
    backdrop.classList.remove('active');
    backdrop.style.display = 'none';
  }, 250);
}

function openAddEmployerModal(eventId) {
  const evt = allEvents.find(e => e.id === eventId);
  if (!evt) return;

  const backdrop = document.getElementById('addEmployerBackdrop');
  if (!backdrop) return;

  document.getElementById('addEmployerEventId').value = eventId;
  const titleEl = document.getElementById('addEmployerEventTitle');
  if (titleEl) titleEl.innerText = `${evt.title} (${evt.booked_booths}/${evt.capacity_booths} Booths Booked)`;

  document.getElementById('addEmployerForm').reset();

  backdrop.classList.add('active');
  backdrop.style.display = 'flex';
  setTimeout(() => {
    backdrop.style.opacity = '1';
    const modal = backdrop.querySelector('.modal-content');
    if (modal) modal.style.transform = 'scale(1)';
  }, 10);
}

function closeAddEmployerModal() {
  const backdrop = document.getElementById('addEmployerBackdrop');
  if (!backdrop) return;
  backdrop.style.opacity = '0';
  const modal = backdrop.querySelector('.modal-content');
  if (modal) modal.style.transform = 'scale(0.95)';
  setTimeout(() => {
    backdrop.classList.remove('active');
    backdrop.style.display = 'none';
  }, 250);
}

async function submitEmployerBoothRegistration(event) {
  event.preventDefault();
  const eventId = document.getElementById('addEmployerEventId').value;
  const companyName = document.getElementById('employerCompanyName').value.trim();
  const picName = document.getElementById('employerPicName').value.trim();
  const email = document.getElementById('employerEmail').value.trim();
  const phone = document.getElementById('employerPhone').value.trim();
  const notes = document.getElementById('employerNotes').value.trim();

  if (!eventId || !companyName || !picName || !email || !phone) {
    showToast('Please fill in all required employer fields.', 'error');
    return;
  }

  const payload = {
    event_id: eventId,
    full_name: `${companyName} (${picName})`,
    email: email,
    registration_type: "EMPLOYER",
    phone_number: phone,
    organization_or_university: companyName,
    source: notes || "Admin Corporate Registration"
  };

  try {
    const res = await fetch(`/api/events/${eventId}/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });

    if (!res.ok) {
      const errData = await res.json();
      throw new Error(errData.detail || 'Failed to register employer booth.');
    }

    const reg = await res.json();
    closeAddEmployerModal();
    showToast(`🏢 Employer Booth registered for ${companyName}! Ticket ID: ${reg.ticket_id}`, 'success');
    await refreshData();
  } catch (err) {
    showToast(`Error registering booth: ${err.message}`, 'error');
  }
}
