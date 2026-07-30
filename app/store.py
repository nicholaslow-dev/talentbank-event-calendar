import json
import os
import uuid
from enum import Enum
from datetime import datetime, timedelta
from typing import List, Optional, Dict
from app.schemas import Event, EventCreate, EventUpdate, EventStatus, EventCategory, Registration, RegistrationCreate, RegistrationType
from app import notifications

DATA_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "data")
EVENTS_FILE = os.path.join(DATA_DIR, "events.json")
REGISTRATIONS_FILE = os.path.join(DATA_DIR, "registrations.json")


def ensure_data_dir():
    os.makedirs(DATA_DIR, exist_ok=True)


def seed_initial_events() -> List[Dict]:
    now = datetime.now()
    # Create realistic events across 2026
    return [
        {
            "id": "tb-evt-001",
            "title": "Talentbank Graduate Choice Fair 2026",
            "description": "Malaysia's largest graduate career fair featuring 100+ top employers across Tech, Banking, Consulting, and Engineering.",
            "category": EventCategory.CAREER_FAIR.value,
            "track": "Graduate Choice",
            "location": "Sunway Pyramid Convention Centre",
            "hall": "Hall 1 & 2",
            "start_time": (now + timedelta(days=5)).replace(hour=10, minute=0, second=0).isoformat(),
            "end_time": (now + timedelta(days=5)).replace(hour=18, minute=0, second=0).isoformat(),
            "capacity_booths": 40,
            "capacity_tickets": 1000,
            "booked_booths": 32,
            "registered_tickets": 780,
            "status": EventStatus.ACTIVE.value,
            "banner_url": "https://images.unsplash.com/photo-1540575467063-178a50c2df87?w=1200&q=80",
            "featured": True,
            "created_at": now.isoformat(),
            "updated_at": now.isoformat()
        },
        {
            "id": "tb-evt-002",
            "title": "Malaysia Tech & AI Career Expo 2026",
            "description": "Exclusive hiring expo dedicated to Artificial Intelligence, Software Engineering, Cybersecurity, and Cloud Computing talent.",
            "category": EventCategory.CAREER_FAIR.value,
            "track": "Tech & AI",
            "location": "Mid Valley Exhibition Centre",
            "hall": "Hall A",
            "start_time": (now + timedelta(days=15)).replace(hour=9, minute=30, second=0).isoformat(),
            "end_time": (now + timedelta(days=15)).replace(hour=17, minute=30, second=0).isoformat(),
            "capacity_booths": 30,
            "capacity_tickets": 600,
            "booked_booths": 28,
            "registered_tickets": 590,
            "status": EventStatus.ACTIVE.value,
            "banner_url": "https://images.unsplash.com/photo-1515187029135-18ee286d815b?w=1200&q=80",
            "featured": True,
            "created_at": now.isoformat(),
            "updated_at": now.isoformat()
        },
        {
            "id": "tb-evt-003",
            "title": "Penang Semiconductor & Digital Expo 2026",
            "description": "Connecting Northern Malaysia semiconductor giants and digital startups with engineering and science graduates.",
            "category": EventCategory.CAREER_FAIR.value,
            "track": "Engineering & Tech",
            "location": "Setia SPICE Arena",
            "hall": "Grand Ballroom",
            "start_time": (now + timedelta(days=25)).replace(hour=10, minute=0, second=0).isoformat(),
            "end_time": (now + timedelta(days=25)).replace(hour=17, minute=0, second=0).isoformat(),
            "capacity_booths": 35,
            "capacity_tickets": 800,
            "booked_booths": 35,
            "registered_tickets": 800,
            "status": EventStatus.FULLY_BOOKED.value,
            "banner_url": "https://images.unsplash.com/photo-1511578314322-379afb476865?w=1200&q=80",
            "featured": False,
            "created_at": now.isoformat(),
            "updated_at": now.isoformat()
        },
        {
            "id": "tb-evt-004",
            "title": "Johor Sustainable Tech & Finance Summit 2026",
            "description": "Southern region career summit bringing together Green Energy, Fintech, and Supply Chain career opportunities.",
            "category": EventCategory.NETWORKING.value,
            "track": "Finance & Business",
            "location": "Persada Johor International Convention Centre",
            "hall": "Convention Hall 1",
            "start_time": (now + timedelta(days=35)).replace(hour=9, minute=0, second=0).isoformat(),
            "end_time": (now + timedelta(days=35)).replace(hour=16, minute=30, second=0).isoformat(),
            "capacity_booths": 25,
            "capacity_tickets": 400,
            "booked_booths": 12,
            "registered_tickets": 150,
            "status": EventStatus.ACTIVE.value,
            "banner_url": "https://images.unsplash.com/photo-1475721027785-f74eccf877e2?w=1200&q=80",
            "featured": False,
            "created_at": now.isoformat(),
            "updated_at": now.isoformat()
        },
        {
            "id": "tb-evt-005",
            "title": "UTM Campus Engineering Career Day 2026",
            "description": "On-campus recruitment day tailored for Universiti Teknologi Malaysia (UTM) undergraduate and postgraduate students.",
            "category": EventCategory.CAMPUS_EXPO.value,
            "track": "Campus Fairs",
            "location": "UTM Skudai",
            "hall": "Dewan Sultan Iskandar",
            "start_time": (now + timedelta(days=45)).replace(hour=10, minute=0, second=0).isoformat(),
            "end_time": (now + timedelta(days=45)).replace(hour=17, minute=0, second=0).isoformat(),
            "capacity_booths": 20,
            "capacity_tickets": 500,
            "booked_booths": 8,
            "registered_tickets": 90,
            "status": EventStatus.ACTIVE.value,
            "banner_url": "https://images.unsplash.com/photo-1523240795612-9a054b0db644?w=1200&q=80",
            "featured": False,
            "created_at": now.isoformat(),
            "updated_at": now.isoformat()
        },
        {
            "id": "tb-evt-006",
            "title": "Talentbank Employer Branding & HR Gala 2026",
            "description": "Exclusive networking lounge and award session for Talentbank partner employers and CHROs.",
            "category": EventCategory.AWARDS_FESTIVAL.value,
            "track": "Graduate Choice",
            "location": "Mandarin Oriental Kuala Lumpur",
            "hall": "Grand Ballroom",
            "start_time": (now + timedelta(days=60)).replace(hour=18, minute=30, second=0).isoformat(),
            "end_time": (now + timedelta(days=60)).replace(hour=22, minute=0, second=0).isoformat(),
            "capacity_booths": 15,
            "capacity_tickets": 200,
            "booked_booths": 15,
            "registered_tickets": 195,
            "status": EventStatus.ACTIVE.value,
            "banner_url": "https://images.unsplash.com/photo-1511795409834-ef04bbd61622?w=1200&q=80",
            "featured": True,
            "created_at": now.isoformat(),
            "updated_at": now.isoformat()
        }
    ]


def _make_naive(dt: datetime) -> datetime:
    if dt is not None and getattr(dt, "tzinfo", None) is not None:
        return dt.replace(tzinfo=None)
    return dt


class EventStore:
    def __init__(self):
        ensure_data_dir()
        self._load_data()

    def _load_data(self):
        if not os.path.exists(EVENTS_FILE) or os.path.getsize(EVENTS_FILE) == 0:
            initial = seed_initial_events()
            with open(EVENTS_FILE, "w") as f:
                json.dump(initial, f, indent=2)
            self.events_data = initial
        else:
            with open(EVENTS_FILE, "r") as f:
                self.events_data = json.load(f)

        if not os.path.exists(REGISTRATIONS_FILE) or os.path.getsize(REGISTRATIONS_FILE) == 0:
            with open(REGISTRATIONS_FILE, "w") as f:
                json.dump([], f, indent=2)
            self.registrations_data = []
        else:
            with open(REGISTRATIONS_FILE, "r") as f:
                self.registrations_data = json.load(f)

    def _save_events(self):
        with open(EVENTS_FILE, "w") as f:
            json.dump(self.events_data, f, indent=2)

    def _save_registrations(self):
        with open(REGISTRATIONS_FILE, "w") as f:
            json.dump(self.registrations_data, f, indent=2)

    def get_all_events(self) -> List[Event]:
        now = datetime.now()
        events = []
        modified = False
        for item in self.events_data:
            evt = Event(**item)
            end_naive = _make_naive(evt.end_time)
            if end_naive < now and evt.status in [EventStatus.ACTIVE, EventStatus.FULLY_BOOKED]:
                evt.status = EventStatus.COMPLETED
                item["status"] = EventStatus.COMPLETED.value
                modified = True
            events.append(evt)
        if modified:
            self._save_events()
        return events

    def get_event_by_id(self, event_id: str) -> Optional[Event]:
        now = datetime.now()
        for item in self.events_data:
            if item["id"] == event_id:
                evt = Event(**item)
                end_naive = _make_naive(evt.end_time)
                if end_naive < now and evt.status in [EventStatus.ACTIVE, EventStatus.FULLY_BOOKED]:
                    evt.status = EventStatus.COMPLETED
                    if item.get("status") != EventStatus.COMPLETED.value:
                        item["status"] = EventStatus.COMPLETED.value
                        self._save_events()
                return evt
        return None

    def create_event(self, event_create: EventCreate) -> Event:
        now = datetime.now()
        event_dict = event_create.model_dump()
        event_dict["id"] = f"tb-evt-{uuid.uuid4().hex[:6]}"
        event_dict["start_time"] = _make_naive(event_dict["start_time"]).isoformat()
        event_dict["end_time"] = _make_naive(event_dict["end_time"]).isoformat()
        event_dict["created_at"] = now.isoformat()
        event_dict["updated_at"] = now.isoformat()
        if isinstance(event_dict["category"], EventCategory):
            event_dict["category"] = event_dict["category"].value
        if isinstance(event_dict["status"], EventStatus):
            event_dict["status"] = event_dict["status"].value

        self.events_data.append(event_dict)
        self._save_events()
        return Event(**event_dict)

    def update_event(self, event_id: str, event_update: EventUpdate) -> Optional[Event]:
        for idx, item in enumerate(self.events_data):
            if item["id"] == event_id:
                update_data = event_update.model_dump(exclude_unset=True)
                for k, v in update_data.items():
                    if isinstance(v, datetime):
                        item[k] = _make_naive(v).isoformat()
                    elif isinstance(v, (EventStatus, EventCategory)):
                        item[k] = v.value
                    else:
                        item[k] = v
                item["updated_at"] = datetime.now().isoformat()
                self.events_data[idx] = item
                self._save_events()
                return Event(**item)
        return None

    def delete_event(self, event_id: str) -> bool:
        for idx, item in enumerate(self.events_data):
            if item["id"] == event_id:
                self.events_data.pop(idx)
                self._save_events()
                return True
        return False

    def add_registration(self, reg_create: RegistrationCreate) -> Registration:
        now = datetime.now()
        reg_dict = reg_create.model_dump()
        hex_code = uuid.uuid4().hex[:6].upper()
        reg_dict["id"] = f"reg-{hex_code.lower()}"
        reg_dict["ticket_id"] = f"TB-2026-{hex_code}"
        reg_dict["registered_at"] = now.isoformat()
        if isinstance(reg_dict["registration_type"], Enum):
            reg_dict["registration_type"] = reg_dict["registration_type"].value

        self.registrations_data.append(reg_dict)
        self._save_registrations()

        # Update registration counter on event if not waitlisted
        event = self.get_event_by_id(reg_create.event_id)
        if event and not reg_create.is_waitlist:
            reg_type_str = reg_create.registration_type.value if isinstance(reg_create.registration_type, Enum) else str(reg_create.registration_type)
            if reg_type_str.upper() == "CANDIDATE":
                new_count = event.registered_tickets + 1
                upd = EventUpdate(registered_tickets=new_count)
                if new_count >= event.capacity_tickets:
                    upd.status = EventStatus.FULLY_BOOKED
                self.update_event(event.id, upd)
            elif reg_type_str.upper() == "EMPLOYER":
                new_count = event.booked_booths + 1
                upd = EventUpdate(booked_booths=new_count)
                self.update_event(event.id, upd)

        return Registration(**reg_dict)

    def get_registrations_by_event(self, event_id: str) -> List[Registration]:
        regs = []
        for r in self.registrations_data:
            if r["event_id"] == event_id:
                regs.append(Registration(**r))
        return regs

    def process_waitlist_auto_promotion(self, event_id: str) -> List[Dict]:
        """
        Scans for waitlisted candidates for event_id. If available capacity exists (registered_tickets < capacity_tickets),
        auto-promotes candidates in FIFO order, updates event ticket count, and dispatches congratulatory email alerts.
        """
        event = self.get_event_by_id(event_id)
        if not event or event.status == EventStatus.CANCELLED:
            return []

        available_spots = event.capacity_tickets - event.registered_tickets
        if available_spots <= 0:
            return []

        # Find waitlisted registrations ordered by registered_at
        waitlisted = [
            r for r in self.registrations_data
            if r.get("event_id") == event_id and r.get("is_waitlist") is True
        ]
        waitlisted.sort(key=lambda x: x.get("registered_at", ""))

        promoted_list = []
        for reg in waitlisted[:available_spots]:
            reg["is_waitlist"] = False
            promoted_list.append(reg)

            # Increment event ticket count
            event.registered_tickets += 1
            self.update_event(event.id, EventUpdate(registered_tickets=event.registered_tickets))

            # Dispatch Congratulatory Promotion Email Alert
            time_str = event.start_time.strftime("%b %d, %Y @ %I:%M %p")
            notifications.send_waitlist_promotion_email(
                candidate_name=reg.get("full_name", "Valued Attendee"),
                candidate_email=reg.get("email", ""),
                ticket_id=reg.get("ticket_id", "TB-2026-CONFIRMED"),
                event_title=event.title,
                event_time=time_str,
                event_location=f"{event.location} ({event.hall})"
            )

        if promoted_list:
            self._save_registrations()

        return promoted_list


store = EventStore()
