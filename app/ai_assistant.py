import re
from datetime import datetime, timedelta
from typing import Optional, List
from app.schemas import (
    AICommandResponse, Event, EventCreate, EventUpdate, EventStatus, EventCategory
)
from app.store import store
from app.scheduler import scheduler_engine


class AIAssistant:
    def process_command(self, command: str) -> AICommandResponse:
        cmd_lower = command.lower().strip()

        # 1. Action: Cancel Event
        if "cancel" in cmd_lower or "drop" in cmd_lower:
            return self._handle_cancel(cmd_lower, command)

        # 2. Action: Move / Reschedule / Shift Event
        elif any(k in cmd_lower for k in ["move", "reschedule", "shift", "postpone", "change date"]):
            return self._handle_reschedule(cmd_lower, command)

        # 3. Action: Create / Add New Event
        elif any(k in cmd_lower for k in ["create", "add", "new fair", "schedule new"]):
            return self._handle_create(cmd_lower, command)

        # 4. Action: Check Clash / Check Conflicts
        elif any(k in cmd_lower for k in ["check clash", "check conflict", "venue clash"]):
            return self._handle_check_clash(cmd_lower, command)

        # 5. Action: Update Status (e.g., mark fully booked, activate, draft)
        elif any(k in cmd_lower for k in ["set status", "mark as", "make active", "fully booked"]):
            return self._handle_status_update(cmd_lower, command)

        # Fallback / General Query
        else:
            return AICommandResponse(
                success=False,
                action="UNKNOWN",
                message=f"I couldn't recognize a specific action in '{command}'. Try commands like: "
                        f"'Move Penang Expo to 2026-10-15 10:00', 'Cancel Johor Summit', or 'Add new fair KL Tech Day on 2026-11-01 at 09:00'."
            )

    def _find_matching_event(self, text: str) -> Optional[Event]:
        all_events = store.get_all_events()

        # Try exact title matching
        for event in all_events:
            if event.title.lower() in text:
                return event

        # Try key words match
        for event in all_events:
            words = [w for w in re.split(r'\W+', event.title.lower()) if len(w) > 3]
            if any(w in text for w in words):
                return event

        return None

    def _extract_date(self, text: str) -> Optional[datetime]:
        # Regex for YYYY-MM-DD [HH:MM]
        iso_match = re.search(r'(\d{4}-\d{2}-\d{2})(?:\s+(\d{2}:\d{2}))?', text)
        if iso_match:
            date_str = iso_match.group(1)
            time_str = iso_match.group(2) or "09:00"
            try:
                return datetime.strptime(f"{date_str} {time_str}", "%Y-%m-%d %H:%M")
            except ValueError:
                pass

        # Regex for relative dates like "next tuesday", "oct 15", "in 10 days"
        now = datetime.now()
        month_match = re.search(r'(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s+(\d{1,2})', text)
        if month_match:
            month_str = month_match.group(1)
            day = int(month_match.group(2))
            month_num = datetime.strptime(month_str, "%b").month
            year = now.year if month_num >= now.month else now.year + 1
            return datetime(year, month_num, day, 10, 0)

        return None

    def _handle_cancel(self, cmd_lower: str, original_cmd: str) -> AICommandResponse:
        event = self._find_matching_event(cmd_lower)
        if not event:
            return AICommandResponse(
                success=False,
                action="CANCEL_EVENT",
                message="Could not find an event matching your request to cancel. Please specify the event name clearly."
            )

        updated = store.update_event(event.id, EventUpdate(status=EventStatus.CANCELLED))
        return AICommandResponse(
            success=True,
            action="CANCEL_EVENT",
            message=f"Successfully cancelled event '{event.title}'. Status has been updated to CANCELLED.",
            affected_event=updated
        )

    def _handle_reschedule(self, cmd_lower: str, original_cmd: str) -> AICommandResponse:
        event = self._find_matching_event(cmd_lower)
        if not event:
            return AICommandResponse(
                success=False,
                action="RESCHEDULE_EVENT",
                message="Could not find an event matching your reschedule command."
            )

        new_start = self._extract_date(cmd_lower)
        if not new_start:
            # Default to 7 days after current start
            new_start = event.start_time + timedelta(days=7)

        duration = event.end_time - event.start_time
        new_end = new_start + duration

        # Check clash
        all_events = store.get_all_events()
        clash_result = scheduler_engine.detect_clash(
            location=event.location,
            hall=event.hall,
            start_time=new_start,
            end_time=new_end,
            all_events=all_events,
            ignore_event_id=event.id
        )

        upd = EventUpdate(
            start_time=new_start,
            end_time=new_end,
            status=EventStatus.RESCHEDULED
        )
        updated = store.update_event(event.id, upd)

        msg = f"Event '{event.title}' has been rescheduled to {new_start.strftime('%b %d, %Y at %I:%M %p')}."
        if clash_result.has_clash:
            msg += f" WARNING: {clash_result.message}"

        return AICommandResponse(
            success=True,
            action="RESCHEDULE_EVENT",
            message=msg,
            affected_event=updated,
            clash_warning=clash_result if clash_result.has_clash else None
        )

    def _handle_create(self, cmd_lower: str, original_cmd: str) -> AICommandResponse:
        new_start = self._extract_date(cmd_lower) or (datetime.now() + timedelta(days=30)).replace(hour=10, minute=0)
        new_end = new_start + timedelta(hours=8)

        # Extract title if quotes exist or fallback
        title_match = re.search(r'["\']([^"\']+)["\']', original_cmd)
        title = title_match.group(1) if title_match else "Talentbank Regional Career Day"

        # Check clash
        location = "Mid Valley Exhibition Centre"
        hall = "Hall A"
        all_events = store.get_all_events()
        clash_result = scheduler_engine.detect_clash(
            location=location,
            hall=hall,
            start_time=new_start,
            end_time=new_end,
            all_events=all_events
        )

        evt_create = EventCreate(
            title=title,
            description="AI-generated event schedule entry created by Talentbank Events Assistant.",
            category=EventCategory.CAREER_FAIR,
            track="Tech & AI",
            location=location,
            hall=hall,
            start_time=new_start,
            end_time=new_end,
            capacity_booths=25,
            capacity_tickets=500,
            status=EventStatus.ACTIVE if not clash_result.has_clash else EventStatus.DRAFT,
            banner_url="https://images.unsplash.com/photo-1540575467063-178a50c2df87?w=1200&q=80"
        )
        created = store.create_event(evt_create)

        msg = f"Created new career fair '{title}' for {new_start.strftime('%b %d, %Y')}."
        if clash_result.has_clash:
            msg += f" Saved as DRAFT due to venue conflict: {clash_result.message}"

        return AICommandResponse(
            success=True,
            action="CREATE_EVENT",
            message=msg,
            affected_event=created,
            clash_warning=clash_result if clash_result.has_clash else None
        )

    def _handle_check_clash(self, cmd_lower: str, original_cmd: str) -> AICommandResponse:
        start_time = self._extract_date(cmd_lower) or datetime.now() + timedelta(days=10)
        end_time = start_time + timedelta(hours=8)
        all_events = store.get_all_events()

        clash_result = scheduler_engine.detect_clash(
            location="Sunway Pyramid Convention Centre",
            hall="Hall 1 & 2",
            start_time=start_time,
            end_time=end_time,
            all_events=all_events
        )

        return AICommandResponse(
            success=not clash_result.has_clash,
            action="CHECK_CLASH",
            message=clash_result.message,
            clash_warning=clash_result if clash_result.has_clash else None
        )

    def _handle_status_update(self, cmd_lower: str, original_cmd: str) -> AICommandResponse:
        event = self._find_matching_event(cmd_lower)
        if not event:
            return AICommandResponse(
                success=False,
                action="UPDATE_STATUS",
                message="Could not locate target event for status update."
            )

        new_status = EventStatus.ACTIVE
        if "fully booked" in cmd_lower:
            new_status = EventStatus.FULLY_BOOKED
        elif "cancelled" in cmd_lower:
            new_status = EventStatus.CANCELLED
        elif "draft" in cmd_lower:
            new_status = EventStatus.DRAFT

        updated = store.update_event(event.id, EventUpdate(status=new_status))
        return AICommandResponse(
            success=True,
            action="UPDATE_STATUS",
            message=f"Event '{event.title}' status changed to {new_status.value}.",
            affected_event=updated
        )


ai_assistant = AIAssistant()
