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
    CandidateClashCheckRequest, CandidateClashCheckResult,
    AICommandRequest, AICommandResponse
)
from app.store import store
from app.scheduler import scheduler_engine, _make_naive
from app import notifications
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

    new_cap_tickets = event_update.capacity_tickets if event_update.capacity_tickets is not None else existing.capacity_tickets
    new_cap_booths = event_update.capacity_booths if event_update.capacity_booths is not None else existing.capacity_booths
    curr_tickets = event_update.registered_tickets if event_update.registered_tickets is not None else existing.registered_tickets
    curr_booths = event_update.booked_booths if event_update.booked_booths is not None else existing.booked_booths

    # Auto-switch status: FULLY_BOOKED strictly tracks candidate ticket capacity
    if existing.status == EventStatus.FULLY_BOOKED and curr_tickets < new_cap_tickets:
        if event_update.status is None or event_update.status == EventStatus.FULLY_BOOKED:
            event_update.status = EventStatus.ACTIVE
    elif existing.status == EventStatus.ACTIVE and curr_tickets >= new_cap_tickets:
        if event_update.status is None or event_update.status == EventStatus.ACTIVE:
            event_update.status = EventStatus.FULLY_BOOKED

    if clash_result.has_clash and (event_update.status == EventStatus.ACTIVE or existing.status == EventStatus.ACTIVE):
        # Auto-flag status if conflict
        if event_update.status is None:
            event_update.status = EventStatus.DRAFT

    old_status = existing.status
    updated = store.update_event(event_id, event_update)
    new_status = updated.status

    # Trigger Email Dispatch if status switched to or from CANCELLED
    if old_status != EventStatus.CANCELLED and new_status == EventStatus.CANCELLED:
        regs = [r for r in store.registrations_data if r.get("event_id") == event_id]
        time_str = updated.start_time.strftime("%b %d, %Y @ %I:%M %p")
        venue_str = f"{updated.location} ({updated.hall})"
        for r in regs:
            notifications.send_event_cancellation_email(
                candidate_name=r.get("full_name", "Valued Attendee"),
                candidate_email=r.get("email", ""),
                event_title=updated.title,
                event_time=time_str,
                event_location=venue_str
            )
    elif old_status == EventStatus.CANCELLED and new_status == EventStatus.ACTIVE:
        regs = [r for r in store.registrations_data if r.get("event_id") == event_id]
        time_str = updated.start_time.strftime("%b %d, %Y @ %I:%M %p")
        venue_str = f"{updated.location} ({updated.hall})"
        for r in regs:
            notifications.send_event_reactivation_email(
                candidate_name=r.get("full_name", "Valued Attendee"),
                candidate_email=r.get("email", ""),
                event_title=updated.title,
                event_time=time_str,
                event_location=venue_str
            )

    # Trigger Waitlist Auto-Promotion Pipeline if capacity was expanded
    store.process_waitlist_auto_promotion(event_id)
    updated = store.get_event_by_id(event_id) or updated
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

    if reg.is_waitlist:
        # Calculate queue position
        waitlist_regs = [r for r in store.registrations_data if r.get("event_id") == event_id and r.get("is_waitlist") is True]
        queue_pos = len(waitlist_regs)
        time_str = event.start_time.strftime("%b %d, %Y @ %I:%M %p")

        notifications.send_waitlist_confirmation_email(
            candidate_name=reg.full_name,
            candidate_email=reg.email,
            event_title=event.title,
            event_time=time_str,
            event_location=f"{event.location} ({event.hall})",
            queue_position=queue_pos
        )

    # Check Candidate Double-Booking Schedule Clash
    all_events = store.get_all_events()
    has_clash, conflicting_evt, clash_msg = scheduler_engine.detect_candidate_double_booking(
        target_event=event,
        email=reg.email,
        phone_number=reg.phone_number,
        all_events=all_events,
        all_registrations=store.registrations_data
    )

    if has_clash and conflicting_evt:
        target_time_str = event.start_time.strftime("%b %d, %Y @ %I:%M %p")
        conflicting_time_str = conflicting_evt.start_time.strftime("%b %d, %Y @ %I:%M %p")

        # Dispatch simulated Email Notification to candidate
        notifications.send_schedule_clash_email(
            candidate_name=reg.full_name,
            candidate_email=reg.email,
            target_event_title=event.title,
            target_event_time=target_time_str,
            target_event_location=f"{event.location} ({event.hall})",
            conflicting_event_title=conflicting_evt.title,
            conflicting_event_time=conflicting_time_str,
            conflicting_event_location=f"{conflicting_evt.location} ({conflicting_evt.hall})"
        )

        registration.has_clash_warning = True
        registration.clash_warning_msg = clash_msg
        registration.clash_conflicting_event_title = conflicting_evt.title

    return registration


@app.post("/api/registrations/check-clash", response_model=CandidateClashCheckResult)
def check_candidate_clash(req: CandidateClashCheckRequest):
    event = store.get_event_by_id(req.event_id)
    if not event:
        return CandidateClashCheckResult(has_clash=False)

    all_events = store.get_all_events()
    has_clash, conflicting_evt, clash_msg = scheduler_engine.detect_candidate_double_booking(
        target_event=event,
        email=req.email,
        phone_number=req.phone_number,
        all_events=all_events,
        all_registrations=store.registrations_data
    )

    if has_clash and conflicting_evt:
        time_str = conflicting_evt.start_time.strftime("%b %d, %Y @ %I:%M %p")
        return CandidateClashCheckResult(
            has_clash=True,
            message=clash_msg,
            conflicting_event_title=conflicting_evt.title,
            conflicting_event_time=time_str,
            conflicting_event_location=f"{conflicting_evt.location} ({conflicting_evt.hall})"
        )

    return CandidateClashCheckResult(has_clash=False)


@app.post("/api/ai/command", response_model=AICommandResponse)
def execute_ai_command(req: AICommandRequest):
    result = ai_assistant.process_command(req.command)
    return result


@app.get("/api/stats")
def get_dashboard_stats(period: Optional[str] = Query("year")):
    all_events = store.get_all_events()
    now = datetime.now()

    # Filter events based on time period
    if period == "year":
        filtered = [e for e in all_events if e.start_time.year == now.year or e.start_time.year == 2026]
    elif period == "month":
        filtered = [e for e in all_events if e.start_time.year == now.year and e.start_time.month == now.month]
    elif period == "next_month":
        if now.month == 12:
            nm_year, nm_month = now.year + 1, 1
        else:
            nm_year, nm_month = now.year, now.month + 1
        filtered = [e for e in all_events if e.start_time.year == nm_year and e.start_time.month == nm_month]
    else:
        filtered = all_events

    valid_events = [e for e in filtered if e.status != EventStatus.CANCELLED]
    total_events = len(valid_events)
    active_events = sum(1 for e in valid_events if e.status == EventStatus.ACTIVE)
    fully_booked = sum(1 for e in valid_events if e.status == EventStatus.FULLY_BOOKED)
    completed_events = sum(1 for e in valid_events if e.status == EventStatus.COMPLETED)
    total_candidate_tickets = sum(e.registered_tickets for e in valid_events)
    total_employer_booths = sum(e.booked_booths for e in valid_events)

    # Dynamic KPI targets:
    # Monthly Targets: 2,500 candidates, 100 employer booths
    # Yearly / All Time Targets: 20,000 candidates, 1,000 employer booths
    if period in ["month", "next_month"]:
        candidate_target = 2500
        booth_target = 100
    else: # "year", "all"
        candidate_target = 20000
        booth_target = 1000

    candidate_pct = min(100, round((total_candidate_tickets / candidate_target) * 100, 1)) if candidate_target > 0 else 0
    booth_pct = min(100, round((total_employer_booths / booth_target) * 100, 1)) if booth_target > 0 else 0

    # Detect active venue clashes & same-date schedule risks
    clashes_count = 0
    date_counts = {}
    for e in filtered:
        if e.status in [EventStatus.CANCELLED]:
            continue
        d = e.start_time.date()
        date_counts[d] = date_counts.get(d, 0) + 1

    for d, cnt in date_counts.items():
        if cnt > 1:
            clashes_count += (cnt - 1)

    return {
        "period": period,
        "total_events": total_events,
        "active_events": active_events,
        "fully_booked_events": fully_booked,
        "completed_events": completed_events,
        "total_candidate_registrations": total_candidate_tickets,
        "candidate_target": candidate_target,
        "candidate_pct": candidate_pct,
        "total_employer_booths_booked": total_employer_booths,
        "booth_target": booth_target,
        "booth_pct": booth_pct,
        "detected_schedule_clashes": clashes_count
    }


@app.get("/api/clashes")
def get_detected_clashes(period: Optional[str] = Query("year")):
    """
    Returns a detailed list of all detected venue clashes and same-date schedule risks among active/draft events for the selected period.
    """
    all_events = store.get_all_events()
    now = datetime.now()

    # Filter events based on time period to match get_dashboard_stats()
    if period == "year":
        filtered = [e for e in all_events if e.start_time.year == now.year or e.start_time.year == 2026]
    elif period == "month":
        filtered = [e for e in all_events if e.start_time.year == now.year and e.start_time.month == now.month]
    elif period == "next_month":
        if now.month == 12:
            nm_year, nm_month = now.year + 1, 1
        else:
            nm_year, nm_month = now.year, now.month + 1
        filtered = [e for e in all_events if e.start_time.year == nm_year and e.start_time.month == nm_month]
    else:
        filtered = all_events

    active_events = [e for e in filtered if e.status != EventStatus.CANCELLED]
    
    clashes_list = []
    seen_hard_pairs = set()

    # 1. Check Hard Venue & Hall overlaps
    for i in range(len(active_events)):
        for j in range(i + 1, len(active_events)):
            e1, e2 = active_events[i], active_events[j]
            if (
                e1.location.strip().lower() == e2.location.strip().lower()
                and e1.hall.strip().lower() == e2.hall.strip().lower()
            ):
                if max(_make_naive(e1.start_time), _make_naive(e2.start_time)) < min(_make_naive(e1.end_time), _make_naive(e2.end_time)):
                    pair_key = tuple(sorted([e1.id, e2.id]))
                    if pair_key not in seen_hard_pairs:
                        seen_hard_pairs.add(pair_key)
                        clashes_list.append({
                            "type": "HARD_VENUE_CLASH",
                            "risk_level": "CRITICAL",
                            "title": f"Hard Venue Conflict in {e1.hall}",
                            "date": e1.start_time.strftime("%B %d, %Y"),
                            "events": [
                                {
                                    "id": e1.id,
                                    "title": e1.title,
                                    "location": e1.location,
                                    "hall": e1.hall,
                                    "time": f"{e1.start_time.strftime('%I:%M %p')} - {e1.end_time.strftime('%I:%M %p')}",
                                    "status": e1.status.value
                                },
                                {
                                    "id": e2.id,
                                    "title": e2.title,
                                    "location": e2.location,
                                    "hall": e2.hall,
                                    "time": f"{e2.start_time.strftime('%I:%M %p')} - {e2.end_time.strftime('%I:%M %p')}",
                                    "status": e2.status.value
                                }
                            ],
                            "description": f"Both events are double-booked at '{e1.location} ({e1.hall})' at overlapping times."
                        })

    # 2. Check Same-Date Schedule Risks
    date_map = {}
    for e in active_events:
        d_str = _make_naive(e.start_time).strftime("%Y-%m-%d")
        if d_str not in date_map:
            date_map[d_str] = []
        date_map[d_str].append(e)

    for d_str, evts in date_map.items():
        if len(evts) > 1:
            date_formatted = _make_naive(evts[0].start_time).strftime("%B %d, %Y")
            clashes_list.append({
                "type": "SAME_DATE_WARNING",
                "risk_level": "WARNING",
                "title": f"Same-Date Multi-Event Overlap ({len(evts)} Events)",
                "date": date_formatted,
                "events": [
                    {
                        "id": ev.id,
                        "title": ev.title,
                        "location": ev.location,
                        "hall": ev.hall,
                        "time": f"{ev.start_time.strftime('%I:%M %p')} - {ev.end_time.strftime('%I:%M %p')}",
                        "status": ev.status.value
                    } for ev in evts
                ],
                "description": f"{len(evts)} events share this date ({date_formatted}). Verify staffing and venue bandwidth."
            })

    return {
        "count": len(clashes_list),
        "clashes": clashes_list
    }


@app.get("/api/export/csv")
def export_events_csv(
    category: Optional[str] = None,
    track: Optional[str] = None,
    status_filter: Optional[str] = Query(None, alias="status"),
    search: Optional[str] = None,
    state: Optional[str] = None,
    year: Optional[str] = None,
    month: Optional[int] = Query(None, ge=1, le=12)
):
    """Export filtered career fairs schedule into CSV format for Events Team managers."""
    all_events = store.get_all_events()
    filtered = []

    for evt in all_events:
        if category and evt.category.value.lower() != category.lower():
            continue
        if track and track.lower() not in ["all", "all fields"] and evt.track.lower() != track.lower() and not any(track.lower() in f.lower() for f in (evt.fields or [])):
            continue
        if status_filter and status_filter.lower() not in ["all", "all statuses"] and evt.status.value.lower() != status_filter.lower():
            continue
        if state and state.lower() not in ["all", "all states"] and state.lower() not in (evt.state or "").lower() and state.lower() not in evt.location.lower():
            continue
        if year and year.lower() not in ["all", "all years"] and year.lower() not in (evt.year or "").lower() and year.lower() not in str(evt.start_time.year):
            continue
        if month and evt.start_time.month != month:
            continue
        if search:
            q = search.lower()
            if not (q in evt.title.lower() or q in evt.description.lower() or q in evt.location.lower() or (evt.hall and q in evt.hall.lower())):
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
