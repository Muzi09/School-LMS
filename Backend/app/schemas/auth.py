from datetime import date, datetime
from uuid import UUID
from pydantic import BaseModel, ConfigDict, EmailStr, Field

from app.models.enums import UserRole


class LoginRequest(BaseModel):
    email: EmailStr = Field(..., description="User email address")
    password: str = Field(..., min_length=1, max_length=72, description="User plaintext password")


class ChangePasswordRequest(BaseModel):
    current_password: str = Field(..., min_length=1, max_length=72, description="Current account password")
    new_password: str = Field(..., min_length=8, max_length=72, description="New password (8-72 characters)")
    confirm_password: str = Field(..., min_length=8, max_length=72, description="Confirmation of new password")


class ProfileWingItem(BaseModel):
    id: UUID
    name: str
    classes: list[str] = Field(default_factory=list)


class PrincipalClassItem(BaseModel):
    id: UUID
    name: str
    sections: list[str] = Field(default_factory=list)


class PrincipalWingItem(BaseModel):
    id: UUID
    name: str
    classes: list[PrincipalClassItem] = Field(default_factory=list)


class WorkingShiftItem(BaseModel):
    start_time: str
    end_time: str


class StaffProfileDetails(BaseModel):
    staff_id: str
    gender: int
    gender_label: str
    date_of_birth: date
    designation: str
    tag: str
    department: str | None = None
    is_academic: bool
    is_non_academic: bool
    role_classification: str
    wings: list[ProfileWingItem] = Field(default_factory=list)
    working_shifts: list[WorkingShiftItem] = Field(default_factory=list)
    status: str
    activated_at: datetime | None = None


class PrincipalSchoolDetails(BaseModel):
    school_id: UUID
    school_name: str
    school_code: str
    school_email: str | None = None
    school_phone: str | None = None
    address: str | None = None
    primary_color: str | None = None
    emblem_url: str | None = None
    setup_completed: bool
    wings: list[PrincipalWingItem] = Field(default_factory=list)
    total_classes: int = 0
    total_sections: int = 0
    total_subjects: int = 0
    total_houses: int = 0


class AuthUserResponse(BaseModel):
    id: UUID
    first_name: str
    last_name: str
    email: str | None = None
    login_mobile: str
    role: UserRole
    is_active: bool
    school_setup_completed: bool
    school_id: UUID | None = None
    school_name: str | None = None
    school_primary_color: str | None = None
    school_emblem_url: str | None = None
    permissions: list[str] = Field(default_factory=list)

    model_config = ConfigDict(from_attributes=True)


class MyProfileResponse(BaseModel):
    id: UUID
    first_name: str
    last_name: str
    full_name: str
    designation: str
    email: str | None = None
    login_mobile: str
    role: UserRole
    is_active: bool
    school_setup_completed: bool
    school_id: UUID | None = None
    school_name: str | None = None
    school_primary_color: str | None = None
    school_emblem_url: str | None = None
    created_at: datetime
    staff_details: StaffProfileDetails | None = None
    principal_details: PrincipalSchoolDetails | None = None


class TokenResponse(BaseModel):
    expires_in: int | None = None
    access_token: str | None = None
    token_type: str = "bearer"
    user: AuthUserResponse
