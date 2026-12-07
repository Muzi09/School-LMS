from datetime import date
from types import SimpleNamespace
from unittest.mock import MagicMock
from uuid import uuid4

import pytest
from fastapi import HTTPException, Response
from fastapi.testclient import TestClient

from app.api.v1.endpoints.auth import _staff_role_classification, _wing_item, change_password
from app.core.database import get_db
from app.core.security import create_access_token, hash_password, verify_password
from app.main import app
from app.models import Gender, PrincipalProfile, SchoolClass, StaffProfile, StaffWing, User, UserRole, Wing, WingClass
from app.schemas.auth import ChangePasswordRequest


def test_staff_role_classification_variants():
    assert _staff_role_classification(True, False) == "Academic"
    assert _staff_role_classification(False, True) == "Non-Academic"
    assert _staff_role_classification(True, True) == "Both Academic and Non-Academic"
    assert _staff_role_classification(False, False) == "Staff"


def test_wing_item_sorts_active_classes_and_ignores_deleted():
    wid = uuid4()
    wing = SimpleNamespace(
        id=wid,
        name="Primary Wing",
        wing_classes=[
            SimpleNamespace(deleted_at=None, school_class=SimpleNamespace(name="Class 3", order_index=2, deleted_at=None)),
            SimpleNamespace(deleted_at=None, school_class=SimpleNamespace(name="Class 1", order_index=0, deleted_at=None)),
            SimpleNamespace(deleted_at="2026-01-01", school_class=SimpleNamespace(name="Class 2", order_index=1, deleted_at=None)),
        ],
    )
    item = _wing_item(wing)
    assert item.id == wid
    assert item.name == "Primary Wing"
    assert item.classes == ["Class 1", "Class 3"]


def test_change_password_unit_validation_and_success():
    user = SimpleNamespace(
        id=uuid4(),
        password_hash=hash_password("OldSecret123!"),
        updated_by=None,
    )
    db = MagicMock()
    response = Response()

    with pytest.raises(HTTPException) as wrong_exc:
        change_password(
            ChangePasswordRequest(
                current_password="WrongPassword!",
                new_password="NewSecret123!",
                confirm_password="NewSecret123!",
            ),
            user,
            response,
            db,
        )
    assert wrong_exc.value.status_code == 400

    with pytest.raises(HTTPException) as mismatch_exc:
        change_password(
            ChangePasswordRequest(
                current_password="OldSecret123!",
                new_password="NewSecret123!",
                confirm_password="DifferentSecret!",
            ),
            user,
            response,
            db,
        )
    assert mismatch_exc.value.status_code == 400

    res = change_password(
        ChangePasswordRequest(
            current_password="OldSecret123!",
            new_password="NewSecret123!",
            confirm_password="NewSecret123!",
        ),
        user,
        response,
        db,
    )
    assert res.message == "Password updated successfully."
    assert verify_password("NewSecret123!", user.password_hash)
    db.commit.assert_called_once()


def _client(db):
    def override():
        yield db

    app.dependency_overrides[get_db] = override
    return TestClient(app, base_url="http://localhost:5173")


def test_my_profile_and_change_password_for_staff_and_principal(db, school, school_actor):
    school_actor.password_hash = hash_password("PrincipalPass1!")
    wing = Wing(school_id=school.id, name="Middle Wing", order_index=0)
    db.add(wing)
    db.flush()

    school_class = db.query(SchoolClass).filter_by(school_id=school.id).first()
    db.add(WingClass(school_id=school.id, wing_id=wing.id, class_id=school_class.id))

    staff_id = uuid4()
    staff = User(
        id=staff_id,
        first_name="Asha",
        last_name="Patel",
        email=f"asha-{staff_id.hex[:6]}@example.com",
        login_mobile="9876543210",
        role=UserRole.STAFF,
        is_active=True,
        password_hash=hash_password("StaffPass123!"),
    )
    db.add(staff)
    db.flush()

    staff_profile = StaffProfile(
        user_id=staff.id,
        school_id=school.id,
        roll_no="2026STF011",
        gender=Gender.FEMALE,
        date_of_birth=date(1992, 5, 10),
        designation="Science Coordinator",
        tag="Science Coordinator",
        is_academic=True,
        is_non_academic=True,
        working_shifts=[{"start_time": "08:00", "end_time": "14:00"}],
        status="ACTIVE",
    )
    db.add(staff_profile)
    db.flush()
    db.add(StaffWing(school_id=school.id, staff_profile_id=staff_profile.id, wing_id=wing.id))
    db.commit()

    staff_headers = {"Authorization": f"Bearer {create_access_token({'sub': str(staff.id)})}"}
    principal_headers = {"Authorization": f"Bearer {create_access_token({'sub': str(school_actor.id)})}"}

    try:
        with _client(db) as client:
            staff_res = client.get("/api/v1/auth/profile", headers=staff_headers)
            assert staff_res.status_code == 200, staff_res.text
            staff_body = staff_res.json()
            assert staff_body["full_name"] == "Asha Patel"
            assert staff_body["designation"] == "Science Coordinator"
            assert staff_body["staff_details"]["staff_id"] == "2026STF011"
            assert staff_body["staff_details"]["gender_label"] == "Female"
            assert staff_body["staff_details"]["role_classification"] == "Both Academic and Non-Academic"
            assert staff_body["staff_details"]["wings"] == [
                {"id": str(wing.id), "name": "Middle Wing", "classes": [school_class.name]}
            ]
            assert staff_body["staff_details"]["working_shifts"] == [{"start_time": "08:00", "end_time": "14:00"}]

            principal_res = client.get("/api/v1/auth/profile", headers=principal_headers)
            assert principal_res.status_code == 200, principal_res.text
            principal_body = principal_res.json()
            assert principal_body["designation"] == "Principal"
            assert principal_body["staff_details"] is None
            assert principal_body["principal_details"]["school_name"] == school.name
            assert principal_body["principal_details"]["wings"] == [
                {
                    "id": str(wing.id),
                    "name": "Middle Wing",
                    "classes": [
                        {
                            "id": str(school_class.id),
                            "name": school_class.name,
                            "sections": ["A"],
                        }
                    ],
                }
            ]

            wrong_pw = client.post(
                "/api/v1/auth/change-password",
                headers=staff_headers,
                json={
                    "current_password": "WrongPassword1!",
                    "new_password": "NewStaffPass123!",
                    "confirm_password": "NewStaffPass123!",
                },
            )
            assert wrong_pw.status_code == 400

            ok_pw = client.post(
                "/api/v1/auth/change-password",
                headers=staff_headers,
                json={
                    "current_password": "StaffPass123!",
                    "new_password": "NewStaffPass123!",
                    "confirm_password": "NewStaffPass123!",
                },
            )
            assert ok_pw.status_code == 200

            login_res = client.post(
                "/api/v1/auth/login",
                json={"email": staff.email, "password": "NewStaffPass123!"},
            )
            assert login_res.status_code == 200
    finally:
        app.dependency_overrides.pop(get_db, None)
