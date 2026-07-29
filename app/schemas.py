from datetime import datetime
from enum import Enum
from typing import List, Optional
from pydantic import BaseModel, Field, ConfigDict


class EventStatus(str, Enum):
    ACTIVE = "ACTIVE"
    DRAFT = "DRAFT"
    RESCHEDULED = "RESCHEDULED"
    CANCELLED = "CANCELLED"
    FULLY_BOOKED = "FULLY_BOOKED"


class EventCategory(str, Enum):
    CAREER_FAIR = "Career Fair"
    CAMPUS_EXPO = "Campus Expo"
    NETWORKING = "Employer Networking"
    AWARDS_FESTIVAL = "Awards Festival"


class RegistrationType(str, Enum):
    CANDIDATE = "CANDIDATE"
    EMPLOYER = "EMPLOYER"


class EventBase(BaseModel):
    title: str = Field(..., json_schema_extra={"example": "Talentbank Graduate Choice Fair 2026"})
    description: str = Field(..., json_schema_extra={"example": "Malaysia's premier graduate career fair featuring top employers."})
    category: EventCategory = Field(default=EventCategory.CAREER_FAIR)
    track: str = Field(default="Tech & AI", json_schema_extra={"example": "Tech & AI"})
    location: str = Field(..., json_schema_extra={"example": "Sunway Pyramid Convention Centre"})
    hall: str = Field(default="Hall A & B", json_schema_extra={"example": "Hall A"})
    start_time: datetime
    end_time: datetime
    capacity_booths: int = Field(default=30, ge=1)
    capacity_tickets: int = Field(default=500, ge=1)
    booked_booths: int = Field(default=0, ge=0)
    registered_tickets: int = Field(default=0, ge=0)
    status: EventStatus = Field(default=EventStatus.ACTIVE)
    banner_url: Optional[str] = None
    featured: bool = Field(default=False)


class EventCreate(EventBase):
    pass


class EventUpdate(BaseModel):
    title: Optional[str] = None
    description: Optional[str] = None
    category: Optional[EventCategory] = None
    track: Optional[str] = None
    location: Optional[str] = None
    hall: Optional[str] = None
    start_time: Optional[datetime] = None
    end_time: Optional[datetime] = None
    capacity_booths: Optional[int] = None
    capacity_tickets: Optional[int] = None
    status: Optional[EventStatus] = None
    banner_url: Optional[str] = None
    featured: Optional[bool] = None


class Event(EventBase):
    id: str
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)


class RegistrationCreate(BaseModel):
    event_id: str
    full_name: str
    email: str
    registration_type: RegistrationType
    organization_or_university: Optional[str] = None


class Registration(RegistrationCreate):
    id: str
    registered_at: datetime


class ClashCheckRequest(BaseModel):
    event_id: Optional[str] = None
    location: str
    hall: str
    start_time: datetime
    end_time: datetime


class ClashCheckResult(BaseModel):
    has_clash: bool
    conflicting_events: List[Event] = []
    message: str
    suggested_alternative_time: Optional[datetime] = None


class AICommandRequest(BaseModel):
    command: str = Field(..., json_schema_extra={"example": "Move Penang Fair to Oct 15 at 10 AM in Hall A"})


class AICommandResponse(BaseModel):
    success: bool
    action: str
    message: str
    affected_event: Optional[Event] = None
    clash_warning: Optional[ClashCheckResult] = None
