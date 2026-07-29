// Global State for Public Candidate & Employer Portal
let allEvents = [];
let activeTrack = 'all';
let searchQuery = '';
let currentView = 'grid'; // Default to Grid View
let calendarCurrentDate = new Date();

// Initialize on DOM Ready
document.addEventListener('DOMContentLoaded', () => {
  initApp();
  setupEventListeners();
  setupGoToTop();
});

async function initApp() {
  populateComboboxes();
  await refreshData();
}

async function refreshData() {
  await loadEvents();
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
    
    // Set initial calendar date to nearest active event's date
    if (allEvents.length > 0) {
      const now = new Date();
      const activeUpcoming = allEvents
        .filter(e => (e.status === 'ACTIVE' || e.status === 'FULLY_BOOKED') && new Date(e.start_time) >= now)
        .sort((a, b) => new Date(a.start_time) - new Date(b.start_time));

      const targetEvt = activeUpcoming[0] || allEvents
        .filter(e => e.status === 'ACTIVE' || e.status === 'FULLY_BOOKED')
        .sort((a, b) => new Date(a.start_time) - new Date(b.start_time))[0] || allEvents[0];

      if (targetEvt && targetEvt.start_time) {
        calendarCurrentDate = new Date(targetEvt.start_time);
      }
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
  const now = new Date();
  const activeUpcoming = allEvents
    .filter(e => (e.status === 'ACTIVE' || e.status === 'FULLY_BOOKED') && new Date(e.start_time) >= now)
    .sort((a, b) => new Date(a.start_time) - new Date(b.start_time));

  const targetEvt = activeUpcoming[0] || allEvents
    .filter(e => e.status === 'ACTIVE' || e.status === 'FULLY_BOOKED')
    .sort((a, b) => new Date(a.start_time) - new Date(b.start_time))[0] || allEvents[0];

  if (targetEvt && targetEvt.start_time) {
    calendarCurrentDate = new Date(targetEvt.start_time);
  } else {
    calendarCurrentDate = new Date();
  }
  renderCurrentView();
}

// State & Field Options for Searchable Comboboxes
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

function openCombobox(dropdownId) {
  document.querySelectorAll('.cf-combobox-dropdown').forEach(d => {
    if (d.id !== dropdownId) d.classList.remove('open');
  });

  const dropdown = document.getElementById(dropdownId);
  if (dropdown) {
    dropdown.classList.add('open');
  }
}

function toggleCombobox(dropdownId) {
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
    input.value = (val === 'All states' || val === 'All fields' || val === 'All years') ? '' : val;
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
  const whenVal = (document.getElementById('whenInput')?.value || document.getElementById('whenInput')?.placeholder || '').trim();
  const stateVal = (document.getElementById('stateInput')?.value || document.getElementById('stateInput')?.placeholder || '').trim();
  const fieldVal = (document.getElementById('fieldInput')?.value || document.getElementById('fieldInput')?.placeholder || '').trim();

  const filtered = allEvents.filter(event => {
    // Hide DRAFT, CANCELLED, and COMPLETED events from public candidate visitors
    if (event.status === 'DRAFT' || event.status === 'CANCELLED' || event.status === 'COMPLETED') {
      return false;
    }

    // Filter by WHEN (Year)
    if (whenVal && whenVal !== 'All years' && whenVal !== 'all') {
      const sYear = (event.year || new Date(event.start_time).getFullYear().toString());
      if (!sYear.includes(whenVal)) return false;
    }

    // Filter by STATE
    if (stateVal && stateVal !== 'All states' && stateVal !== 'all') {
      const loc = (event.location || '').toLowerCase();
      const st = (event.state || '').toLowerCase();
      const target = stateVal.toLowerCase();
      if (!loc.includes(target) && !st.includes(target)) return false;
    }

    // Filter by FIELD / Category / Track
    if (fieldVal && fieldVal !== 'All fields' && fieldVal !== 'all') {
      const trk = (event.track || '').toLowerCase();
      const cat = (event.category || '').toLowerCase();
      const fld = (event.field || '').toLowerCase();
      const title = (event.title || '').toLowerCase();
      const target = fieldVal.toLowerCase();
      if (!trk.includes(target) && !cat.includes(target) && !fld.includes(target) && !title.includes(target) && !target.includes(trk)) {
        return false;
      }
    }

    return true;
  });

  const countEl = document.getElementById('eventsShownCount');
  if (countEl) {
    countEl.textContent = `${filtered.length} events shown`;
  }

  return filtered;
}

function handleFilterChange() {
  renderCurrentView();
}

function resetAllFilters() {
  const whenInput = document.getElementById('whenInput');
  const stateInput = document.getElementById('stateInput');
  const fieldInput = document.getElementById('fieldInput');

  if (whenInput) { whenInput.value = ''; whenInput.placeholder = 'All years'; }
  if (stateInput) { stateInput.value = ''; stateInput.placeholder = 'All states'; }
  if (fieldInput) { fieldInput.value = ''; fieldInput.placeholder = 'All fields'; }

  document.querySelectorAll('.cf-combobox-dropdown').forEach(d => d.classList.remove('open'));
  renderCurrentView();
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
    grid.innerHTML = `<div style="grid-column: 1/-1; text-align: center; padding: 48px 20px; color: #6b6358; font-size: 15px; font-weight: 500;">
      No events match these filters. Try widening them.
    </div>`;
    return;
  }

  grid.innerHTML = events.map(evt => {
    const sDate = new Date(evt.start_time);
    const eDate = new Date(evt.end_time);
    const dateStr = sDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
    const timeStr = sDate.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
    
    const ticketPct = Math.min(100, Math.round((evt.registered_tickets / evt.capacity_tickets) * 100));
    const isFullyBooked = evt.status === 'FULLY_BOOKED' || (evt.registered_tickets >= evt.capacity_tickets && evt.booked_booths >= evt.capacity_booths);

    const fmtISO = (d) => d.toISOString().replace(/-|:|\.\d\d\d/g, '');
    const gCalUrl = `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(evt.title)}&dates=${fmtISO(sDate)}/${fmtISO(eDate)}&details=${encodeURIComponent(evt.description)}&location=${encodeURIComponent(evt.location + ', ' + evt.hall)}`;

    return `
      <div class="event-card">
        <div class="card-banner" style="background-image: url('${evt.banner_url || 'https://images.unsplash.com/photo-1540575467063-178a50c2df87?w=1200&q=80'}');"></div>
        
        <div class="card-body">
          <div class="card-track" style="margin-bottom: 8px;">${evt.track} • ${evt.category}</div>
          <h3 class="card-title">${evt.title}</h3>
          <p class="card-desc">${evt.description || ''}</p>
          
          <div class="card-location">
            <i class="fa-solid fa-location-dot" style="color: var(--red-accent);"></i>
            <span>${evt.location} (${evt.hall})</span>
          </div>
          
          <div class="card-location" style="margin-bottom: 16px;">
            <i class="fa-regular fa-clock" style="color: var(--champagne-deep);"></i>
            <span>${dateStr} @ ${timeStr}</span>
          </div>

          <div class="card-footer">
            ${isFullyBooked ? `
              <div style="font-size: 11px; color: #b06000; font-weight: 600; text-align: center; margin-bottom: 6px; background: rgba(254, 247, 224, 0.85); padding: 6px 10px; border-radius: 4px; border: 1px solid #feefc3; line-height: 1.4;">
                <i class="fa-solid fa-circle-info" style="margin-right: 4px;"></i> All passes are currently fully booked. Join the waitlist to be notified if passes become available due to cancellations or additional releases.
              </div>
              <button class="btn-gold-action" onclick="openRegModal('${evt.id}', 'CANDIDATE')" style="background: var(--navy-900); color: var(--paper); border: 1.5px solid var(--navy-900);">
                JOIN WAITLIST →
              </button>
            ` : `
              <button class="btn-gold-action" onclick="openRegModal('${evt.id}', 'CANDIDATE')">
                REGISTER TO ATTEND →
              </button>
              <button class="btn-red-action" onclick="openRegModal('${evt.id}', 'EMPLOYER')">
                JOIN AS EMPLOYER →
              </button>
            `}
            <button class="btn-cal-action" onclick="openCalendarModal('${evt.id}')" title="Add to Google, Apple, Outlook, or Yahoo Calendar">
              <i class="fa-regular fa-calendar-plus" style="color: #b8860b; margin-right: 4px;"></i> Add to Calendar
            </button>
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
          <div class="calendar-event-tag tag-${e.status}" onclick="openEventDetailModal('${e.id}')" title="Click to view event details for ${e.title}">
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

// Render Timeline / Agenda View (100% Replica of Official Site)
function renderTimelineView(events) {
  const container = document.getElementById('timelineView');
  if (!container) return;

  if (events.length === 0) {
    container.innerHTML = `<div style="text-align: center; padding: 48px 20px; color: #6b6358; font-size: 15px; font-weight: 500; width: 100%;">
      No events match these filters. Try widening them.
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
        <div class="timeline-month-header" onclick="toggleTimelineMonth(this)">
          <h3 class="timeline-month-title">${monthName}</h3>
          <span class="timeline-month-count">${evtList.length} ${evtList.length === 1 ? 'EVENT' : 'EVENTS'} <i class="fa-solid ${isCollapsed ? 'fa-chevron-down' : 'fa-chevron-up'} toggle-icon" style="font-size: 11px;"></i></span>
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
              countdown = `<span class="countdown-badge-urgent" style="color: var(--accent-green);">🟢 Happening Today!</span>`;
            }

            const isFullyBooked = evt.status === 'FULLY_BOOKED' || (evt.registered_tickets >= evt.capacity_tickets);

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
                  ${isFullyBooked ? `
                    <div style="font-size: 11px; color: #b06000; font-weight: 600; text-align: center; margin-bottom: 4px; background: rgba(254, 247, 224, 0.85); padding: 6px 10px; border-radius: 4px; border: 1px solid #feefc3; line-height: 1.4;">
                      <i class="fa-solid fa-circle-info" style="margin-right: 4px;"></i> All passes are currently fully booked. Join the waitlist to be notified if passes become available due to cancellations or additional releases.
                    </div>
                    <button class="btn-gold-action" onclick="openRegModal('${evt.id}', 'CANDIDATE')" style="background: var(--navy-900); color: var(--paper); border: 1.5px solid var(--navy-900);">
                      JOIN WAITLIST →
                    </button>
                  ` : `
                    <button class="btn-gold-action" onclick="openRegModal('${evt.id}', 'CANDIDATE')">
                      REGISTER TO ATTEND →
                    </button>
                    <button class="btn-red-action" onclick="openRegModal('${evt.id}', 'EMPLOYER')">
                      JOIN AS EMPLOYER →
                    </button>
                  `}
                  <button onclick="openCalendarModal('${evt.id}')" style="background: rgba(201, 166, 107, 0.12); color: var(--navy-900); border: 1px solid rgba(201, 166, 107, 0.4); cursor: pointer;" title="Add to Google, Apple, Outlook, or Yahoo Calendar">
                    <i class="fa-regular fa-calendar-plus" style="color: #b8860b; margin-right: 4px;"></i> Add to Calendar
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

function openEmployerEmail(eventId) {
  const evt = allEvents.find(e => e.id === eventId) || allEvents[0];
  if (!evt) return;

  const sDate = new Date(evt.start_time);
  const dateStr = sDate.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

  const subject = `Exhibitor enquiry: ${evt.title} (${dateStr})`;
  const body = `Hi Talentbank team,\n\nI would like to join the ${evt.title} on ${dateStr} as an employer.\n\nName:\nCompany:\nContact number:\n\nPlease share the exhibitor packages and next steps. Thank you.`;

  const mailtoUrl = `mailto:ask@talentbank.io?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  window.location.href = mailtoUrl;
}

// Registration Modal Handlers
function openRegModal(eventId, regType) {
  if (regType === 'EMPLOYER') {
    openEmployerEmail(eventId);
    return;
  }

  const evt = allEvents.find(e => e.id === eventId) || allEvents[0];
  if (!evt) return;

  document.getElementById('regEventId').value = evt.id;
  document.getElementById('regType').value = regType;
  document.getElementById('regEventName').innerText = evt.title;
  document.getElementById('regTypeName').innerText = 'Candidate Free Entry Pass';

  document.getElementById('regPanel').classList.add('active');
  document.getElementById('regBackdrop').classList.add('active');
}

function resetRegForm() {
  const form = document.getElementById('regForm');
  if (form) form.reset();
  
  // Reset country code badge to Malaysia (+60)
  const flagEl = document.getElementById('selectedCountryFlag');
  const codeEl = document.getElementById('selectedCountryCode');
  if (flagEl) flagEl.src = "https://assets.swipepages.com/flags/my.svg";
  if (codeEl) codeEl.textContent = "+60";
}

function closeRegModal() {
  document.getElementById('regPanel').classList.remove('active');
  document.getElementById('regBackdrop').classList.remove('active');
  resetRegForm();
}

let currentRegisteredEventId = null;

async function handleRegistrationSubmit(e) {
  e.preventDefault();
  const eventId = document.getElementById('regEventId').value;
  const regType = document.getElementById('regType').value;

  const fullName = document.getElementById('regName').value;
  const email = document.getElementById('regEmail').value;
  const countryCode = document.getElementById('selectedCountryCode')?.textContent || '+60';
  const rawPhone = document.getElementById('regPhone')?.value || '';
  const phoneNumber = rawPhone ? `${countryCode} ${rawPhone}` : '';

  const age = document.getElementById('regAge')?.value || '';
  const profileType = document.getElementById('regProfileType')?.value || '';
  const fieldOfStudy = document.getElementById('regFieldOfStudy')?.value || '';
  const experienceLevel = document.getElementById('regExperience')?.value || '';
  const arrivalTime = document.getElementById('regArrivalTime')?.value || '';
  const linkedinUrl = document.getElementById('regLinkedin')?.value || '';
  const source = document.getElementById('regSource')?.value || '';

  const payload = {
    event_id: eventId,
    full_name: fullName,
    email: email,
    registration_type: regType,
    phone_number: phoneNumber,
    age: age,
    profile_type: profileType,
    field_of_study: fieldOfStudy,
    experience_level: experienceLevel,
    arrival_time: arrivalTime,
    linkedin_url: linkedinUrl,
    source: source,
    organization_or_university: `${profileType} (${fieldOfStudy})`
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

    const regData = await res.json();

    closeRegModal();
    await refreshData();

    // Populate and open official ticket confirmation pass
    currentRegisteredEventId = eventId;
    openTicketModal(eventId, fullName, regData.ticket_id);
  } catch (err) {
    showToast('Registration Error: ' + err.message, 'error');
  }
}

function openTicketModal(eventId, candidateName, ticketId) {
  const evt = allEvents.find(e => e.id === eventId);
  if (!evt) return;

  const sDate = new Date(evt.start_time);
  const dateStr = sDate.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
  const timeStr = sDate.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });

  const displayTicketId = ticketId ? `#${ticketId}` : ('#TB-2026-' + Math.floor(1000 + Math.random() * 9000));
  document.getElementById('ticketId').innerText = displayTicketId;
  document.getElementById('ticketCandidateName').innerText = candidateName || 'Registered Attendee';
  document.getElementById('ticketEventTitle').innerText = evt.title;
  document.getElementById('ticketEventTime').innerHTML = `<i class="fa-regular fa-clock" style="color: #00b000; margin-right: 4px;"></i> ${dateStr} @ ${timeStr}`;
  document.getElementById('ticketEventVenue').innerHTML = `<i class="fa-solid fa-location-dot" style="color: #00b000; margin-right: 4px;"></i> ${evt.location} (${evt.hall})`;

  document.getElementById('ticketBackdrop').classList.add('active');
  document.getElementById('ticketPanel').classList.add('active');
}

function closeTicketModal() {
  document.getElementById('ticketBackdrop').classList.remove('active');
  document.getElementById('ticketPanel').classList.remove('active');
}

function openCalendarModalFromTicket() {
  closeTicketModal();
  if (currentRegisteredEventId) {
    openCalendarModal(currentRegisteredEventId);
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

// Add to Calendar Pop-up Modal
function openCalendarModal(eventId) {
  const evt = allEvents.find(e => e.id === eventId);
  if (!evt) return;

  const sDate = new Date(evt.start_time);
  const eDate = new Date(evt.end_time);
  const dateStr = sDate.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
  const timeStr = sDate.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });

  document.getElementById('calEventTitle').innerText = evt.title;
  document.getElementById('calEventTime').innerText = `${dateStr} @ ${timeStr} • ${evt.location} (${evt.hall})`;

  const fmtISO = (d) => d.toISOString().replace(/-|:|\.\d\d\d/g, '');
  const gCalUrl = `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(evt.title)}&dates=${fmtISO(sDate)}/${fmtISO(eDate)}&details=${encodeURIComponent(evt.description)}&location=${encodeURIComponent(evt.location + ', ' + evt.hall)}`;
  const yahooCalUrl = `https://calendar.yahoo.com/?v=60&title=${encodeURIComponent(evt.title)}&st=${fmtISO(sDate)}&et=${fmtISO(eDate)}&desc=${encodeURIComponent(evt.description)}&in_loc=${encodeURIComponent(evt.location + ', ' + evt.hall)}`;
  const icsUrl = `/api/events/${evt.id}/ics`;

  document.getElementById('btnGCal').href = gCalUrl;
  document.getElementById('btnYahooCal').href = yahooCalUrl;
  document.getElementById('btnAppleCal').href = icsUrl;
  document.getElementById('btnOutlookCal').href = icsUrl;

  document.getElementById('calBackdrop').classList.add('active');
  document.getElementById('calPanel').classList.add('active');
}

function closeCalendarModal() {
  document.getElementById('calBackdrop').classList.remove('active');
  document.getElementById('calPanel').classList.remove('active');
}

// Event Detail Card Modal (Pops up full event details card on tag click)
function openEventDetailModal(eventId) {
  const evt = allEvents.find(e => e.id === eventId);
  if (!evt) return;

  const contentEl = document.getElementById('detailCardContent');
  if (!contentEl) return;

  const isFullyBooked = evt.status === 'FULLY_BOOKED' || (evt.registered_tickets >= evt.capacity_tickets);
  const startDate = new Date(evt.start_time);
  const dateStr = startDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  const timeStr = startDate.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });

  const bannerImg = evt.banner_url || 'https://images.unsplash.com/photo-1540575467063-178a50c2df87?w=1200&q=80';

  contentEl.innerHTML = `
    <div style="width: 100%; height: 200px; overflow: hidden; position: relative;">
      <img src="${bannerImg}" alt="${evt.title}" style="width: 100%; height: 100%; object-fit: cover;">
    </div>
    <div style="padding: 24px; text-align: left;">
      <div class="card-track" style="margin-bottom: 6px;">${evt.track || 'Career Fair'} • ${evt.category || 'Event'}</div>
      <h3 style="font-size: 20px; font-weight: 800; color: #0a1f44; margin-bottom: 12px; line-height: 1.3;">${evt.title}</h3>
      <p style="font-size: 13.5px; color: #555; line-height: 1.5; margin-bottom: 18px;">${evt.description || 'Join us for this premier networking and career expo event.'}</p>
      
      <div style="display: flex; flex-direction: column; gap: 8px; font-size: 13px; color: #444; margin-bottom: 20px; background: #f8f9fa; padding: 12px 14px; border-radius: 8px; border: 1px solid #e9ecef;">
        <div style="display: flex; align-items: center; gap: 8px;">
          <i class="fa-solid fa-location-dot" style="color: #d82424; width: 16px;"></i>
          <span><b>Venue:</b> ${evt.location} ${evt.hall ? `(${evt.hall})` : ''}</span>
        </div>
        <div style="display: flex; align-items: center; gap: 8px;">
          <i class="fa-regular fa-clock" style="color: #b8860b; width: 16px;"></i>
          <span><b>Date & Time:</b> ${dateStr} @ ${timeStr}</span>
        </div>
      </div>

      <div class="card-footer" style="padding: 0; border: none; background: transparent;">
        ${isFullyBooked ? `
          <div style="font-size: 11px; color: #b06000; font-weight: 600; text-align: center; margin-bottom: 6px; background: rgba(254, 247, 224, 0.85); padding: 6px 10px; border-radius: 4px; border: 1px solid #feefc3; line-height: 1.4;">
            <i class="fa-solid fa-circle-info" style="margin-right: 4px;"></i> All passes are currently fully booked. Join the waitlist to be notified if passes become available due to cancellations or additional releases.
          </div>
          <button class="btn-gold-action" onclick="closeEventDetailModal(); openRegModal('${evt.id}', 'CANDIDATE');" style="background: var(--navy-900); color: var(--paper); border: 1.5px solid var(--navy-900);">
            JOIN WAITLIST →
          </button>
        ` : `
          <button class="btn-gold-action" onclick="closeEventDetailModal(); openRegModal('${evt.id}', 'CANDIDATE');">
            REGISTER TO ATTEND →
          </button>
          <button class="btn-red-action" onclick="closeEventDetailModal(); openRegModal('${evt.id}', 'EMPLOYER');">
            JOIN AS EMPLOYER →
          </button>
        `}
        <button class="btn-cal-action" onclick="closeEventDetailModal(); openCalendarModal('${evt.id}');" title="Add to Google, Apple, Outlook, or Yahoo Calendar">
          <i class="fa-regular fa-calendar-plus" style="color: #b8860b; margin-right: 4px;"></i> Add to Calendar
        </button>
      </div>
    </div>
  `;

  document.getElementById('detailBackdrop')?.classList.add('active');
  document.getElementById('detailPanel')?.classList.add('active');
}

function closeEventDetailModal() {
  document.getElementById('detailBackdrop')?.classList.remove('active');
  document.getElementById('detailPanel')?.classList.remove('active');
}

// Country Code Picker Handlers (Photo 1 Official Match)
function toggleCountryPicker() {
  const dropdown = document.getElementById('countryPickerDropdown');
  if (dropdown) {
    dropdown.style.display = dropdown.style.display === 'block' ? 'none' : 'block';
  }
}

function selectCountry(countryName, code, flagUrl) {
  const flagEl = document.getElementById('selectedCountryFlag');
  const codeEl = document.getElementById('selectedCountryCode');
  if (flagEl) flagEl.src = flagUrl;
  if (codeEl) codeEl.textContent = code;

  const dropdown = document.getElementById('countryPickerDropdown');
  if (dropdown) dropdown.style.display = 'none';
}

function filterCountries(query) {
  const term = query.trim().toLowerCase();
  const options = document.querySelectorAll('#countryList .country-opt');
  options.forEach(opt => {
    const text = opt.textContent.toLowerCase();
    opt.style.display = text.includes(term) ? 'flex' : 'none';
  });
}

document.addEventListener('click', (e) => {
  if (!e.target.closest('.official-phone-prefix') && !e.target.closest('#countryPickerDropdown')) {
    const dropdown = document.getElementById('countryPickerDropdown');
    if (dropdown) dropdown.style.display = 'none';
  }
});
