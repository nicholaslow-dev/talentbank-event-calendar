import json
import os
from datetime import datetime
from typing import List, Dict, Optional

DATA_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "data")
NOTIFICATIONS_FILE = os.path.join(DATA_DIR, "notifications.json")


def ensure_notifications_file():
    os.makedirs(DATA_DIR, exist_ok=True)
    if not os.path.exists(NOTIFICATIONS_FILE) or os.path.getsize(NOTIFICATIONS_FILE) == 0:
        with open(NOTIFICATIONS_FILE, "w") as f:
            json.dump([], f, indent=2)


def get_all_notifications() -> List[Dict]:
    ensure_notifications_file()
    try:
        with open(NOTIFICATIONS_FILE, "r") as f:
            return json.load(f)
    except Exception:
        return []


def save_notification(notification: Dict):
    ensure_notifications_file()
    all_nots = get_all_notifications()
    all_nots.append(notification)
    with open(NOTIFICATIONS_FILE, "w") as f:
        json.dump(all_nots, f, indent=2)


def send_schedule_clash_email(
    candidate_name: str,
    candidate_email: str,
    target_event_title: str,
    target_event_time: str,
    target_event_location: str,
    conflicting_event_title: str,
    conflicting_event_time: str,
    conflicting_event_location: str
) -> Dict:
    """
    Simulates sending a Schedule Conflict Alert Email to candidate and logs it into data/notifications.json.
    """
    now = datetime.now()
    subject = f"⚠️ Schedule Conflict Alert: Double Booking for {target_event_title}"
    body = f"""Dear {candidate_name},

We detected a schedule conflict with your recent Talentbank event registration.

📌 NEW REGISTRATION:
• Event: {target_event_title}
• Date & Time: {target_event_time}
• Location: {target_event_location}

⚠️ CONFLICTING EVENT ALREADY ON YOUR CALENDAR:
• Event: {conflicting_event_title}
• Date & Time: {conflicting_event_time}
• Location: {conflicting_event_location}

Both events overlap on your schedule. Please review your travel arrangements and event choices.

Best regards,
Talentbank Events Team
support@talentbankgroup.com
"""

    notification = {
        "id": f"notif-{now.strftime('%Y%m%d%H%M%S')}-{os.urandom(2).hex()}",
        "type": "SCHEDULE_CLASH_ALERT",
        "recipient_name": candidate_name,
        "recipient_email": candidate_email,
        "subject": subject,
        "body": body,
        "target_event": target_event_title,
        "conflicting_event": conflicting_event_title,
        "sent_at": now.isoformat(),
        "status": "DELIVERED"
    }

    save_notification(notification)
    print(f"📧 [EMAIL DISPATCHED] {subject} -> {candidate_email}")
    return notification


def send_waitlist_confirmation_email(
    candidate_name: str,
    candidate_email: str,
    event_title: str,
    event_time: str,
    event_location: str,
    queue_position: int
) -> Dict:
    now = datetime.now()
    subject = f"📌 Waitlist Confirmation: Position #{queue_position} for {event_title}"
    body = f"""Dear {candidate_name},

Thank you for joining the waitlist for {event_title}.

📌 WAITLIST DETAILS:
• Event: {event_title}
• Date & Time: {event_time}
• Location: {event_location}
• Your Waitlist Queue Position: #{queue_position}

As soon as additional capacity is released or an attendee cancels, your ticket will be automatically PROMOTED to CONFIRMED status and you will receive instant email notification!

Best regards,
Talentbank Events Team
support@talentbankgroup.com
"""

    notification = {
        "id": f"notif-wlconf-{now.strftime('%Y%m%d%H%M%S')}-{os.urandom(2).hex()}",
        "type": "WAITLIST_CONFIRMATION",
        "recipient_name": candidate_name,
        "recipient_email": candidate_email,
        "subject": subject,
        "body": body,
        "target_event": event_title,
        "sent_at": now.isoformat(),
        "status": "DELIVERED"
    }

    save_notification(notification)
    print(f"📧 [WAITLIST EMAIL DISPATCHED] {subject} -> {candidate_email}")
    return notification


def send_waitlist_promotion_email(
    candidate_name: str,
    candidate_email: str,
    ticket_id: str,
    event_title: str,
    event_time: str,
    event_location: str
) -> Dict:
    now = datetime.now()
    subject = f"🎉 Great News! Your Spot for {event_title} is CONFIRMED!"
    body = f"""Dear {candidate_name},

Great news! Additional capacity has opened up for {event_title}.

Your entry pass has been automatically PROMOTED from the waitlist to CONFIRMED!

📌 CONFIRMED PASS DETAILS:
• Event: {event_title}
• Official Ticket ID: #{ticket_id}
• Date & Time: {event_time}
• Location: {event_location}

We look forward to seeing you at the fair!

Best regards,
Talentbank Events Team
support@talentbankgroup.com
"""

    notification = {
        "id": f"notif-prom-{now.strftime('%Y%m%d%H%M%S')}-{os.urandom(2).hex()}",
        "type": "WAITLIST_AUTO_PROMOTION",
        "recipient_name": candidate_name,
        "recipient_email": candidate_email,
        "subject": subject,
        "body": body,
        "target_event": event_title,
        "sent_at": now.isoformat(),
        "status": "DELIVERED"
    }

    save_notification(notification)
    print(f"🎉 [PROMOTION EMAIL DISPATCHED] {subject} -> {candidate_email}")
    return notification


def send_event_cancellation_email(
    candidate_name: str,
    candidate_email: str,
    event_title: str,
    event_time: str,
    event_location: str
) -> Dict:
    now = datetime.now()
    subject = f"🚨 Event Cancellation Notice: {event_title}"
    body = f"""Dear {candidate_name},

We regret to inform you that {event_title} scheduled for {event_time} at {event_location} has been CANCELLED.

📌 CANCELLED EVENT DETAILS:
• Event: {event_title}
• Original Date & Time: {event_time}
• Venue: {event_location}

We sincerely apologize for any inconvenience caused to your career planning and schedule. Please stay tuned to our portal for alternative upcoming career fairs.

Best regards,
Talentbank Events Team
support@talentbankgroup.com
"""

    notification = {
        "id": f"notif-cancel-{now.strftime('%Y%m%d%H%M%S')}-{os.urandom(2).hex()}",
        "type": "EVENT_CANCELLATION",
        "recipient_name": candidate_name,
        "recipient_email": candidate_email,
        "subject": subject,
        "body": body,
        "target_event": event_title,
        "sent_at": now.isoformat(),
        "status": "DELIVERED"
    }

    save_notification(notification)
    print(f"🚨 [CANCELLATION EMAIL DISPATCHED] {subject} -> {candidate_email}")
    return notification


def send_event_reactivation_email(
    candidate_name: str,
    candidate_email: str,
    event_title: str,
    event_time: str,
    event_location: str
) -> Dict:
    now = datetime.now()
    subject = f"🟢 Great News! {event_title} is BACK ON!"
    body = f"""Dear {candidate_name},

Great news! {event_title} scheduled for {event_time} at {event_location} has been REACTIVATED and is back on schedule!

📌 EVENT REACTIVATION DETAILS:
• Event: {event_title}
• Date & Time: {event_time}
• Venue: {event_location}

Your entry pass is active once again. We look forward to seeing you at the fair!

Best regards,
Talentbank Events Team
support@talentbankgroup.com
"""

    notification = {
        "id": f"notif-react-{now.strftime('%Y%m%d%H%M%S')}-{os.urandom(2).hex()}",
        "type": "EVENT_REACTIVATION",
        "recipient_name": candidate_name,
        "recipient_email": candidate_email,
        "subject": subject,
        "body": body,
        "target_event": event_title,
        "sent_at": now.isoformat(),
        "status": "DELIVERED"
    }

    save_notification(notification)
    print(f"🟢 [REACTIVATION EMAIL DISPATCHED] {subject} -> {candidate_email}")
    return notification
