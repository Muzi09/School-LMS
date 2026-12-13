from datetime import datetime, timedelta, timezone
from uuid import UUID

from sqlalchemy import and_, func, or_, select
from sqlalchemy.orm import Session, joinedload

from app.core.config import settings
from app.core.exceptions import BadRequestException, ConflictException, NotFoundException
from app.core.security import generate_onboarding_token, hash_password, hash_token
from app.models.enums import UserRole
from app.models.principal import PrincipalProfile
from app.models.school import School
from app.models.school_class import SchoolClass
from app.models.staff import StaffProfile, StaffWing
from app.models.section import Section
from app.models.subject import ClassSubject
from app.models.timetable import TimetableEntry
from app.models.wing import Wing
from app.models.staff_onboarding_token import StaffOnboardingToken
from app.models.student import StudentProfile
from app.models.student_record_event import StudentRecordEvent
from app.models.user import User
from app.repositories.user_repository import UserRepository
from app.schemas.user import CreatePrincipalRequest, UserUpdate
from app.schemas.staff import CreateStaffRequest, StaffUpdate
from app.schemas.student import CreateStudentRequest, StudentUpdate
from app.services.timetable_service import TimetableService


class UserService:
    """
    Business Logic Service for Staff and Student management.
    Ensures complete domain separation between Staff and Students.
    """

    def __init__(
        self,
        user_repo: UserRepository,
        db: Session,
    ):
        self.user_repo = user_repo
        self.db = db

    def _validate_staff_wings(self, school_id: UUID, wing_ids: list[UUID]) -> None:
        allowed = self.db.scalars(select(Wing.id).where(Wing.school_id == school_id, Wing.deleted_at.is_(None))).all()
        if len(set(wing_ids)) != len(wing_ids) or not set(wing_ids).issubset(allowed):
            raise BadRequestException("Select unique wings from the staff member’s school.")
        if allowed and not wing_ids:
            raise BadRequestException("Academic staff must be assigned to at least one wing.")

    def verify_email_available(self, email: str, exclude_user_id: UUID | None = None) -> None:
        """Verify that the email is not already taken by an active user."""
        existing = self.user_repo.get_by_email(email=email, exclude_user_id=exclude_user_id)
        if existing:
            raise ConflictException(f"User with email '{email}' already exists.")

    def verify_mobile_available(self, login_mobile: str, exclude_user_id: UUID | None = None) -> None:
        """Verify that the login mobile is not already taken by an active user."""
        existing = self.user_repo.get_by_login_mobile(login_mobile=login_mobile, exclude_user_id=exclude_user_id)
        if existing:
            raise ConflictException(f"User with login mobile '{login_mobile}' already exists.")

    # ----------------------------------------------------
    # PRINCIPAL OPERATIONS
    # ----------------------------------------------------
    def create_principal(
        self,
        data: CreatePrincipalRequest,
        created_by_id: UUID | None = None,
        school_id: UUID | None = None,
    ) -> User:
        """Create a Principal user with PrincipalProfile atomically."""
        if data.email:
            self.verify_email_available(data.email)
        self.verify_mobile_available(data.login_mobile)

        try:
            user = User(
                first_name=data.first_name,
                last_name=data.last_name,
                email=data.email,
                login_mobile=data.login_mobile,
                password_hash=hash_password(data.password) if data.password else None,
                role=UserRole.PRINCIPAL,
                is_active=True,
                created_by=created_by_id,
            )
            created_user = self.user_repo.create(user, autocommit=False)

            profile = PrincipalProfile(
                user_id=created_user.id,
                school_id=school_id,
                pin_hash=None,
                school_setup_completed=False,
            )
            self.user_repo.add_principal_profile(profile, autocommit=False)

            self.db.commit()
            return self.user_repo.get_by_id_with_profiles(created_user.id)
        except Exception:
            self.db.rollback()
            raise

    # ----------------------------------------------------
    # STAFF OPERATIONS
    # ----------------------------------------------------
    def generate_staff_id(
        self,
        school_id: UUID | None = None,
        joining_year: int | None = None,
        role_code: str = "STF",
    ) -> tuple[str, int]:
        """
        Auto-generate Staff ID in the format:
        [Joining Year] + [Role Code] + [Padded Sequence Number]
        Example: 2026STF001

        Sequence resets each year and per role code.
        Returns (generated_staff_id, sequence_number).
        """
        year = joining_year or datetime.now(timezone.utc).year
        role = (role_code or "STF").strip().upper()
        prefix = f"{year}{role}"

        stmt = (
            select(StaffProfile.roll_no)
            .join(User, StaffProfile.user_id == User.id)
            .where(
                User.deleted_at.is_(None),
                StaffProfile.roll_no.like(f"{prefix}%"),
            )
        )
        if school_id:
            stmt = stmt.where(StaffProfile.school_id == school_id)

        existing_roll_nos = list(self.db.scalars(stmt).all())

        max_seq = 0
        prefix_len = len(prefix)
        for r_no in existing_roll_nos:
            suffix = r_no[prefix_len:]
            if suffix.isdigit():
                val = int(suffix)
                if val > max_seq:
                    max_seq = val

        next_seq = max_seq + 1
        staff_id = f"{prefix}{next_seq:03d}"
        return staff_id, next_seq

    def create_staff(
        self,
        data: CreateStaffRequest,
        created_by_id: UUID | None = None,
        school_id: UUID | None = None,
    ) -> tuple[User, str]:
        """
        Create a Staff user with StaffProfile atomically in PENDING_ACTIVATION state.
        Generates a secure single-use first login setup token.
        Returns (user, raw_token).
        """
        self.verify_email_available(data.email)
        self.verify_mobile_available(data.login_mobile)

        try:
            # 1. Create User Account (without password - set by Staff on first login)
            user = User(
                first_name=data.first_name,
                last_name=data.last_name,
                email=data.email,
                login_mobile=data.login_mobile,
                password_hash=None,
                role=UserRole.STAFF,
                is_active=True,
                created_by=created_by_id,
                updated_by=created_by_id,
            )
            self.user_repo.create(user, autocommit=False)

            # 2. Create StaffProfile with PENDING_ACTIVATION status
            profile_data = data.profile.model_dump() if data.profile else {}
            if not profile_data.get("roll_no"):
                generated_id, _ = self.generate_staff_id(school_id=school_id)
                profile_data["roll_no"] = generated_id

            assigned_wing_ids = profile_data.pop("assigned_wing_ids", [])
            tag_val = (profile_data.get("tag") or profile_data.get("designation") or "Teacher").strip()
            profile_data["tag"] = tag_val
            profile_data["designation"] = tag_val

            is_academic = profile_data.get("is_academic", True)
            is_non_academic = profile_data.get("is_non_academic", False)
            if not is_academic and not is_non_academic:
                raise BadRequestException("At least one staff classification (Academic or Non-Academic) must be selected.")

            if school_id and is_academic:
                self._validate_staff_wings(school_id, assigned_wing_ids)

            staff_profile = StaffProfile(
                user_id=user.id,
                school_id=school_id,
                status="PENDING_ACTIVATION",
                **profile_data,
            )
            self.user_repo.add_staff_profile(staff_profile, autocommit=False)
            self.db.flush()

            if is_academic and assigned_wing_ids and school_id:
                for w_id in assigned_wing_ids:
                    self.db.add(
                        StaffWing(
                            school_id=school_id,
                            staff_profile_id=staff_profile.id,
                            wing_id=w_id,
                            created_by=created_by_id,
                        )
                    )

            # 3. Generate secure onboarding token
            raw_token, token_hash = generate_onboarding_token()
            expires_at = datetime.now(timezone.utc) + timedelta(hours=settings.ONBOARDING_TOKEN_EXPIRE_HOURS)
            token_record = StaffOnboardingToken(
                user_id=user.id,
                token_hash=token_hash,
                expires_at=expires_at,
            )
            self.db.add(token_record)

            self.db.commit()
            created_user = self.get_staff_by_id(user.id)
            return created_user, raw_token
        except Exception:
            self.db.rollback()
            raise

    def generate_staff_setup_token(self, staff_id: UUID) -> tuple[str, StaffOnboardingToken]:
        """Generate a secure onboarding token for Staff first login setup."""
        raw_token, token_hash = generate_onboarding_token()
        expires_at = datetime.now(timezone.utc) + timedelta(hours=settings.ONBOARDING_TOKEN_EXPIRE_HOURS)
        token_record = StaffOnboardingToken(
            user_id=staff_id,
            token_hash=token_hash,
            expires_at=expires_at,
        )
        self.db.add(token_record)
        return raw_token, token_record

    def validate_staff_setup_token(self, raw_token: str) -> tuple[StaffOnboardingToken, User]:
        """Validate staff setup token exists, unexpired, and unused."""
        raw_clean = (raw_token or "").strip()
        if not raw_clean:
            raise BadRequestException("Setup token is required.")

        t_hash = hash_token(raw_clean)
        token_record = (
            self.db.query(StaffOnboardingToken)
            .filter(StaffOnboardingToken.token_hash == t_hash)
            .first()
        )

        if not token_record:
            raise NotFoundException("Invalid or unrecognized setup link.")

        if token_record.used_at is not None:
            raise BadRequestException(
                "This setup link has already been used. Please log in with your credentials on the normal login page."
            )

        now_utc = datetime.now(timezone.utc)
        if token_record.expires_at < now_utc:
            raise BadRequestException(
                "This setup link has expired. Please ask your School Principal to resend your setup link."
            )

        user = self.user_repo.get_by_id_with_profiles(token_record.user_id)
        if not user or not user.is_active or user.role != UserRole.STAFF:
            raise BadRequestException("Invalid staff account for this setup link.")

        if user.staff_profile and user.staff_profile.status == "ACTIVE":
            raise BadRequestException(
                "This staff account has already been activated. Please use the normal login page."
            )

        return token_record, user

    def complete_staff_setup(self, raw_token: str, password: str) -> User:
        """Atomically activate staff account by setting its password and status to ACTIVE."""
        token_record, user = self.validate_staff_setup_token(raw_token)

        try:
            user.password_hash = hash_password(password)
            if user.staff_profile:
                user.staff_profile.pin_hash = None
                user.staff_profile.status = "ACTIVE"
                user.staff_profile.activated_at = datetime.now(timezone.utc)
            user.updated_at = datetime.now(timezone.utc)

            token_record.used_at = datetime.now(timezone.utc)

            self.db.commit()
            return self.get_staff_by_id(user.id)
        except Exception:
            self.db.rollback()
            raise

    def resend_staff_setup_token(self, staff_id: UUID, *, school_id: UUID) -> tuple[User, str]:
        """Invalidate old tokens and generate a fresh setup token for pending staff."""
        user = self.get_staff_by_id(staff_id, school_id=school_id, lock=True)
        if user.staff_profile and user.staff_profile.status == "ACTIVE":
            raise BadRequestException("This staff member has already activated their account.")

        # Invalidate any existing active tokens for this user
        now_utc = datetime.now(timezone.utc)
        self.db.query(StaffOnboardingToken).filter(
            StaffOnboardingToken.user_id == staff_id,
            StaffOnboardingToken.used_at.is_(None),
        ).update({"used_at": now_utc}, synchronize_session=False)

        raw_token, _ = self.generate_staff_setup_token(staff_id)
        self.db.commit()
        return user, raw_token

    def get_staff_by_id(self, staff_id: UUID, *, school_id: UUID | None = None, lock: bool = False) -> User:
        """Retrieve staff user by ID."""
        scope = (school_id, UserRole.STAFF) if school_id is not None else None
        user = self.user_repo.get_by_id_with_profiles(staff_id, school_scope=scope, lock=lock)
        if not user or user.role != UserRole.STAFF:
            raise NotFoundException(f"Staff member with ID '{staff_id}' not found.")
        return user

    def list_staff(
        self,
        *,
        school_id: UUID,
        is_active: bool | None = None,
        status: str | None = None,
        search: str | None = None,
        page: int = 1,
        page_size: int = 20,
    ) -> tuple[list[User], int]:
        """List staff members with search, filters, and pagination."""
        skip = (page - 1) * page_size
        return self.user_repo.list_staff(
            school_id=school_id,
            is_active=is_active,
            status=status,
            search=search,
            skip=skip,
            limit=page_size,
        )

    def update_staff(
        self,
        staff_id: UUID,
        data: StaffUpdate,
        updated_by_id: UUID | None = None,
        *,
        school_id: UUID,
    ) -> User:
        """Update staff user information and profile fields."""
        user = self.get_staff_by_id(staff_id, school_id=school_id, lock=True)

        if data.email is not None and (user.email is None or data.email.lower() != user.email.lower()):
            self.verify_email_available(data.email, exclude_user_id=staff_id)
            user.email = data.email

        if data.login_mobile is not None and data.login_mobile != user.login_mobile:
            self.verify_mobile_available(data.login_mobile, exclude_user_id=staff_id)
            user.login_mobile = data.login_mobile

        if data.first_name is not None:
            user.first_name = data.first_name
        if data.last_name is not None:
            user.last_name = data.last_name
        if data.is_active is not None:
            user.is_active = data.is_active

        user.updated_by = updated_by_id
        user.updated_at = datetime.now(timezone.utc)

        if data.profile and user.staff_profile:
            was_academic = user.staff_profile.is_academic
            profile_dict = data.profile.model_dump(exclude_unset=True)
            assigned_wing_ids = profile_dict.pop("assigned_wing_ids", None)
            if "tag" in profile_dict:
                tag_clean = (profile_dict["tag"] or "Teacher").strip()
                profile_dict["tag"] = tag_clean
                profile_dict["designation"] = tag_clean

            for key, value in profile_dict.items():
                setattr(user.staff_profile, key, value)

            if not user.staff_profile.is_academic and not user.staff_profile.is_non_academic:
                raise BadRequestException("At least one staff classification (Academic or Non-Academic) must be selected.")

            school_id = user.staff_profile.school_id
            if assigned_wing_ids is not None:
                if not user.staff_profile.is_academic:
                    assigned_wing_ids = []
                # The edit form resends existing assignments, including links to archived wings.
                assignments_changed = sorted(assigned_wing_ids) != sorted(user.staff_profile.assigned_wing_ids)
                if school_id and user.staff_profile.is_academic and (assignments_changed or not was_academic):
                    self._validate_staff_wings(school_id, assigned_wing_ids)

                if assignments_changed:
                    self.db.query(StaffWing).filter(StaffWing.staff_profile_id == user.staff_profile.id).delete()
                    if school_id:
                        for wing_id in assigned_wing_ids:
                            self.db.add(
                                StaffWing(
                                    school_id=school_id,
                                    staff_profile_id=user.staff_profile.id,
                                    wing_id=wing_id,
                                    created_by=updated_by_id,
                                )
                            )

        self.db.commit()
        self.db.refresh(user)
        return user

    # ----------------------------------------------------
    # STUDENT OPERATIONS
    # ----------------------------------------------------
    def calculate_roll_number(
        self,
        first_name: str,
        last_name: str,
        class_name: str,
        section: str,
        *,
        school_id: UUID,
        student_id: UUID | None = None,
    ) -> tuple[str, int]:
        """
        Calculate preview roll number for a student in a class & section
        sorted alphabetically by first_name, then last_name.
        Returns (calculated_roll_no, total_students_count).
        """
        fn = first_name.strip()
        ln = last_name.strip()
        cn = class_name.strip()
        sec = section.strip()
        section_id = self._student_section(school_id, cn, sec)

        stmt = (
            select(User)
            .join(User.student_profile)
            .where(
                User.deleted_at.is_(None),
                User.role == UserRole.STUDENT,
                StudentProfile.school_id == school_id,
                self._student_roster_match(section_id, cn, sec),
            )
        )
        if student_id:
            stmt = stmt.where(User.id != student_id)

        existing_students = list(self.db.scalars(stmt).unique().all())

        # Build comparison list with candidate
        student_entries = [
            (u.first_name.strip(), u.last_name.strip(), False)
            for u in existing_students
        ]
        student_entries.append((fn, ln, True))

        # Sort alphabetically (case-insensitive) by first_name, then last_name
        student_entries.sort(key=lambda x: (x[0].casefold(), x[1].casefold()))

        for idx, entry in enumerate(student_entries, start=1):
            if entry[2]:  # candidate found
                return str(idx), len(student_entries)

        return "1", 1

    def _lock_student_roster(self, school_id: UUID) -> None:
        school = self.db.scalar(select(School.id).where(
            School.id == school_id, School.deleted_at.is_(None), School.is_active.is_(True),
        ).with_for_update())
        if school is None:
            raise NotFoundException("School not found.")

    def _student_section(self, school_id: UUID, class_name: str, section: str) -> UUID | None:
        return self.db.scalar(select(Section.id).join(SchoolClass, Section.class_id == SchoolClass.id).where(
            Section.school_id == school_id, SchoolClass.school_id == school_id,
            Section.name == section, SchoolClass.name == class_name,
            Section.deleted_at.is_(None), SchoolClass.deleted_at.is_(None),
        ))

    @staticmethod
    def _student_roster_match(section_id: UUID | None, class_name: str, section: str):
        existing_labels = and_(
            StudentProfile.section_id.is_(None), StudentProfile.class_name == class_name,
            StudentProfile.section == section,
        )
        return or_(StudentProfile.section_id == section_id, existing_labels) if section_id else existing_labels

    def record_student_event(self, school_id: UUID, student_id: UUID, actor_id: UUID | None, action: str) -> None:
        self.db.add(StudentRecordEvent(school_id=school_id, student_id=student_id, actor_id=actor_id, action=action))

    def reassign_class_section_roll_numbers(
        self,
        class_name: str,
        section: str,
        *,
        school_id: UUID,
        section_id: UUID | None = None,
    ) -> None:
        """
        Reassigns roll numbers sequentially (1, 2, ..., N) to all active students
        in a given class and section, sorted alphabetically by first_name, then last_name.
        """
        cn = class_name.strip()
        sec = section.strip()
        if not cn or not sec:
            return
        section_id = section_id or self._student_section(school_id, cn, sec)

        stmt = (
            select(User)
            .join(User.student_profile)
            .where(
                User.deleted_at.is_(None),
                User.role == UserRole.STUDENT,
                StudentProfile.school_id == school_id,
                self._student_roster_match(section_id, cn, sec),
            )
            .options(joinedload(User.student_profile))
            .order_by(
                func.lower(User.first_name).asc(),
                func.lower(User.last_name).asc(),
                func.lower(func.coalesce(StudentProfile.middle_name, "")).asc(),
                User.created_at.asc(),
                User.id.asc(),
            )
        )
        students = list(self.db.scalars(stmt).unique().all())

        for idx, student in enumerate(students, start=1):
            if student.student_profile:
                new_roll = str(idx)
                if student.student_profile.roll_no != new_roll:
                    student.student_profile.roll_no = new_roll
                    self.db.add(student.student_profile)

    def create_student(
        self,
        data: CreateStudentRequest,
        created_by_id: UUID | None = None,
        school_id: UUID | None = None,
    ) -> User:
        """Create a Student user with StudentProfile atomically."""
        if school_id is None:
            raise BadRequestException("A school account is required to enroll a student.")
        self._lock_student_roster(school_id)
        if data.email:
            self.verify_email_available(data.email)
        self.verify_mobile_available(data.login_mobile)

        try:
            # 1. Create User Account
            user = User(
                first_name=data.first_name.strip(),
                last_name=data.last_name.strip(),
                email=data.email.strip() if data.email else None,
                login_mobile=data.login_mobile.strip(),
                password_hash=hash_password(data.password) if data.password else None,
                role=UserRole.STUDENT,
                is_active=True,
                created_by=created_by_id,
                updated_by=created_by_id,
            )
            self.user_repo.create(user, autocommit=False)

            # 2. Create StudentProfile
            profile_dict = data.profile.model_dump()
            profile_dict["class_name"] = profile_dict["class_name"].strip()
            profile_dict["section"] = profile_dict["section"].strip()
            section_id = self._student_section(school_id, profile_dict["class_name"], profile_dict["section"])
            if section_id is None:
                raise BadRequestException("Choose a valid class and section in this school.")
            if not profile_dict.get("roll_no"):
                profile_dict["roll_no"] = "temp"

            student_profile = StudentProfile(
                user_id=user.id,
                school_id=school_id,
                section_id=section_id,
                **profile_dict,
            )
            self.user_repo.add_student_profile(student_profile, autocommit=False)
            self.db.flush()

            # 3. Automatically assign/reorder sequential alphabetical roll numbers for the class & section
            self.reassign_class_section_roll_numbers(
                class_name=student_profile.class_name,
                section=student_profile.section,
                school_id=school_id,
                section_id=section_id,
            )

            self.record_student_event(school_id, user.id, created_by_id, "created")
            self.db.commit()
            return self.get_student_by_id(user.id, school_id=school_id)
        except Exception:
            self.db.rollback()
            raise

    def get_student_by_id(self, student_id: UUID, *, school_id: UUID) -> User:
        """Retrieve student user by ID."""
        user = self.user_repo.get_by_id_with_profiles(student_id, school_scope=(school_id, UserRole.STUDENT))
        if not user or user.role != UserRole.STUDENT:
            raise NotFoundException(f"Student with ID '{student_id}' not found.")
        return user

    def list_students(
        self,
        *,
        school_id: UUID,
        is_active: bool | None = None,
        class_name: str | None = None,
        section: str | None = None,
        search: str | None = None,
        page: int = 1,
        page_size: int = 20,
    ) -> tuple[list[User], int]:
        """List student members with search, filters, and pagination."""
        skip = (page - 1) * page_size
        return self.user_repo.list_students(
            school_id=school_id,
            is_active=is_active,
            class_name=class_name,
            section=section,
            search=search,
            skip=skip,
            limit=page_size,
        )

    def update_student(
        self,
        student_id: UUID,
        data: StudentUpdate,
        updated_by_id: UUID | None = None,
        *,
        school_id: UUID,
    ) -> User:
        """Update student user information and profile fields."""
        self._lock_student_roster(school_id)
        user = self.get_student_by_id(student_id, school_id=school_id)

        old_first_name = user.first_name
        old_last_name = user.last_name
        old_class_name = user.student_profile.class_name if user.student_profile else None
        old_section = user.student_profile.section if user.student_profile else None
        old_section_id = user.student_profile.section_id if user.student_profile else None

        if data.email is not None and (user.email is None or data.email.lower() != user.email.lower()):
            self.verify_email_available(data.email, exclude_user_id=student_id)
            user.email = data.email

        if data.login_mobile is not None and data.login_mobile != user.login_mobile:
            self.verify_mobile_available(data.login_mobile, exclude_user_id=student_id)
            user.login_mobile = data.login_mobile

        if data.first_name is not None:
            user.first_name = data.first_name.strip()
        if data.last_name is not None:
            user.last_name = data.last_name.strip()
        if data.password is not None:
            user.password_hash = hash_password(data.password) if data.password else None
        if data.is_active is not None:
            user.is_active = data.is_active

        user.updated_by = updated_by_id
        user.updated_at = datetime.now(timezone.utc)

        if data.profile and user.student_profile:
            profile_changes = data.profile.model_dump(exclude_unset=True)
            if "class_name" in profile_changes or "section" in profile_changes:
                new_class = profile_changes.get("class_name", old_class_name)
                new_section = profile_changes.get("section", old_section)
                section_id = self._student_section(school_id, new_class, new_section) if new_class and new_section else None
                if section_id is None:
                    raise BadRequestException("Choose a valid class and section in this school.")
                user.student_profile.section_id = section_id
            for key, value in profile_changes.items():
                setattr(user.student_profile, key, value)

        self.db.flush()

        new_class_name = user.student_profile.class_name if user.student_profile else None
        new_section = user.student_profile.section if user.student_profile else None

        name_changed = (user.first_name != old_first_name) or (user.last_name != old_last_name)
        class_section_changed = (new_class_name != old_class_name) or (new_section != old_section)

        if new_class_name and new_section and (name_changed or class_section_changed):
            self.reassign_class_section_roll_numbers(
                new_class_name, new_section, school_id=school_id, section_id=user.student_profile.section_id,
            )
            if class_section_changed and old_class_name and old_section:
                self.reassign_class_section_roll_numbers(old_class_name, old_section, school_id=school_id, section_id=old_section_id)

        self.record_student_event(school_id, user.id, updated_by_id, "updated")
        self.db.commit()
        self.db.refresh(user)
        return user

    # ----------------------------------------------------
    # GENERAL USER OPERATIONS
    # ----------------------------------------------------
    def get_user_by_id(self, user_id: UUID) -> User:
        """Retrieve user with all profiles eager-loaded."""
        user = self.user_repo.get_by_id_with_profiles(user_id)
        if not user:
            raise NotFoundException(f"User with ID '{user_id}' not found.")
        return user

    def list_users(
        self,
        role: UserRole | None = None,
        is_active: bool | None = None,
        search: str | None = None,
        page: int = 1,
        page_size: int = 20,
    ) -> tuple[list[User], int]:
        """List users with role filters, search, and pagination."""
        skip = (page - 1) * page_size
        return self.user_repo.list_users(
            role=role,
            is_active=is_active,
            search=search,
            skip=skip,
            limit=page_size,
        )

    def update_user(
        self,
        user_id: UUID,
        data: UserUpdate,
        updated_by_id: UUID | None = None,
    ) -> User:
        """Update user general details and role profile details."""
        user = self.get_user_by_id(user_id)

        if data.email is not None and (user.email is None or data.email.lower() != user.email.lower()):
            self.verify_email_available(data.email, exclude_user_id=user_id)
            user.email = data.email

        if data.login_mobile is not None and data.login_mobile != user.login_mobile:
            self.verify_mobile_available(data.login_mobile, exclude_user_id=user_id)
            user.login_mobile = data.login_mobile

        if data.first_name is not None:
            user.first_name = data.first_name
        if data.last_name is not None:
            user.last_name = data.last_name
        if data.password is not None:
            user.password_hash = hash_password(data.password)
        if data.is_active is not None:
            user.is_active = data.is_active

        user.updated_by = updated_by_id
        user.updated_at = datetime.now(timezone.utc)

        if data.principal_profile and user.principal_profile:
            for key, value in data.principal_profile.model_dump(exclude_unset=True).items():
                setattr(user.principal_profile, key, value)
        elif data.staff_profile and user.staff_profile:
            for key, value in data.staff_profile.model_dump(exclude_unset=True).items():
                setattr(user.staff_profile, key, value)
        elif data.student_profile and user.student_profile:
            for key, value in data.student_profile.model_dump(exclude_unset=True).items():
                setattr(user.student_profile, key, value)

        self.db.commit()
        self.db.refresh(user)
        return user

    # ----------------------------------------------------
    # COMMON STATUS & DELETE
    # ----------------------------------------------------
    def change_user_status(
        self,
        user_id: UUID,
        is_active: bool,
        updated_by_id: UUID | None = None,
        *,
        school_scope: tuple[UUID, UserRole] | None = None,
    ) -> User:
        """Activate or deactivate a user account."""
        user = self.user_repo.get_by_id_with_profiles(user_id, school_scope=school_scope, lock=True)
        if not user:
            raise NotFoundException(f"User with ID '{user_id}' not found.")
        user.is_active = is_active
        user.updated_by = updated_by_id
        user.updated_at = datetime.now(timezone.utc)
        if school_scope is not None and school_scope[1] == UserRole.STUDENT:
            self.record_student_event(school_scope[0], user.id, updated_by_id, "activated" if is_active else "deactivated")
        self.db.commit()
        self.db.refresh(user)
        return user

    def soft_delete_user(
        self,
        user_id: UUID,
        deleted_by_id: UUID | None = None,
        *,
        school_scope: tuple[UUID, UserRole] | None = None,
    ) -> None:
        """Soft delete a user."""
        affected_timetables = []
        if school_scope is not None:
            if school_scope[1] == UserRole.STUDENT:
                self._lock_student_roster(school_scope[0])
            elif school_scope[1] == UserRole.STAFF:
                affected_timetables = TimetableService(self.db).lock_school_timetables(school_scope[0])
        user = self.user_repo.get_by_id_with_profiles(user_id, school_scope=school_scope, lock=True)
        if not user:
            raise NotFoundException(f"User with ID '{user_id}' not found.")

        class_name = user.student_profile.class_name if user.student_profile else None
        section = user.student_profile.section if user.student_profile else None
        is_student = user.role == UserRole.STUDENT

        self.user_repo.soft_delete(
            instance=user,
            deleted_by_id=deleted_by_id,
            autocommit=False,
        )

        if is_student and class_name and section and user.school_id:
            self.reassign_class_section_roll_numbers(
                class_name, section, school_id=user.school_id, section_id=user.student_profile.section_id,
            )
            self.record_student_event(user.school_id, user.id, deleted_by_id, "soft_deleted")
        elif user.role == UserRole.STAFF and user.school_id:
            # Nullify any assignments referring to this deleted teacher/staff member
            self.db.query(ClassSubject).filter(ClassSubject.school_id == user.school_id, ClassSubject.teacher_id == user_id).update(
                {"teacher_id": None}, synchronize_session=False
            )
            self.db.query(Section).filter(Section.school_id == user.school_id, Section.class_teacher_id == user_id).update(
                {"class_teacher_id": None}, synchronize_session=False
            )
            changed = self.db.query(TimetableEntry).filter(TimetableEntry.school_id == user.school_id, TimetableEntry.teacher_user_id == user_id).update(
                {"teacher_user_id": None}, synchronize_session=False
            )
            if changed:
                for timetable in affected_timetables:
                    timetable.version = (timetable.version or 1) + 1
                    timetable.updated_by = deleted_by_id

        self.db.commit()
