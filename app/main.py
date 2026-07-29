import os
import csv
import io
from typing import List, Optional
from datetime import datetime
from fastapi import FastAPI, HTTPException, Query, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse, JSONResponse, Response

from app.schemas import (
    Event, EventCreate, EventUpdate, EventStatus,
    Registration, RegistrationCreate, RegistrationType,
    ClashCheckRequest, ClashCheckResult,
    AICommandRequest, AICommandResponse
)
from app.store import store
from app.scheduler import scheduler_engine
from app.ai_assistant import ai_assistant

app = FastAPI(
    title="Talentbank Career Fair Event Calendar API",
    description="Full-year career fair calendar & AI automation engine backend for Talentbank events team.",
    version="1.0.0"
)

# CORS configuration
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/api/health")
def health_check():
    return {"status": "ok", "service": "Talentbank Event Calendar Engine"}


@app.post("/api/auth/login")
def admin_login(payload: dict):
    username = payload.get("username", "").strip()
    password = payload.get("password", "").strip()
    passcode = payload.get("passcode", "").strip()

    is_valid = (
        (username.lower() in ["admin", "staff", "events_team", "talentbank"] and password in ["admin123", "talentbank2026"])
        or passcode in ["admin123", "talentbank2026"]
    )

    if is_valid:
        return {
            "success": True,
            "message": "Authentication successful. Welcome Events Team Admin!",
            "role": "ADMIN",
            "username": username or "admin",
            "token": "tb-admin-session-token-99"
        }
    raise HTTPException(status_code=401, detail="Invalid username or password. Demo credentials: username 'admin', password 'admin123'.")


@app.get("/api/events", response_model=List[Event])
def list_events(
    category: Optional[str] = None,
    track: Optional[str] = None,
    status_filter: Optional[str] = Query(None, alias="status"),
    search: Optional[str] = None,
    featured_only: Optional[bool] = False,
    month: Optional[int] = Query(None, ge=1, le=12)
):
    all_events = store.get_all_events()
    filtered = []

    for event in all_events:
        if category and event.category.value.lower() != category.lower():
            continue
        if track and track.lower() != "all" and event.track.lower() != track.lower():
            continue
        if status_filter and event.status.value.lower() != status_filter.lower():
            continue
        if featured_only and not event.featured:
            continue
        if month and event.start_time.month != month:
            continue
        if search:
            q = search.lower()
            if not (q in event.title.lower() or q in event.description.lower() or q in event.location.lower()):
                continue
        filtered.append(event)

    # Sort by start_time ascending
    filtered.sort(key=lambda x: x.start_time)
    return filtered


@app.get("/api/events/{event_id}", response_model=Event)
def get_event(event_id: str):
    event = store.get_event_by_id(event_id)
    if not event:
        raise HTTPException(status_code=404, detail="Event not found")
    return event


@app.post("/api/events", response_model=Event, status_code=status.HTTP_201_CREATED)
def create_event(event_create: EventCreate):
    all_events = store.get_all_events()
    clash_result = scheduler_engine.detect_clash(
        location=event_create.location,
        hall=event_create.hall,
        start_time=event_create.start_time,
        end_time=event_create.end_time,
        all_events=all_events
    )

    if clash_result.has_clash and event_create.status == EventStatus.ACTIVE:
        # If there's a clash, set status to DRAFT or raise error if forced
        event_create.status = EventStatus.DRAFT

    created = store.create_event(event_create)
    return created


@app.put("/api/events/{event_id}", response_model=Event)
def update_event(event_id: str, event_update: EventUpdate):
    existing = store.get_event_by_id(event_id)
    if not existing:
        raise HTTPException(status_code=404, detail="Event not found")

    # If updating dates/times/venue, check clash
    new_loc = event_update.location or existing.location
    new_hall = event_update.hall or existing.hall
    new_start = event_update.start_time or existing.start_time
    new_end = event_update.end_time or existing.end_time

    all_events = store.get_all_events()
    clash_result = scheduler_engine.detect_clash(
        location=new_loc,
        hall=new_hall,
        start_time=new_start,
        end_time=new_end,
        all_events=all_events,
        ignore_event_id=event_id
    )

    if clash_result.has_clash and (event_update.status == EventStatus.ACTIVE or existing.status == EventStatus.ACTIVE):
        # Auto-flag status if conflict
        if event_update.status is None:
            event_update.status = EventStatus.RESCHEDULED

    updated = store.update_event(event_id, event_update)
    return updated


@app.delete("/api/events/{event_id}")
def delete_event(event_id: str):
    success = store.delete_event(event_id)
    if not success:
        raise HTTPException(status_code=404, detail="Event not found")
    return {"message": "Event deleted successfully"}


@app.post("/api/events/check-clash", response_model=ClashCheckResult)
def check_clash(req: ClashCheckRequest):
    all_events = store.get_all_events()
    result = scheduler_engine.detect_clash(
        location=req.location,
        hall=req.hall,
        start_time=req.start_time,
        end_time=req.end_time,
        all_events=all_events,
        ignore_event_id=req.event_id
    )
    return result


@app.post("/api/events/{event_id}/register", response_model=Registration)
def register_for_event(event_id: str, reg: RegistrationCreate):
    event = store.get_event_by_id(event_id)
    if not event:
        raise HTTPException(status_code=404, detail="Event not found")

    allowed, reason = scheduler_engine.validate_capacity_for_registration(event, reg.registration_type)
    if not allowed:
        if "waitlist" in reason.lower():
            reg.is_waitlist = True
        else:
            raise HTTPException(status_code=400, detail=reason)

    reg.event_id = event_id
    registration = store.add_registration(reg)
    return registration


@app.post("/api/ai/command", response_model=AICommandResponse)
def execute_ai_command(req: AICommandRequest):
    result = ai_assistant.process_command(req.command)
    return result


@app.get("/api/stats")
def get_dashboard_stats():
    all_events = store.get_all_events()
    total_events = len(all_events)
    active_events = sum(1 for e in all_events if e.status == EventStatus.ACTIVE)
    fully_booked = sum(1 for e in all_events if e.status == EventStatus.FULLY_BOOKED)
    completed_events = sum(1 for e in all_events if e.status == EventStatus.COMPLETED)
    total_candidate_tickets = sum(e.registered_tickets for e in all_events)
    total_employer_booths = sum(e.booked_booths for e in all_events)

    # Detect total active venue clashes across all events
    clashes_count = 0
    for i in range(len(all_events)):
        for j in range(i + 1, len(all_events)):
            e1, e2 = all_events[i], all_events[j]
            if e1.status in [EventStatus.CANCELLED, EventStatus.DRAFT, EventStatus.COMPLETED] or e2.status in [EventStatus.CANCELLED, EventStatus.DRAFT, EventStatus.COMPLETED]:
                continue
            if (e1.location.strip().lower() == e2.location.strip().lower() and
                e1.hall.strip().lower() == e2.hall.strip().lower()):
                if max(e1.start_time, e2.start_time) < min(e1.end_time, e2.end_time):
                    clashes_count += 1

    return {
        "total_events": total_events,
        "active_events": active_events,
        "fully_booked_events": fully_booked,
        "completed_events": completed_events,
        "total_candidate_registrations": total_candidate_tickets,
        "total_employer_booths_booked": total_employer_booths,
        "detected_schedule_clashes": clashes_count
    }


@app.get("/api/export/csv")
def export_events_csv(
    category: Optional[str] = None,
    track: Optional[str] = None,
    status_filter: Optional[str] = Query(None, alias="status"),
    search: Optional[str] = None,
    month: Optional[int] = Query(None, ge=1, le=12)
):
    """Export filtered career fairs schedule into CSV format for Events Team managers."""
    all_events = store.get_all_events()
    filtered = []

    for evt in all_events:
        if category and evt.category.value.lower() != category.lower():
            continue
        if track and track.lower() != "all" and evt.track.lower() != track.lower():
            continue
        if status_filter and status_filter.lower() != "all" and evt.status.value.lower() != status_filter.lower():
            continue
        if month and evt.start_time.month != month:
            continue
        if search:
            q = search.lower()
            if not (q in evt.title.lower() or q in evt.description.lower() or q in evt.location.lower()):
                continue
        filtered.append(evt)

    filtered.sort(key=lambda x: x.start_time)

    output = io.StringIO()
    writer = csv.writer(output)
    
    writer.writerow([
        "Event ID", "Title", "Track", "Category", "Location", "Hall",
        "Start Time", "End Time", "Status", "Registered Candidates",
        "Candidate Capacity", "Booked Booths", "Booth Capacity"
    ])
    
    for evt in filtered:
        writer.writerow([
            evt.id,
            evt.title,
            evt.track,
            evt.category.value,
            evt.location,
            evt.hall,
            evt.start_time.isoformat(),
            evt.end_time.isoformat(),
            evt.status.value,
            evt.registered_tickets,
            evt.capacity_tickets,
            evt.booked_booths,
            evt.capacity_booths
        ])
    
    csv_content = output.getvalue()
    return Response(
        content=csv_content,
        media_type="text/csv",
        headers={"Content-Disposition": 'attachment; filename="talentbank_career_fairs_2026.csv"'}
    )


@app.get("/api/events/{event_id}/ics")
def export_event_ics(event_id: str):
    """Generate standard iCalendar (.ics) file for Google / Apple / Outlook calendar import."""
    evt = store.get_event_by_id(event_id)
    if not evt:
        raise HTTPException(status_code=404, detail="Event not found")
    
    fmt_time = lambda dt: dt.strftime("%Y%m%dT%H%M%SZ")
    
    ics_lines = [
        "BEGIN:VCALENDAR",
        "VERSION:2.0",
        "PRODID:-//Talentbank//Event Calendar//EN",
        "CALSCALE:GREGORIAN",
        "METHOD:PUBLISH",
        "BEGIN:VEVENT",
        f"UID:{evt.id}@talentbank.io",
        f"SUMMARY:{evt.title} ({evt.category.value})",
        f"DESCRIPTION:{evt.description} - Organised by Talentbank Malaysia.",
        f"LOCATION:{evt.location}, {evt.hall}",
        f"DTSTART:{fmt_time(evt.start_time)}",
        f"DTEND:{fmt_time(evt.end_time)}",
        f"STATUS:{'CANCELLED' if evt.status.value == 'CANCELLED' else 'CONFIRMED'}",
        "END:VEVENT",
        "END:VCALENDAR"
    ]
    
    ics_content = "\r\n".join(ics_lines)
    filename = f"{evt.id}.ics"
    return Response(
        content=ics_content,
        media_type="text/calendar",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'}
    )


# Serve Static Assets (HTML/CSS/JS)
static_dir = os.path.join(os.path.dirname(os.path.abspath(__file__)), "static")
if os.path.exists(static_dir):
    app.mount("/static", StaticFiles(directory=static_dir), name="static")

    @app.get("/")
    def serve_public_portal():
        index_path = os.path.join(static_dir, "index.html")
        if os.path.exists(index_path):
            return FileResponse(index_path)
        return JSONResponse({"message": "Public Candidate & Employer Portal."})

    @app.get("/admin")
    def serve_admin_portal():
        admin_path = os.path.join(static_dir, "admin.html")
        if os.path.exists(admin_path):
            return FileResponse(admin_path)
        return JSONResponse({"message": "Events Team Admin Portal."})
