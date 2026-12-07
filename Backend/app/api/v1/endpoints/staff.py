import logging
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, File, Query, Response, UploadFile, status
from pydantic import BaseModel, Field
from fastapi import HTTPException
from sqlalchemy.orm import Session

from app.api.deps import (
    get_db,
    get_user_service,
    require_any_authenticated,
    require_create_staff,
    require_delete_staff,
    require_manage_staff,
    require_principal,
    require_resend_staff_setup,
    require_school_id,
    require_update_staff,
    require_view_staff,
)
from app.core.config import settings
from app.core.exceptions import BadRequestException
from app.models.enums import UserRole
from app.models.school import School
from app.models.staff import StaffProfile
from app.models.user import User
from app.models.wing import Wing
from app.schemas.common import MessageResponse, PaginatedResponse
from app.schemas.staff import (
    BulkStaffCreationResponse,
    BulkStaffPreviewResponse,
    CreateStaffRequest,
    StaffCompleteSetupRequest,
    StaffCreationResponse,
    StaffDetailRead,
    StaffIdGenerateResponse,
    StaffResendSetupResponse,
    StaffSetupValidateResponse,
    StaffUpdate,
)
from app.schemas.user import UserStatusUpdate
from app.services.bulk_staff_service import (
    execute_bulk_import,
    school_invitation_smtp,
    generate_sample_xlsx,
    parse_and_validate_file,
)
from app.services.email_service import send_staff_invitation_email
from app.services.user_service import UserService

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/staff", tags=["Staff Management"])


class StaffAccessUpdate(BaseModel):
    timetable_level: int = Field(ge=0, le=2, strict=True)
    manage_staff: bool = Field(strict=True)
    access_version: int = Field(ge=0)


def _access_rows(db, principal):
    return db.query(User, StaffProfile).join(StaffProfile, StaffProfile.user_id == User.id).filter(
        StaffProfile.school_id == require_school_id(principal), User.role == UserRole.STAFF,
        User.deleted_at.is_(None), User.is_active.is_(True),
        StaffProfile.status.in_(("PENDING_ACTIVATION", "ACTIVE")),
    )


def _access_record(user, profile):
    return {
        "id": user.id, "name": f"{user.first_name} {user.last_name}", "staff_id": profile.roll_no,
        "timetable_level": profile.timetable_level, "manage_staff": profile.manage_staff,
        "access_version": profile.access_version, "status": profile.status,
    }


@router.get("/access")
def list_staff_access(current_user: Annotated[User, Depends(require_principal)], db: Annotated[Session, Depends(get_db)]):
    rows = _access_rows(db, current_user).order_by(User.first_name, User.last_name, User.id)
    return [_access_record(user, profile) for user, profile in rows]


@router.put("/access/{staff_id}")
def set_staff_access(staff_id: UUID, data: StaffAccessUpdate, current_user: Annotated[User, Depends(require_principal)],
                     db: Annotated[Session, Depends(get_db)]):
    row = _access_rows(db, current_user).filter(User.id == staff_id).with_for_update().first()
    if row is None:
        raise HTTPException(404, "Staff member is no longer available for access changes.")
    user, profile = row
    if data.access_version != profile.access_version:
        raise HTTPException(409, "Access changed. Reload and review the current settings.")
    profile.timetable_level = data.timetable_level
    profile.manage_staff = data.manage_staff
    profile.access_version += 1
    record = _access_record(user, profile)
    db.commit()
    logger.info("Staff access updated principal=%s staff=%s level=%s manage_staff=%s version=%s",
                current_user.id, staff_id, data.timetable_level, data.manage_staff, record["access_version"])
    return record


# ---------------------------------------------------------------------------
# Public Account Setup Endpoints (One-time token activation)
# ---------------------------------------------------------------------------


@router.get(
    "/setup/validate",
    response_model=StaffSetupValidateResponse,
    summary="Validate Staff Setup Token",
    description="Public endpoint to validate a one-time staff onboarding token.",
)
def validate_staff_setup(
    token: Annotated[str, Query(..., description="Setup token received via invitation email or link")],
    service: Annotated[UserService, Depends(get_user_service)],
):
    token_record, user = service.validate_staff_setup_token(token)
    school_name = None
    if user.staff_profile and user.staff_profile.school:
        school_name = user.staff_profile.school.name

    return StaffSetupValidateResponse(
        staff_id=user.id,
        first_name=user.first_name,
        last_name=user.last_name,
        email=user.email,
        school_name=school_name,
        is_valid=True,
        message="Setup token is valid.",
    )


@router.post(
    "/setup",
    response_model=MessageResponse,
    summary="Complete Staff Account Setup",
    description="Public endpoint: Staff member sets their password and 4-digit PIN to activate account.",
)
def complete_staff_setup(
    payload: StaffCompleteSetupRequest,
    service: Annotated[UserService, Depends(get_user_service)],
):
    service.complete_staff_setup(
        raw_token=payload.token,
        password=payload.password,
    )
    return MessageResponse(message="Staff account activated successfully! You can now log in.")


# ---------------------------------------------------------------------------
# Protected Staff Management Endpoints (RBAC Enforced)
# ---------------------------------------------------------------------------


@router.post(
    "",
    response_model=StaffCreationResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create Staff Member",
    description="Create a new Staff member in PENDING_ACTIVATION status and send or generate setup link.",
)
def create_staff(
    data: CreateStaffRequest,
    service: Annotated[UserService, Depends(get_user_service)],
    current_user: Annotated[User, Depends(require_create_staff)],
    db: Annotated[Session, Depends(get_db)],
):
    school_id = require_school_id(current_user)
    user, raw_token = service.create_staff(
        data=data,
        created_by_id=current_user.id,
        school_id=school_id,
    )

    setup_url = f"{settings.FRONTEND_URL}/login/setup?token={raw_token}"

    # Check Principal's email setup
    smtp_config = school_invitation_smtp(db, require_school_id(current_user))

    email_sent = False
    email_error = None
    email_configured = bool(smtp_config and smtp_config.smtp_host)

    if email_configured:
        school_name = "School LMS"
        if current_user.school_id:
            school = db.query(School).filter(School.id == current_user.school_id, School.deleted_at.is_(None)).first()
            if school and school.name:
                school_name = school.name

        staff_name = f"{user.first_name} {user.last_name}".strip()
        try:
            email_sent = send_staff_invitation_email(
                staff_name=staff_name,
                staff_email=user.email,
                school_name=school_name,
                raw_token=raw_token,
                smtp_config=smtp_config,
            )
        except Exception as exc:
            logger.error(f"Failed to send staff invitation email to {user.email}: {exc}")
            email_sent = False
            email_error = "Staff account created, but the setup email could not be sent. You can share or resend the setup link manually."

    if email_sent:
        message = "Staff member created successfully. Account setup invitation email has been sent."
    elif email_configured:
        message = "Staff member created, but setup email failed to send. Please share the setup link manually."
    else:
        message = "Staff member created successfully. Email setup is not configured, so please copy and share the setup link manually."

    return StaffCreationResponse(
        staff=StaffDetailRead.model_validate(user),
        setup_url=setup_url,
        email_sent=email_sent,
        email_configured=email_configured,
        email_error=email_error,
        message=message,
    )


@router.get(
    "/bulk-import/sample",
    summary="Download Staff Import Sample Template",
    description="Download official sample XLSX template containing expected column headers and 3 mock records.",
)
def download_staff_import_sample():
    xlsx_bytes = generate_sample_xlsx()
    return Response(
        content=xlsx_bytes,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={
            "Content-Disposition": 'attachment; filename="staff_bulk_import_sample.xlsx"',
            "Access-Control-Expose-Headers": "Content-Disposition",
        },
    )


@router.post(
    "/bulk-import/preview",
    response_model=BulkStaffPreviewResponse,
    summary="Preview and Validate Bulk Staff Import",
    description="Dry-run validation of uploaded XLSX file. Checks structure, headers, row-level constraints, and duplicates.",
)
def preview_bulk_staff(
    file: Annotated[UploadFile, File(description="Uploaded XLSX spreadsheet file")],
    current_user: Annotated[User, Depends(require_create_staff)],
    db: Annotated[Session, Depends(get_db)],
):
    filename = file.filename or ""
    if not filename.lower().endswith(".xlsx"):
        raise BadRequestException("Invalid file type. Only Excel (.xlsx) files are supported.")

    file_bytes = file.file.read(10 * 1024 * 1024 + 1)
    school_id = require_school_id(current_user)

    return parse_and_validate_file(
        file_bytes=file_bytes,
        school_id=school_id,
        db=db,
    )


@router.post(
    "/bulk-import",
    response_model=BulkStaffCreationResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Execute Bulk Staff Account Creation",
    description="Authoritatively re-validate file, create accounts for valid rows, send invitations if SMTP configured, and return structured result.",
)
def bulk_create_staff(
    file: Annotated[UploadFile, File(description="Uploaded XLSX spreadsheet file")],
    service: Annotated[UserService, Depends(get_user_service)],
    current_user: Annotated[User, Depends(require_create_staff)],
    db: Annotated[Session, Depends(get_db)],
):
    require_school_id(current_user)
    filename = file.filename or ""
    if not filename.lower().endswith(".xlsx"):
        raise BadRequestException("Invalid file type. Only Excel (.xlsx) files are supported.")

    file_bytes = file.file.read(10 * 1024 * 1024 + 1)
    return execute_bulk_import(
        file_bytes=file_bytes,
        current_user=current_user,
        db=db,
        user_service=service,
    )


@router.get(
    "",
    response_model=PaginatedResponse[StaffDetailRead],
    summary="List Staff Members",
    description="Retrieve paginated list of staff members only.",
)
def list_staff(
    service: Annotated[UserService, Depends(get_user_service)],
    current_user: Annotated[User, Depends(require_view_staff)],
    is_active: Annotated[bool | None, Query(description="Filter by Active Status")] = None,
    status: Annotated[str | None, Query(description="Filter by Account Status (e.g. ACTIVE, PENDING_ACTIVATION)")] = None,
    search: Annotated[str | None, Query(description="Search in name, email, roll no, mobile")] = None,
    page: Annotated[int, Query(ge=1, description="Page number")] = 1,
    page_size: Annotated[int, Query(ge=1, le=100, description="Page size")] = 10,
):
    items, total = service.list_staff(
        school_id=require_school_id(current_user),
        is_active=is_active,
        status=status,
        search=search,
        page=page,
        page_size=page_size,
    )
    validated_items = [StaffDetailRead.model_validate(item) for item in items]
    return PaginatedResponse.create(
        items=validated_items,
        total=total,
        page=page,
        page_size=page_size,
    )


@router.get(
    "/generate-id",
    response_model=StaffIdGenerateResponse,
    summary="Generate Next Staff ID",
    description="Calculate auto-generated staff ID in format [Year][RoleCode][PaddedSequence], e.g., 2026STF001.",
)
def generate_staff_id(
    service: Annotated[UserService, Depends(get_user_service)],
    current_user: Annotated[User, Depends(require_view_staff)],
    joining_year: Annotated[int | None, Query(description="Joining year, defaults to current year")] = None,
    role_code: Annotated[str, Query(description="Role code, defaults to STF")] = "STF",
):
    school_id = require_school_id(current_user)
    staff_id, seq = service.generate_staff_id(
        school_id=school_id,
        joining_year=joining_year,
        role_code=role_code,
    )
    from datetime import datetime, timezone
    year = joining_year or datetime.now(timezone.utc).year
    return StaffIdGenerateResponse(
        staff_id=staff_id,
        joining_year=year,
        role_code=role_code.strip().upper(),
        sequence_number=seq,
    )


@router.get("/options")
def get_staff_form_options(
    current_user: Annotated[User, Depends(require_manage_staff)],
    db: Annotated[Session, Depends(get_db)],
):
    """Return school-scoped reference data needed by staff-management forms."""
    school_id = require_school_id(current_user)
    wings = (
        db.query(Wing)
        .filter(Wing.school_id == school_id, Wing.deleted_at.is_(None))
        .order_by(Wing.order_index, Wing.name, Wing.id)
        .all()
    )
    return {"wings": [{"id": wing.id, "name": wing.name} for wing in wings]}


@router.get(
    "/{staff_id}",
    response_model=StaffDetailRead,
    summary="Get Staff Details",
    description="Retrieve full staff profile by ID.",
)
def get_staff(
    staff_id: UUID,
    service: Annotated[UserService, Depends(get_user_service)],
    current_user: Annotated[User, Depends(require_view_staff)],
):
    user = service.get_staff_by_id(staff_id=staff_id, school_id=require_school_id(current_user))
    return StaffDetailRead.model_validate(user)


@router.post("/{staff_id}/impact")
def preview_staff_impact(staff_id: UUID, data: StaffUpdate,
                       db: Annotated[Session, Depends(get_db)],
                       current_user: Annotated[User, Depends(require_update_staff)]):
    from app.services.staff_impact import staff_impact
    school_id = require_school_id(current_user)
    target = db.query(User).join(StaffProfile).filter(
        User.id == staff_id, User.role == UserRole.STAFF, User.deleted_at.is_(None),
        StaffProfile.school_id == school_id,
    ).one_or_none()
    if not target:
        raise HTTPException(status_code=404, detail="Staff member not found.")
    return staff_impact(db, school_id, target, data)


@router.put(
    "/{staff_id}",
    response_model=StaffDetailRead,
    summary="Update Staff Member",
    description="Update staff personal and profile information.",
)
def update_staff(
    staff_id: UUID,
    data: StaffUpdate,
    service: Annotated[UserService, Depends(get_user_service)],
    current_user: Annotated[User, Depends(require_update_staff)],
):
    user = service.update_staff(
        staff_id=staff_id, data=data, updated_by_id=current_user.id, school_id=require_school_id(current_user)
    )
    return StaffDetailRead.model_validate(user)


@router.patch(
    "/{staff_id}/status",
    response_model=StaffDetailRead,
    summary="Change Staff Active Status",
    description="Toggle staff active status.",
)
def change_staff_status(
    staff_id: UUID,
    data: UserStatusUpdate,
    service: Annotated[UserService, Depends(get_user_service)],
    current_user: Annotated[User, Depends(require_manage_staff)],
):
    user = service.change_user_status(
        user_id=staff_id, is_active=data.is_active, updated_by_id=current_user.id,
        school_scope=(require_school_id(current_user), UserRole.STAFF),
    )
    return StaffDetailRead.model_validate(user)


@router.delete(
    "/{staff_id}",
    response_model=MessageResponse,
    summary="Delete Staff Member",
    description="Soft delete staff member.",
)
def delete_staff(
    staff_id: UUID,
    service: Annotated[UserService, Depends(get_user_service)],
    current_user: Annotated[User, Depends(require_delete_staff)],
):
    service.soft_delete_user(
        user_id=staff_id, deleted_by_id=current_user.id,
        school_scope=(require_school_id(current_user), UserRole.STAFF),
    )
    return MessageResponse(message=f"Staff member {staff_id} deleted successfully.")


@router.post(
    "/{staff_id}/resend-setup",
    response_model=StaffResendSetupResponse,
    summary="Resend Staff Setup Email",
    description="Invalidate previous setup token, generate a fresh setup token, and send/return setup link.",
)
def resend_staff_setup(
    staff_id: UUID,
    service: Annotated[UserService, Depends(get_user_service)],
    current_user: Annotated[User, Depends(require_resend_staff_setup)],
    db: Annotated[Session, Depends(get_db)],
):
    user, raw_token = service.resend_staff_setup_token(staff_id=staff_id, school_id=require_school_id(current_user))
    setup_url = f"{settings.FRONTEND_URL}/login/setup?token={raw_token}"

    smtp_config = school_invitation_smtp(db, require_school_id(current_user))

    email_sent = False
    if smtp_config and smtp_config.is_active and smtp_config.smtp_host:
        school_name = "School LMS"
        if current_user.school_id:
            school = db.query(School).filter(School.id == current_user.school_id, School.deleted_at.is_(None)).first()
            if school and school.name:
                school_name = school.name
        try:
            email_sent = send_staff_invitation_email(
                staff_name=f"{user.first_name} {user.last_name}".strip(),
                staff_email=user.email,
                school_name=school_name,
                raw_token=raw_token,
                smtp_config=smtp_config,
            )
        except Exception as exc:
            logger.error(f"Failed to resend staff invitation email to {user.email}: {exc}")
            email_sent = False

    msg = (
        "Setup link generated and email sent successfully."
        if email_sent
        else "Setup link generated. Outgoing email could not be sent or is not configured; please copy the link manually."
    )

    return StaffResendSetupResponse(
        setup_url=setup_url,
        email_sent=email_sent,
        message=msg,
    )
