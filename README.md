# Talentbank Career Fair Event Calendar & AI Automation Engine

**Target Role:** AI & Automation Engineer  
**Challenge:** 3-Day Prototype Challenge — Event Calendar with Easy Editing  
**Organization:** Talentbank  

---

## 🌟 Overview

An intelligent, full-year career fair calendar and non-technical staff management system built exclusively for Talentbank. It features dynamic scheduling, automated venue conflict/clash detection, capacity management, registration handling, and an **AI Natural Language Assistant** for non-technical events team staff to create, edit, or move event dates using plain English without ever touching code.

---

## 🎨 Key Features & Architecture

### 1. 🌐 Public Candidate & Employer Portal (`/`)
- **100% Authentic Brand Replica**: Matches [talentbank.io/career-fairs](https://www.talentbank.io/career-fairs/#calendar) design, colors (`#0A1F44` Navy, `#F8F4EC` Ivory Cream, `#D6231F` Red, `#B89253` Gold), typography (`Fraunces`, `Montserrat`, `Inter`), and logo mark (`T◆`).
- **3 Interactive View Modes**:
  - **🎛️ Card Grid View (`:: Grid`)**: Banner imagery, ticket progress bars, and registration CTAs.
  - **📋 Chronological Agenda View (`:: Agenda`)**: Collapsible monthly blocks (`August 2026`), high-contrast date pillars (`1 AUG`), and dynamic countdown badges (`🔴 Happening in 3 days`).
  - **🗓️ Full Month Grid Calendar (`:: Calendar`)**: 42-cell interactive monthly grid with `◄ Prev`, `Today`, `Next ►` month navigation controls.
- **Candidate & Employer Pass Modal**: Direct registration modal for candidate free entry passes & employer booth bookings.
- **Go To Top Floating Button**: Smooth upward scrolling floating button (`#0A1F44` with gold border `#C9A66B`).

### 2. 🔒 Staff Admin Management Suite (`/admin`)
- **Protected Authentication Gate**: Visiting `/admin` requires logging in with Username & Password (Demo: `admin` / `admin123`).
- **No-Code Event Form Drawer**: Non-technical staff can add, edit, or move event dates, venues, halls, and capacity limits.
- **Live Venue Clash Auditor**: Real-time matrix checking if a hall at a venue is already booked during specified dates/times.
- **⚡ AI Natural Language Assistant**: AI command drawer allowing staff to type commands like *"Move Penang Fair to 2026-10-15 at 10:00 AM"* or *"Cancel Johor Sustainable Summit"*.

---

## 🛠️ Tech Stack

- **Backend API Engine:** FastAPI (Python 3.10) & Uvicorn
- **Data Persistence & Store:** JSON Data Store (`data/events.json`, `data/registrations.json`)
- **Data Validation & Schemas:** Pydantic v2
- **Testing Suite:** Pytest (10/10 automated tests passing)
- **Frontend Stack:** HTML5, CSS3 (Vanilla design system), Vanilla JavaScript (ES6)

---

## 🚀 Quick Start & Local Execution

### 1. Clone & Setup Virtual Environment
```bash
git clone https://github.com/your-username/talentbank-event-calendar.git
cd talentbank-event-calendar
python3 -m venv venv
source venv/bin/venv/activate  # On Linux/macOS
pip install -r requirements.txt
```

### 2. Run Application Server
```bash
PYTHONPATH=. uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

### 3. Open in Browser
- **Public Portal:** `http://localhost:8000/`
- **Staff Admin Portal:** `http://localhost:8000/admin` (Sign in with `admin` / `admin123`)

---

## 🧪 Automated Pytest Suite

Run the full automated unit test suite:
```bash
PYTHONPATH=. venv/bin/pytest -v
```
- Tests health endpoints, event retrieval, stats API.
- Tests venue/hall clash detection matrix & overlap logic.
- Tests ticket and booth capacity limits & status transitions.
- Tests AI natural language command parsing (`reschedule`, `cancel`, `create`).

---

## ☁️ Deployment Guide (Live Links)

### Option A: Render.com (Recommended Free Live URL)
1. Push repository to GitHub.
2. Create New Web Service on Render connecting the GitHub repo.
3. Build Command: `pip install -r requirements.txt`
4. Start Command: `uvicorn app.main:app --host 0.0.0.0 --port $PORT`

### Option B: Docker Container Deployment
```bash
docker compose up -d
```
