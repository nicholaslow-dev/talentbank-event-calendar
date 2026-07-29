from datetime import datetime, timedelta
from typing import List, Optional, Tuple
from app.schemas import Event, EventStatus, ClashCheckResult, RegistrationType


def check_event_overlap(
    start1: datetime, end1: datetime, start2: datetime, end2: datetime
) -> bool:
    """Returns True if [start1, end1) overlaps with [start2, end2)"""
    return max(start1, start2) < min(end1, end2)


class SchedulerEngine:
    @staticmethod
    def detect_clash(
        location: str,
        hall: str,
        start_time: datetime,
        end_time: datetime,
        all_events: List[Event],
        ignore_event_id: Optional[str] = None
    ) -> ClashCheckResult:
        """
        Detects if an event overlaps in physical location and hall with any existing active event.
        Returns ClashCheckResult with conflicting events and suggested alternative time.
        """
        conflicts: List[Event] = []
        loc_clean = location.strip().lower()
        hall_clean = hall.strip().lower()

        for event in all_events:
            if ignore_event_id and event.id == ignore_event_id:
                continue
            if event.status in [EventStatus.CANCELLED, EventStatus.DRAFT]:
                continue

            # Compare venue & hall
            if (
                event.location.strip().lower() == loc_clean
                and event.hall.strip().lower() == hall_clean
            ):
                if check_event_overlap(start_time, end_time, event.start_time, event.end_time):
                    conflicts.append(event)

        if not conflicts:
            return ClashCheckResult(
                has_clash=False,
                conflicting_events=[],
                message="No schedule or venue clashes detected. Event slot is clear!"
            )

        # Calculate a suggested alternative time (e.g., next day same time or 2 hours after latest end time)
        latest_end = max(c.end_time for c in conflicts)
        duration = end_time - start_time
        suggested_start = latest_end + timedelta(hours=1)
        suggested_end = suggested_start + duration

        conflict_names = ", ".join([f"'{c.title}'" for c in conflicts])
        message = (
            f"⚠️ Venue Conflict Detected! Location '{location}' ({hall}) is already booked during this time by {conflict_names}."
        )

        return ClashCheckResult(
            has_clash=True,
            conflicting_events=conflicts,
            message=message,
            suggested_alternative_time=suggested_start
        )

    @staticmethod
    def validate_capacity_for_registration(
        event: Event, reg_type: RegistrationType
    ) -> Tuple[bool, str]:
        """
        Checks whether an event has remaining capacity for candidates or employers.
        """
        if event.status == EventStatus.CANCELLED:
            return False, "This event has been cancelled."

        if event.status == EventStatus.DRAFT:
            return False, "This event is in draft mode and not yet open for registration."

        if reg_type == RegistrationType.CANDIDATE:
            if event.registered_tickets >= event.capacity_tickets:
                return False, f"Candidate tickets are fully booked ({event.registered_tickets}/{event.capacity_tickets}). You have been added to the waitlist!"
        elif reg_type == RegistrationType.EMPLOYER:
            if event.booked_booths >= event.capacity_booths:
                return False, f"Employer booths are fully booked ({event.booked_booths}/{event.capacity_booths}). Please contact Talentbank events team for sponsorship options."

        return True, "Registration permitted."


scheduler_engine = SchedulerEngine()
