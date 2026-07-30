# 🏛️ Talentbank Career Fair Event Calendar & Automated Lifecycle Engine

A full-year career fair calendar, venue clash auditor, waitlist engine, and automated email notification dispatch system built exclusively for **Talentbank**.

Designed to handle real-world event dynamics — from double-booking schedule clashes and capacity fill-ups to automated waitlist promotions and mass cancellation safeguards.

---

## 🌐 Live Production Demo Links

- **Candidate & Employer User Portal:** [https://talentbank-event-calendar.onrender.com/](https://talentbank-event-calendar.onrender.com/)
- **Events Staff Admin Portal:** [https://talentbank-event-calendar.onrender.com/admin](https://talentbank-event-calendar.onrender.com/admin) *(Sign in credentials: `admin` / `admin123`)*

---

## 🌟 Key Features

### 🌐 1. Public Candidate & Employer Portal (`/`)
- **Authentic Brand Design System**: Crafted with Talentbank's palette — `#0A1F44` Midnight Navy, `#F8F4EC` Ivory Cream, `#D6231F` Crimson Red, and `#C9A66B` Gold typography.
- **3 Interactive View Switchers**:
  - **🎛️ Card Grid View (`:: Grid`)**: Interactive event cards with ticket progress bars, location pills, track badges, and direct registration CTAs.
  - **📋 Chronological Agenda Timeline (`:: Agenda`)**: Collapsible monthly blocks (`August 2026`), high-contrast date pillars, and dynamic countdown badges (`🔴 Happening in 3 days`).
  - **🗓️ Full Monthly Grid Calendar (`:: Calendar`)**: 42-cell interactive calendar with `◄ Prev`, `Nearest Event`, `Next ►` month navigation controls.
- **Candidate & Employer Registration**: Instant registration modal for Candidate Free Entry Passes with live country code picker and employer booth inquiries.
- **Add to Calendar & iCal Export**: Generates `.ics` file downloads and direct Google / Apple Calendar links.

---

### 🔒 2. Staff Admin Management Suite (`/admin`)
- **Protected Authentication Gate**: Secure login for events team staff (Demo: `admin` / `admin123`).
- **No-Code Event Drawer**: Integrated `+ Add Event` control button next to `Export CSV`. Non-technical staff can add, edit, or adjust event dates, venues, halls, and ticket/booth capacities.
- **🏢 Record Employer Booth Modal**: Dedicated modal for admins to record corporate booth registrations directly into the system.
- **Real-Time Venue Clash Auditor**: Matrix checking if a specific hall at a venue is already booked during overlapping times.
- **Accurate KPI Dashboard**: Computes registered candidates, booked booths, active events, and target percentages across *"This Month"*, *"This Year"*, and *"All Time"* (excluding cancelled events).

---

### 🔄 3. Event Lifecycle & Automated Email Dispatch Engine

#### ⚠️ Scenario 1: Candidate Double-Booking Schedule Clash Alert
- **Live Form Warning**: As candidates enter their email or phone number in the registration drawer, the frontend queries `POST /api/registrations/check-clash` and displays a live schedule conflict notice.
- **Automated Email Dispatch**: When a candidate registers for two overlapping events, the backend automatically dispatches a formal **Schedule Conflict Alert Email Letter** detailing both event schedules and logs it in `data/notifications.json`.

#### 🛡️ Scenario 2: Event Cancellation & Reactivation Safeguards
- **Admin Confirmation Warning Modal**: Switching an event from `ACTIVE` to `CANCELLED` pops up a high-visibility safeguard modal:
  > 🚨 **CRITICAL WARNING**: *This event currently has registered candidate tickets. Changing status to CANCELLED will immediately dispatch cancellation email notices to all attendees.*
- **Mass Attendee Email Pipeline**: Upon confirmation, the system dispatches personalized cancellation or reinstatement email letters to all registered attendees in `data/registrations.json`.

#### 📈 Scenario 3: Capacity Fill-Up, Waitlist Queue & Auto-Promotion Engine
- **Dynamic `JOIN WAITLIST →` CTA**: When `registered_tickets >= capacity_tickets`, candidate CTAs automatically transition to waitlist mode.
- **Waitlist Confirmation Letter**: Candidates receive an instant waitlist confirmation email detailing their queue index (`Position #1`).
- **Automated FIFO Promotion Engine**: When an Admin expands capacity (e.g. 500 → 600 tickets), the backend automatically promotes the oldest waitlisted candidates to `CONFIRMED` status and dispatches congratulatory email letters!

---

## 🛠️ Tech Stack

- **Backend Framework:** FastAPI (Python 3.10) & Uvicorn
- **Data Store & Persistence:** Lightweight JSON Store (`data/events.json`, `data/registrations.json`, `data/notifications.json`) with volume persistence
- **Data Validation & Schemas:** Pydantic v2
- **Testing Framework:** Pytest (14/14 core test suite passing in 0.21s)
- **Frontend Engine:** HTML5, Vanilla CSS3 Design System, JavaScript (ES6)
- **Containerization:** Docker & Docker Compose (`docker-compose.yml`)

---

## 🚀 Quick Start & Local Execution

### 1. Clone & Setup Virtual Environment
```bash
git clone https://github.com/nicholaslow-dev/talentbank-event-calendar.git
cd talentbank-event-calendar
python3 -m venv venv
source venv/bin/activate  # On Linux/macOS
pip install -r requirements.txt
```

### 2. Launch Development Server
```bash
PYTHONPATH=. uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

### 3. Open Portals in Browser
- **Public Candidate Portal:** `http://localhost:8000/`
- **Staff Admin Portal:** `http://localhost:8000/admin` *(Credentials: `admin` / `admin123`)*

---

## 🧪 Automated Pytest Suite

Run the full automated test suite:
```bash
PYTHONPATH=. venv/bin/pytest -v
```

**Test Coverage Highlights:**
- API Health Endpoint & Event Retrieval (`/api/health`, `GET /api/events`)
- KPI Dashboard Calculations (`GET /api/stats`)
- CSV & iCal Export Generators (`/api/export/csv`, `/api/events/{id}/ics`)
- Venue & Hall Clash Detection Matrix (`check_event_overlap`, `detect_clash`)
- Candidate Ticket & Employer Booth Capacity Limits
- Candidate Double-Booking Schedule Conflict Alert Pipeline
- Waitlist Registration Queue & Automated Promotion Engine
- Event Cancellation & Reactivation Mass Email Dispatch

---

## 🐳 Docker Deployment Guide

### Option A: Docker Compose (Recommended)
Build and run with container volume persistence:
```bash
docker compose up -d
```
Access the application at `http://localhost:8000`.

### Option B: Render.com / Cloud Deployment
1. Connect GitHub repository to Render.
2. **Build Command:** `pip install -r requirements.txt`
3. **Start Command:** `uvicorn app.main:app --host 0.0.0.0 --port $PORT`

---

## 📄 License
Developed for Talentbank Career Fair Events Management.
