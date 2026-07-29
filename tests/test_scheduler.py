from datetime import datetime, timedelta
import pytest
from app.schemas import Event, EventStatus, EventCategory, RegistrationType, EventCreate
from app.scheduler import scheduler_engine
from app.ai_assistant import ai_assistant
from app.store import store


def create_sample_event(
    id: str,
    location: str = "Sunway Pyramid Convention Centre",
    hall: str = "Hall A",
    days_offset: int = 5,
    status: EventStatus = EventStatus.ACTIVE,
    booths: int = 30,
    tickets: int = 500,
    booked_booths: int = 0,
    registered_tickets: int = 0
) -> Event:
    now = datetime.now()
    start = (now + timedelta(days=days_offset)).replace(hour=10, minute=0, second=0, microsecond=0)
    end = start + timedelta(hours=8)
    return Event(
        id=id,
        title=f"Sample Event {id}",
        description="Sample Description",
        category=EventCategory.CAREER_FAIR,
        track="Tech & AI",
        location=location,
        hall=hall,
        start_time=start,
        end_time=end,
        capacity_booths=booths,
        capacity_tickets=tickets,
        booked_booths=booked_booths,
        registered_tickets=registered_tickets,
        status=status,
        created_at=now,
        updated_at=now
    )


def test_clash_detection_same_venue_and_hall_overlap():
    e1 = create_sample_event("e1", days_offset=5, hall="Hall A")
    
    # Check overlapping time window at same location and hall
    clash_result = scheduler_engine.detect_clash(
        location="Sunway Pyramid Convention Centre",
        hall="Hall A",
        start_time=e1.start_time + timedelta(hours=2),
        end_time=e1.end_time + timedelta(hours=2),
        all_events=[e1]
    )
    
    assert clash_result.has_clash is True
    assert len(clash_result.conflicting_events) == 1
    assert clash_result.conflicting_events[0].id == "e1"
    assert clash_result.suggested_alternative_time is not None


def test_no_clash_for_different_halls():
    e1 = create_sample_event("e1", days_offset=5, hall="Hall A")
    
    # Same location & time but different hall (Hall B)
    clash_result = scheduler_engine.detect_clash(
        location="Sunway Pyramid Convention Centre",
        hall="Hall B",
        start_time=e1.start_time,
        end_time=e1.end_time,
        all_events=[e1]
    )
    
    assert clash_result.has_clash is False


def test_capacity_validation_candidate_limits():
    e1 = create_sample_event("e1", tickets=100, registered_tickets=100)
    allowed, msg = scheduler_engine.validate_capacity_for_registration(e1, RegistrationType.CANDIDATE)
    
    assert allowed is False
    assert "fully booked" in msg.lower()


def test_capacity_validation_employer_limits():
    e1 = create_sample_event("e1", booths=10, booked_booths=10)
    allowed, msg = scheduler_engine.validate_capacity_for_registration(e1, RegistrationType.EMPLOYER)
    
    assert allowed is False
    assert "fully booked" in msg.lower()


def test_ai_assistant_reschedule_parsing():
    resp = ai_assistant.process_command("Move Talentbank Graduate Choice Fair to 2026-11-15 10:00")
    assert resp.success is True
    assert resp.action == "RESCHEDULE_EVENT"
    assert resp.affected_event is not None


def test_ai_assistant_cancel_parsing():
    resp = ai_assistant.process_command("Cancel Johor Sustainable Tech Summit")
    assert resp.success is True
    assert resp.action == "CANCEL_EVENT"
    assert resp.affected_event.status == EventStatus.CANCELLED
