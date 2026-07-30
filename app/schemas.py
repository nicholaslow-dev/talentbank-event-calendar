from datetime import datetime
from enum import Enum
from typing import List, Optional
from pydantic import BaseModel, Field, ConfigDict


class EventStatus(str, Enum):
    ACTIVE = "ACTIVE"
    DRAFT = "DRAFT"
    CANCELLED = "CANCELLED"
    FULLY_BOOKED = "FULLY_BOOKED"
    COMPLETED = "COMPLETED"


class EventCategory(str, Enum):
    CAREER_FAIR = "Career Fair"
    CAMPUS_EXPO = "Campus Expo"
    NETWORKING = "Employer Networking"
    AWARDS_FESTIVAL = "Awards Festival"
    VIRTUAL_FAIR = "Virtual Fair"
    SPONSORSHIP_EXPO = "Sponsorship Expo"


class EventTrack(str, Enum):
    TECH_AI = "Tech & AI"
    GRADUATE_CHOICE = "Graduate Choice"
    CREATIVE_DIGITAL_MEDIA = "Creative & Digital Media"
    ENGINEERING_TECH = "Engineering & Tech"
    FINANCE_BUSINESS = "Finance & Business"
    ACCOUNTING_AUDIT = "Accounting & Audit"
    BANKING_FINANCIAL = "Banking & Financial Services"
    MEDICAL_LIFE_SCIENCES = "Medical & Life Sciences"
    MANAGEMENT_MARKETING = "Management & Marketing"
    HUMAN_RESOURCE = "Human Resource"
    SEMICONDUCTOR_DIGITAL = "Semiconductor & Digital"
    SUSTAINABLE_TECH = "Sustainable Tech & Energy"
    CAMPUS_FAIRS = "Campus Fairs"
    GENERAL_RECRUITMENT = "General Recruitment"
    SPONSORSHIP_EMPLOYER_BRANDING = "Sponsorship & Employer Branding"
    VIRTUAL_RECRUITMENT = "Virtual Recruitment"


class RegistrationType(str, Enum):
    CANDIDATE = "CANDIDATE"
    EMPLOYER = "EMPLOYER"


class EventBase(BaseModel):
    title: str = Field(..., json_schema_extra={"example": "Talentbank Graduate Choice Fair 2026"})
    description: str = Field(..., json_schema_extra={"example": "Malaysia's premier graduate career fair featuring top employers."})
    category: EventCategory = Field(default=EventCategory.CAREER_FAIR)
    track: str = Field(default="Tech & AI", json_schema_extra={"example": "Tech & AI"})
    year: Optional[str] = Field(default="2026", json_schema_extra={"example": "2026"})
    state: Optional[str] = Field(default="Kuala Lumpur", json_schema_extra={"example": "Kuala Lumpur"})
    fields: Optional[List[str]] = Field(default_factory=list)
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
    year: Optional[str] = None
    state: Optional[str] = None
    fields: Optional[List[str]] = None
    location: Optional[str] = None
    hall: Optional[str] = None
    start_time: Optional[datetime] = None
    end_time: Optional[datetime] = None
    capacity_booths: Optional[int] = None
    capacity_tickets: Optional[int] = None
    booked_booths: Optional[int] = None
    registered_tickets: Optional[int] = None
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
    phone_number: Optional[str] = None
    age: Optional[str] = None
    profile_type: Optional[str] = None
    field_of_study: Optional[str] = None
    experience_level: Optional[str] = None
    arrival_time: Optional[str] = None
    linkedin_url: Optional[str] = None
    source: Optional[str] = None
    organization_or_university: Optional[str] = None
    is_waitlist: Optional[bool] = False


class Registration(RegistrationCreate):
    id: str
    ticket_id: str
    registered_at: datetime
    has_clash_warning: Optional[bool] = False
    clash_warning_msg: Optional[str] = None
    clash_conflicting_event_title: Optional[str] = None


class CandidateClashCheckRequest(BaseModel):
    event_id: str
    email: Optional[str] = None
    phone_number: Optional[str] = None


class CandidateClashCheckResult(BaseModel):
    has_clash: bool
    message: Optional[str] = None
    conflicting_event_title: Optional[str] = None
    conflicting_event_time: Optional[str] = None
    conflicting_event_location: Optional[str] = None


class ClashCheckRequest(BaseModel):
    event_id: Optional[str] = None
    location: str
    hall: str
    start_time: datetime
    end_time: datetime


class ClashCheckResult(BaseModel):
    has_clash: bool
    is_hard_clash: bool = False
    has_same_date_warning: bool = False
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
