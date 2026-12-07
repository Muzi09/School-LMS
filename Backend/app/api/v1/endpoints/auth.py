from functools import lru_cache
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Request, Response, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session, joinedload, selectinload

from app.api.deps import get_current_user
from app.core.browser_session import (
    BROWSER_SESSION_HEADER,
    MOBILE_PREFIX,
    issue_session,
    mobile_account_allowed,
    revoke_session,
    clear_browser_cookie,
    end_browser_session,
    require_frontend_origin,
    start_browser_session,
)
from app.core.database import get_db
from app.core.login_limits import enforce_login_limits
from app.core.security import create_access_token, hash_password, verify_password
from app.models.enums import Gender, UserRole
from app.models.house import House
from app.models.school import School
from app.models.school_class import SchoolClass
from app.models.section import Section
from app.models.staff import StaffProfile, StaffWing
from app.models.subject import Subject
from app.models.user import User
from app.models.wing import Wing, WingClass
from app.schemas.auth import (
    AuthUserResponse,
    ChangePasswordRequest,
    LoginRequest,
    MyProfileResponse,
    PrincipalSchoolDetails,
    PrincipalClassItem,
    PrincipalWingItem,
    ProfileWingItem,
    StaffProfileDetails,
    TokenResponse,
    WorkingShiftItem,
)
from app.schemas.common import MessageResponse
from app.core.permissions import effective_permissions
from app.services.emblem_service import available_emblem_url

router = APIRouter(prefix="/auth", tags=["Authentication"])

_GENDER_LABELS = {
    int(Gender.MALE): "Male",
    int(Gender.FEMALE): "Female",
    int(Gender.OTHER): "Other",
}


def _wing_item(wing: Wing) -> ProfileWingItem:
    active_classes = [
        wc.school_class
        for wc in (wing.wing_classes or [])
        if wc.deleted_at is None and wc.school_class and wc.school_class.deleted_at is None
    ]
    active_classes.sort(key=lambda c: (c.order_index, c.name))
    return ProfileWingItem(
        id=wing.id,
        name=wing.name,
        classes=[c.name for c in active_classes],
    )


def _principal_wing_item(wing: Wing) -> PrincipalWingItem:
    active_classes = [
        wc.school_class
        for wc in (wing.wing_classes or [])
        if wc.deleted_at is None and wc.school_class and wc.school_class.deleted_at is None
    ]
    active_classes.sort(key=lambda c: (c.order_index, c.name))
    return PrincipalWingItem(
        id=wing.id,
        name=wing.name,
        classes=[
            PrincipalClassItem(
                id=school_class.id,
                name=school_class.name,
                sections=[
                    section.name
                    for section in sorted(
                        (section for section in (school_class.sections or []) if section.deleted_at is None),
                        key=lambda section: (section.order_index, section.name),
                    )
                ],
            )
            for school_class in active_classes
        ],
    )


def _staff_role_classification(is_academic: bool, is_non_academic: bool) -> str:
    if is_academic and is_non_academic:
        return "Both Academic and Non-Academic"
    if is_academic:
        return "Academic"
    if is_non_academic:
        return "Non-Academic"
    return "Staff"


def _profile(user: User, db: Session) -> AuthUserResponse:
    school_id = user.school_id
    school = db.scalar(select(School).where(School.id == school_id, School.deleted_at.is_(None))) if school_id else None
    return AuthUserResponse(
        permissions=sorted(effective_permissions(user)),
        id=user.id,
        first_name=user.first_name,
        last_name=user.last_name,
        email=user.email,
        login_mobile=user.login_mobile,
        role=user.role,
        is_active=user.is_active,
        school_setup_completed=user.school_setup_completed,
        school_id=school_id,
        school_name=school.name if school else None,
        school_primary_color=school.primary_color if school else None,
        school_emblem_url=available_emblem_url(school.emblem_url) if school else None,
    )


@lru_cache(maxsize=1)
def _dummy_password_hash() -> str:
    return hash_password("dummy verification for unknown sign-in accounts")


@router.post("/login", response_model=TokenResponse, response_model_exclude_none=True)
def login(
    payload: LoginRequest,
    request: Request,
    response: Response,
    db: Annotated[Session, Depends(get_db)],
):
    session_type = request.headers.get(BROWSER_SESSION_HEADER)
    browser = session_type == "browser"
    if browser:
        require_frontend_origin(request.headers.get("origin"))
    email = payload.email.strip().lower()
    enforce_login_limits(db, request, email)
    user = db.scalar(select(User).where(func.lower(User.email) == email, User.deleted_at.is_(None)))
    digest = user.password_hash if user and user.password_hash else _dummy_password_hash()
    valid = verify_password(payload.password, digest)
    if not user or not user.password_hash or not valid or not user.is_active:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Invalid email or password.")
    if user.role == UserRole.STAFF and user.staff_status != "ACTIVE":
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Invalid email or password.")

    response.headers["Cache-Control"] = "no-store"
    profile = _profile(user, db)
    if browser:
        start_browser_session(db, request, response, user)
        return TokenResponse(user=profile, token_type="cookie")
    if session_type == "mobile":
        if not mobile_account_allowed(user):
            raise HTTPException(status.HTTP_403_FORBIDDEN, "Mobile access is available to principals and active school staff.")
        token, duration = issue_session(db, user, MOBILE_PREFIX)
        return TokenResponse(user=profile, access_token=token, expires_in=int(duration.total_seconds()))
    return TokenResponse(user=profile, access_token=create_access_token({"sub": str(user.id)}))


@router.post("/quick-login", status_code=status.HTTP_410_GONE, deprecated=True)
def quick_login():
    raise HTTPException(status.HTTP_410_GONE, "Sign in with your account password.")


@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT)
def logout(request: Request, response: Response, db: Annotated[Session, Depends(get_db)]):
    scheme, _, token = request.headers.get("authorization", "").partition(" ")
    if scheme.lower() == "bearer" and token.startswith(MOBILE_PREFIX):
        revoke_session(db, token)
        db.commit()
        return
    require_frontend_origin(request.headers.get("origin"))
    end_browser_session(db, request)
    db.commit()
    clear_browser_cookie(response)


@router.get("/me", response_model=AuthUserResponse)
def get_me(
    current_user: Annotated[User, Depends(get_current_user)],
    response: Response,
    db: Annotated[Session, Depends(get_db)],
):
    response.headers["Cache-Control"] = "no-store"
    return _profile(current_user, db)


@router.get("/profile", response_model=MyProfileResponse)
def get_my_profile(
    current_user: Annotated[User, Depends(get_current_user)],
    response: Response,
    db: Annotated[Session, Depends(get_db)],
):
    response.headers["Cache-Control"] = "no-store"
    user = db.scalar(
        select(User)
        .options(
            joinedload(User.principal_profile),
            joinedload(User.staff_profile)
            .selectinload(StaffProfile.staff_wings)
            .joinedload(StaffWing.wing)
            .selectinload(Wing.wing_classes)
            .joinedload(WingClass.school_class),
        )
        .where(User.id == current_user.id, User.deleted_at.is_(None))
    ) or current_user

    school_id = user.school_id
    school = db.scalar(select(School).where(School.id == school_id, School.deleted_at.is_(None))) if school_id else None
    emblem_url = available_emblem_url(school.emblem_url) if school else None
    full_name = f"{user.first_name} {user.last_name}".strip()

    staff_details = None
    principal_details = None
    designation = "School Admin"

    if user.role == UserRole.STAFF:
        sp = user.staff_profile
        designation = (sp.designation or sp.tag or "Teacher") if sp else "Staff"
        if sp:
            active_wings = [
                sw.wing
                for sw in (sp.staff_wings or [])
                if getattr(sw, "deleted_at", None) is None and sw.wing and sw.wing.deleted_at is None
            ]
            active_wings.sort(key=lambda w: (w.order_index, w.name))
            wings_list = [_wing_item(w) for w in active_wings]
            shifts = [
                WorkingShiftItem(start_time=str(s.get("start_time", "")), end_time=str(s.get("end_time", "")))
                for s in (sp.working_shifts or [])
                if isinstance(s, dict) and s.get("start_time") and s.get("end_time")
            ]
            gender_int = int(sp.gender)
            staff_details = StaffProfileDetails(
                staff_id=sp.roll_no,
                gender=gender_int,
                gender_label=_GENDER_LABELS.get(gender_int, "Other"),
                date_of_birth=sp.date_of_birth,
                designation=sp.designation or sp.tag or "Teacher",
                tag=sp.tag or sp.designation or "Teacher",
                department=sp.department,
                is_academic=sp.is_academic,
                is_non_academic=sp.is_non_academic,
                role_classification=_staff_role_classification(sp.is_academic, sp.is_non_academic),
                wings=wings_list,
                working_shifts=shifts,
                status=sp.status,
                activated_at=sp.activated_at,
            )
    elif user.role == UserRole.PRINCIPAL:
        designation = "Principal"
        if school:
            school_wings = db.scalars(
                select(Wing)
                .options(
                    selectinload(Wing.wing_classes)
                    .joinedload(WingClass.school_class)
                    .selectinload(SchoolClass.sections)
                )
                .where(Wing.school_id == school.id, Wing.deleted_at.is_(None))
                .order_by(Wing.order_index.asc(), Wing.name.asc())
            ).unique().all()
            principal_details = PrincipalSchoolDetails(
                school_id=school.id,
                school_name=school.name,
                school_code=school.code,
                school_email=school.email,
                school_phone=school.phone,
                address=school.address,
                primary_color=school.primary_color,
                emblem_url=emblem_url,
                setup_completed=user.school_setup_completed,
                wings=[_principal_wing_item(w) for w in school_wings],
                total_classes=db.query(SchoolClass).filter(SchoolClass.school_id == school.id, SchoolClass.deleted_at.is_(None)).count(),
                total_sections=db.query(Section).filter(Section.school_id == school.id, Section.deleted_at.is_(None)).count(),
                total_subjects=db.query(Subject).filter(Subject.school_id == school.id, Subject.deleted_at.is_(None)).count(),
                total_houses=db.query(House).filter(House.school_id == school.id, House.deleted_at.is_(None)).count(),
            )
    elif user.role == UserRole.ADMIN:
        designation = "Platform Admin"

    return MyProfileResponse(
        id=user.id,
        first_name=user.first_name,
        last_name=user.last_name,
        full_name=full_name,
        designation=designation,
        email=user.email,
        login_mobile=user.login_mobile,
        role=user.role,
        is_active=user.is_active,
        school_setup_completed=user.school_setup_completed,
        school_id=school_id,
        school_name=school.name if school else None,
        school_primary_color=school.primary_color if school else None,
        school_emblem_url=emblem_url,
        created_at=user.created_at,
        staff_details=staff_details,
        principal_details=principal_details,
    )


@router.post("/change-password", response_model=MessageResponse)
def change_password(
    payload: ChangePasswordRequest,
    current_user: Annotated[User, Depends(get_current_user)],
    response: Response,
    db: Annotated[Session, Depends(get_db)],
):
    response.headers["Cache-Control"] = "no-store"
    if not current_user.password_hash or not verify_password(payload.current_password, current_user.password_hash):
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Current password is incorrect.")
    if payload.new_password != payload.confirm_password:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "New password and confirm password do not match.")
    if payload.new_password == payload.current_password:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "New password must be different from your current password.")

    current_user.password_hash = hash_password(payload.new_password)
    current_user.updated_by = current_user.id
    db.commit()
    return MessageResponse(message="Password updated successfully.")
