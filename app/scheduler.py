from datetime import datetime, timedelta
from typing import List, Optional, Tuple, Dict
from app.schemas import Event, EventStatus, ClashCheckResult, RegistrationType


def _make_naive(dt: datetime) -> datetime:
    if dt is not None and getattr(dt, "tzinfo", None) is not None:
        return dt.replace(tzinfo=None)
    return dt


def check_event_overlap(
    start1: datetime, end1: datetime, start2: datetime, end2: datetime
) -> bool:
    """Returns True if [start1, end1) overlaps with [start2, end2)"""
    s1, e1 = _make_naive(start1), _make_naive(end1)
    s2, e2 = _make_naive(start2), _make_naive(end2)
    return max(s1, s2) < min(e1, e2)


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
        hard_conflicts: List[Event] = []
        same_date_events: List[Event] = []

        loc_clean = location.strip().lower()
        hall_clean = hall.strip().lower()
        st_naive = _make_naive(start_time)
        et_naive = _make_naive(end_time)
        target_date = st_naive.date()

        for event in all_events:
            if ignore_event_id and event.id == ignore_event_id:
                continue
            if event.status in [EventStatus.CANCELLED]:
                continue

            evt_start = _make_naive(event.start_time)
            evt_end = _make_naive(event.end_time)

            # 1. Hard venue & hall overlap
            if (
                event.location.strip().lower() == loc_clean
                and event.hall.strip().lower() == hall_clean
            ):
                if check_event_overlap(st_naive, et_naive, evt_start, evt_end):
                    hard_conflicts.append(event)

            # 2. Same Date Event Warning (Schedule Risk)
            if evt_start.date() == target_date:
                same_date_events.append(event)

        if hard_conflicts:
            latest_end = max(_make_naive(c.end_time) for c in hard_conflicts)
            suggested_start = latest_end + timedelta(hours=1)
            conflict_names = ", ".join([f"'{c.title}'" for c in hard_conflicts])
            message = (
                f"🚨 HARD VENUE CLASH: Location '{location}' ({hall}) is already booked during this time by {conflict_names}!"
            )
            return ClashCheckResult(
                has_clash=True,
                is_hard_clash=True,
                has_same_date_warning=False,
                conflicting_events=hard_conflicts,
                message=message,
                suggested_alternative_time=suggested_start
            )

        if same_date_events:
            event_titles = ", ".join([f"'{e.title}'" for e in same_date_events])
            date_str = target_date.strftime("%b %d, %Y")
            message = (
                f"⚠️ SAME-DATE SCHEDULE WARNING: {len(same_date_events)} existing event(s) ({event_titles}) share this date ({date_str})."
            )
            return ClashCheckResult(
                has_clash=False,
                is_hard_clash=False,
                has_same_date_warning=True,
                conflicting_events=same_date_events,
                message=message
            )

        return ClashCheckResult(
            has_clash=False,
            is_hard_clash=False,
            has_same_date_warning=False,
            conflicting_events=[],
            message="No schedule or venue clashes detected. Event slot is clear!"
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

    @staticmethod
    def detect_candidate_double_booking(
        target_event: Event,
        email: Optional[str],
        phone_number: Optional[str],
        all_events: List[Event],
        all_registrations: List[Dict]
    ) -> Tuple[bool, Optional[Event], Optional[str]]:
        """
        Detects if candidate (matched via email or phone) is already registered for an overlapping active event.
        """
        if not email and not phone_number:
            return False, None, None

        em_clean = email.strip().lower() if email else ""
        ph_clean = phone_number.strip().replace(" ", "").replace("-", "") if phone_number else ""

        event_map = {e.id: e for e in all_events}

        for r in all_registrations:
            if r.get("event_id") == target_event.id:
                continue

            r_email = (r.get("email") or "").strip().lower()
            r_phone = (r.get("phone_number") or "").strip().replace(" ", "").replace("-", "")

            email_match = bool(em_clean and r_email and em_clean == r_email)
            phone_match = bool(ph_clean and r_phone and ph_clean == r_phone)

            if email_match or phone_match:
                existing_evt = event_map.get(r.get("event_id"))
                if not existing_evt or existing_evt.status == EventStatus.CANCELLED:
                    continue

                if check_event_overlap(
                    target_event.start_time, target_event.end_time,
                    existing_evt.start_time, existing_evt.end_time
                ):
                    time_str = existing_evt.start_time.strftime("%b %d, %Y @ %I:%M %p")
                    msg = f"⚠️ Schedule Conflict Detected: You are already attending \"{existing_evt.title}\" ({existing_evt.location}) on {time_str}."
                    return True, existing_evt, msg

        return False, None, None


scheduler_engine = SchedulerEngine()
