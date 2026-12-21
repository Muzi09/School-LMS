from datetime import date, datetime, timezone
from uuid import uuid4
import pytest

from fastapi.testclient import TestClient

from app.core.database import get_db
from app.core.security import create_access_token, hash_password
from app.main import app
from app.models import Gender, PrincipalProfile, School, StaffProfile, StudentProfile, User, UserRole
from app.models.student_record_event import StudentRecordEvent

ORIGIN = "http://localhost:5173"


def _user(db, role, school_id, name, password_hash=None):
    uid = uuid4()
    user = User(
        id=uid, first_name=name, last_name="Example", email=f"{uid.hex}@example.com",
        login_mobile=str(uid.int)[-15:], role=role, is_active=True, password_hash=password_hash,
    )
    db.add(user)
    db.flush()
    profile_data = {"user_id": uid, "school_id": school_id}
    if role == UserRole.PRINCIPAL:
        db.add(PrincipalProfile(**profile_data, school_setup_completed=True))
    elif role == UserRole.STUDENT:
        db.add(StudentProfile(
            **profile_data, roll_no="20", gender=next(iter(Gender)), date_of_birth=date(2012, 1, 1),
            class_name="Grade 6", section="A", house="Green", father_first_name="Parent", father_last_name="Example",
        ))
    elif role == UserRole.STAFF:
        db.add(StaffProfile(**profile_data, roll_no="STAFF-1", status="ACTIVE", gender=next(iter(Gender)), date_of_birth=date(1980, 1, 1)))
    db.flush()
    return user


def _finish_free_schedule(db, school_id, timetable, teacher):
    from app.models import Section
    from app.models.timetable import TimetablePeriod
    db.query(Section).filter_by(school_id=school_id).one().class_teacher_id = teacher.id
    db.query(TimetablePeriod).filter_by(timetable_id=timetable.id, is_break=False).update({"period_type": "FREE"})
    db.commit()


def _client(db):
    def override():
        yield db
    app.dependency_overrides[get_db] = override
    return TestClient(app, base_url=ORIGIN)


@pytest.mark.parametrize("with_archived_wing", [False, True])
def test_extend_teacher_hours_from_staff_form(db, school, school_actor, with_archived_wing):
    from app.models.staff import StaffWing
    from app.models.wing import Wing

    teacher = _user(db, UserRole.STAFF, school.id, "Teacher")
    teacher.staff_profile.status = "PENDING_ACTIVATION"
    teacher.staff_profile.working_shifts = [{"start_time": "08:00", "end_time": "14:00"}]
    wing = Wing(school_id=school.id, name="Middle")
    db.add(wing)
    db.flush()
    db.add(StaffWing(school_id=school.id, staff_profile_id=teacher.staff_profile.id, wing_id=wing.id))
    if with_archived_wing:
        archived_wing = Wing(school_id=school.id, name="Archived", deleted_at=datetime.now(timezone.utc))
        db.add(archived_wing)
        db.flush()
        db.add(StaffWing(school_id=school.id, staff_profile_id=teacher.staff_profile.id, wing_id=archived_wing.id))
    db.commit()

    path = f"/api/v1/staff/{teacher.id}"
    headers = {"Authorization": f"Bearer {create_access_token({'sub': str(school_actor.id)})}"}
    shifts = [{"start_time": "08:00", "end_time": "16:00"}]
    wing_ids = sorted(str(wing_id) for wing_id in teacher.staff_profile.assigned_wing_ids)
    payload = {
        "first_name": teacher.first_name,
        "last_name": teacher.last_name,
        "login_mobile": teacher.login_mobile,
        "email": teacher.email,
        "profile": {
            "roll_no": teacher.staff_profile.roll_no,
            "gender": teacher.staff_profile.gender,
            "date_of_birth": teacher.staff_profile.date_of_birth.isoformat(),
            "tag": "Teacher",
            "designation": "Teacher",
            "is_academic": True,
            "is_non_academic": False,
            "assigned_wing_ids": wing_ids,
            "working_shifts": shifts,
        },
    }
    try:
        with _client(db) as client:
            preview = client.post(f"{path}/impact", headers=headers, json=payload)
            assert preview.status_code == 200, preview.text
            assert preview.json() == {"duties": [], "lessons": [], "published": []}

            saved = client.put(path, headers=headers, json=payload)
            assert saved.status_code == 200, saved.text
            assert saved.json()["staff_profile"]["working_shifts"] == shifts

            reloaded = client.get(path, headers=headers)
            assert reloaded.status_code == 200, reloaded.text
            assert reloaded.json()["staff_profile"]["working_shifts"] == shifts
            assert sorted(reloaded.json()["staff_profile"]["assigned_wing_ids"]) == wing_ids

            payload["profile"]["assigned_wing_ids"] = [str(uuid4())]
            rejected = client.put(path, headers=headers, json=payload)
            assert rejected.status_code == 400, rejected.text
            assert rejected.json()["detail"] == "Select unique wings from the staff member’s school."
    finally:
        app.dependency_overrides.pop(get_db, None)


@pytest.mark.parametrize("deactivate_before_setup", [False, True])
def test_pending_grants_at_first_login(db, school, school_actor, deactivate_before_setup):
    from app.api.deps import get_user_repository, get_user_service

    teacher = _user(db, UserRole.STAFF, school.id, "Invited")
    teacher.staff_profile.status = "PENDING_ACTIVATION"
    token, _ = get_user_service(get_user_repository(db), db).generate_staff_setup_token(teacher.id)
    db.commit()
    principal = {"Authorization": f"Bearer {create_access_token({'sub': str(school_actor.id)})}"}
    access = f"/api/v1/staff/access/{teacher.id}"
    status = f"/api/v1/staff/{teacher.id}/status"
    grant = {"manage_staff": True, "timetable_level": 2, "access_version": 0}
    password = "synthetic setup password"
    try:
        with _client(db) as client:
            def roster():
                return {row["id"]: row for row in client.get("/api/v1/staff/access", headers=principal).json()}

            assert roster()[str(teacher.id)]["status"] == "PENDING_ACTIVATION"
            assert client.put(access, headers=principal, json=grant).status_code == 200
            if deactivate_before_setup:
                assert client.patch(status, headers=principal, json={"is_active": False}).status_code == 200
                assert str(teacher.id) not in roster()
                assert client.put(access, headers=principal, json=grant).status_code == 404
                assert client.patch(status, headers=principal, json={"is_active": True}).status_code == 200
                assert client.put(access, headers=principal, json={**grant, "access_version": 1}).status_code == 409
            assert client.post("/api/v1/staff/setup", json={"token": token, "password": password}).status_code == 200
            assert roster()[str(teacher.id)]["status"] == "ACTIVE"
            login = client.post("/api/v1/auth/login", json={"email": teacher.email, "password": password})
            assert login.status_code == 200
            permissions = set(login.json()["user"]["permissions"])
            elevated = {"MANAGE_TIMETABLE", "EXPORT_TIMETABLE", "MANAGE_STAFF"}
            assert permissions & elevated == (set() if deactivate_before_setup else elevated)
    finally:
        app.dependency_overrides.pop(get_db, None)


def test_staff_access_grants_and_revocation_apply_to_existing_session(db, school, school_actor):
    from app.services.timetable_service import TimetableService

    teacher = _user(db, UserRole.STAFF, school.id, "Coordinator")
    other = School(name="Other school", code=f"OTHER-{uuid4().hex[:8]}", setup_completed=True)
    db.add(other)
    db.flush()
    outsider = _user(db, UserRole.STAFF, other.id, "Outside")
    timetable = TimetableService(db).get_active_timetable(school.id)
    admin = {"Authorization": f"Bearer {create_access_token({'sub': str(school_actor.id)})}"}
    staff = {"Authorization": f"Bearer {create_access_token({'sub': str(teacher.id)})}"}
    path = f"/api/v1/staff/access/{teacher.id}"
    export = f"/api/v1/timetable/{timetable.id}/export-excel"
    grant = {"manage_staff": False, "timetable_level": 1, "access_version": 0}
    try:
        with _client(db) as client:
            assert client.get("/api/v1/staff/access", headers=staff).status_code == 403
            assert client.get("/api/v1/staff/options", headers=staff).status_code == 403
            assert client.get("/api/v1/students", headers=staff).status_code == 403
            assert client.put(path, headers=staff, json=grant).status_code == 403
            assert client.put(f"/api/v1/staff/access/{outsider.id}", headers=admin, json=grant).status_code == 404
            assert client.post(export, headers=staff, json={}).status_code == 403
            assert client.put(path, headers=admin, json=grant).status_code == 200
            assert client.post(export, headers=staff, json={}).status_code == 400
            _finish_free_schedule(db, school.id, timetable, teacher)
            TimetableService(db).publish_timetable(school.id, timetable.id, school_actor.id, timetable.version)
            assert client.post(export, headers=staff, json={}).status_code == 200
            assert "EXPORT_TIMETABLE" in client.get("/api/v1/auth/me", headers=staff).json()["permissions"]
            assert client.put(path, headers=admin, json=grant).status_code == 409
            grant.update(access_version=1, timetable_level=2, manage_staff=True)
            assert client.put(path, headers=admin, json=grant).status_code == 200
            assert client.get("/api/v1/staff", headers=staff).status_code == 200
            options = client.get("/api/v1/staff/options", headers=staff)
            assert options.status_code == 200
            assert isinstance(options.json()["wings"], list)
            assert all(set(wing) == {"id", "name"} for wing in options.json()["wings"])
            assert "MANAGE_TIMETABLE" in client.get("/api/v1/auth/me", headers=staff).json()["permissions"]
            grant.update(access_version=2, timetable_level=0, manage_staff=False)
            assert client.put(path, headers=admin, json=grant).status_code == 200
            assert client.post(export, headers=staff, json={}).status_code == 403
            assert client.get("/api/v1/staff", headers=staff).status_code == 403
            grant.update(access_version=3, timetable_level=2, manage_staff=True)
            assert client.put(path, headers=admin, json=grant).status_code == 200
            teacher.is_active = False
            db.commit()
            teacher.is_active = True
            db.commit()
            db.expire_all()
            assert "EXPORT_TIMETABLE" not in client.get("/api/v1/auth/me", headers=staff).json()["permissions"]
    finally:
        app.dependency_overrides.pop(get_db, None)


def test_class_teacher_assignment_is_returned_to_both_timetable_views(db, school, school_actor):
    from app.models import Section

    section = db.query(Section).filter_by(school_id=school.id).one()
    teacher = _user(db, UserRole.STAFF, school.id, "Class teacher")
    teacher.staff_profile.is_academic = True
    db.flush()
    headers = {"Authorization": f"Bearer {create_access_token({'sub': str(school_actor.id)})}"}

    try:
        with _client(db) as client:
            wing = client.post("/api/v1/school/wings", headers=headers, json={
                "name": "Middle", "class_ids": [str(section.class_id)],
            })
            assert wing.status_code == 201
            assignment = client.put(f"/api/v1/school/sections/{section.id}/class-teacher",
                                    headers=headers, json={"class_teacher_id": str(teacher.id)})
            assert assignment.status_code == 200
            response = client.get("/api/v1/timetable/class-wise", headers=headers)
            assert response.status_code == 200
            data = response.json()
            summary = next(s for wing in data["wings"] for grade in wing["classes"]
                           for s in grade["sections"] if s["id"] == str(section.id))
            assert summary["class_teacher_id"] == str(teacher.id)
            assert summary["class_teacher_name"] == "Class teacher Example"
            teacher_summary = next(t for t in data["eligible_teachers"] if t["id"] == str(teacher.id))
            assert [(row["section_id"], row["label"]) for row in teacher_summary["class_teacher_of"]] == [
                (str(section.id), "Grade 6 A"),
            ]
    finally:
        app.dependency_overrides.pop(get_db, None)


def test_school_rosters_and_mutations_are_scoped(db, school):
    other = School(name="Second school", code=f"OTHER-{uuid4().hex[:8]}", setup_completed=True)
    db.add(other)
    db.flush()
    principal = _user(db, UserRole.PRINCIPAL, school.id, "Principal")
    own_student = _user(db, UserRole.STUDENT, school.id, "Zoe")
    other_student = _user(db, UserRole.STUDENT, other.id, "Zoe")
    own_staff = _user(db, UserRole.STAFF, school.id, "Teacher")
    other_staff = _user(db, UserRole.STAFF, other.id, "Teacher")
    headers = {"Authorization": f"Bearer {create_access_token({'sub': str(principal.id)})}"}
    client = _client(db)
    try:
        for collection, local, different in (
            ("students", own_student, other_student),
            ("staff", own_staff, other_staff),
        ):
            root = f"/api/v1/{collection}"
            assert client.get(root).status_code == 401
            roster = client.get(root, headers=headers)
            assert roster.status_code == 200
            assert {item["id"] for item in roster.json()["items"]} == {str(local.id)}
            assert client.get(f"{root}/{local.id}", headers=headers).status_code == 200
            assert client.get(f"{root}/{different.id}", headers=headers).status_code == 404
            assert client.put(f"{root}/{different.id}", json={"first_name": "Changed"}, headers=headers).status_code == 404
            assert client.patch(f"{root}/{different.id}/status", json={"is_active": False}, headers=headers).status_code == 404
            assert client.delete(f"{root}/{different.id}", headers=headers).status_code == 404

        assert client.patch(f"/api/v1/students/{own_staff.id}/status", json={"is_active": False}, headers=headers).status_code == 404
        assert client.post(f"/api/v1/staff/{other_staff.id}/resend-setup", headers=headers).status_code == 404
        updated = client.put(f"/api/v1/students/{own_student.id}", json={"first_name": "Amy"}, headers=headers)
        assert updated.status_code == 200
        assert updated.json()["student_profile"]["roll_no"] == "1"
        assert other_student.student_profile.roll_no == "20"
        roster_item = client.get("/api/v1/students", headers=headers).json()["items"][0]
        assert {"email", "login_mobile"}.isdisjoint(roster_item)
        assert {"date_of_birth", "father_first_name"}.isdisjoint(roster_item["student_profile"])
        staff_headers = {"Authorization": f"Bearer {create_access_token({'sub': str(own_staff.id)})}"}
        export_path = f"/api/v1/students/{own_student.id}/export"
        assert client.get(export_path, headers=staff_headers).status_code == 403
        assert client.get(f"/api/v1/students/{other_student.id}/export", headers=headers).status_code == 404
        exported = client.get(export_path, headers=headers)
        assert exported.status_code == 200
        assert exported.headers["cache-control"] == "no-store"
        assert exported.json()["id"] == str(own_student.id)
        events = db.query(StudentRecordEvent).filter_by(school_id=school.id, student_id=own_student.id).all()
        assert {event.action for event in events} >= {"detail_viewed", "exported"}
    finally:
        app.dependency_overrides.clear()
        client.close()


def test_bell_schedule_save_accepts_new_setup_and_rejects_stale_version(db, school, school_actor):
    from app.models import Section
    from app.services.timetable_service import TimetableService

    timetable = TimetableService(db).get_active_timetable(school.id)
    section = db.query(Section).filter_by(school_id=school.id).one()
    headers = {"Authorization": f"Bearer {create_access_token({'sub': str(school_actor.id)})}"}
    client = _client(db)
    try:
        snapshot = client.get(
            "/api/v1/timetable/setups/editor", params={"timetable_id": str(timetable.id)}, headers=headers
        ).json()
        original = snapshot["setups"][0]
        draft_id = f"draft-{uuid4()}"
        schedule = {
            "id": "regular",
            "days": ["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY"],
            "periods": [{"period_number": 1, "start_time": "08:30", "end_time": "09:15", "type": "CLASS"}],
        }
        payload = {
            "timetable_id": str(timetable.id),
            "timetable_version": snapshot["timetable_version"],
            "setups": [
                {**original, "schedules": [schedule]},
                {"id": draft_id, "name": "New bell", "version": 1, "schedules": [schedule]},
            ],
            "assignments": [{"setup_id": draft_id, "target_type": "SECTION", "target_id": str(section.id)}],
        }
        saved = client.post("/api/v1/timetable/setups/batch-save", json=payload, headers=headers)
        assert saved.status_code == 200, saved.text
        new_setup = next(setup for setup in saved.json() if setup["name"] == "New bell")
        assert new_setup["id"] != draft_id
        assert new_setup["assigned_section_ids"] == [str(section.id)]
        stale = client.post("/api/v1/timetable/setups/batch-save", json=payload, headers=headers)
        assert stale.status_code == 409
    finally:
        app.dependency_overrides.clear()
        client.close()


def test_browser_session_is_opaque_and_revoked_on_sign_out(db, school):
    password = "synthetic integration test password"
    principal = _user(db, UserRole.PRINCIPAL, school.id, "Principal", hash_password(password))
    client = _client(db)
    try:
        assert client.post("/api/v1/auth/quick-login").status_code == 410
        login = client.post(
            "/api/v1/auth/login", json={"email": principal.email, "password": password},
            headers={"Origin": ORIGIN, "X-LMS-Session": "browser"},
        )
        assert login.status_code == 200
        assert "access_token" not in login.json()
        assert "HttpOnly" in login.headers["set-cookie"]
        assert client.get("/api/v1/auth/me").json()["id"] == str(principal.id)
        assert client.post("/api/v1/auth/logout").status_code == 403
        assert client.post("/api/v1/auth/logout", headers={"Origin": ORIGIN}).status_code == 204
        assert client.get("/api/v1/auth/me").status_code == 401
    finally:
        app.dependency_overrides.clear()
        client.close()


def test_mobile_sign_in_and_sign_out_for_school_roles(db, school):
    password = "synthetic mobile test password"
    digest = hash_password(password)
    try:
        with _client(db) as client:
            for role in (UserRole.PRINCIPAL, UserRole.STAFF, UserRole.STUDENT):
                user = _user(db, role, school.id, role.name, digest)
                credentials = {"email": user.email, "password": password}
                headers = {"X-LMS-Session": "mobile"}
                signed_in = client.post("/api/v1/auth/login", json=credentials, headers=headers)
                if role == UserRole.STUDENT:
                    assert signed_in.status_code == 403
                    continue
                assert signed_in.status_code == 200, signed_in.text
                result = signed_in.json()
                assert result["user"]["role"] == role
                assert result["user"]["school_name"] == school.name
                assert result["expires_in"] > 0
                assert "set-cookie" not in signed_in.headers
                auth = {"Authorization": "Bearer " + result["access_token"]}
                assert client.get("/api/v1/auth/me", headers=auth).json()["id"] == str(user.id)
                if role == UserRole.STAFF:
                    user.staff_profile.is_academic = False
                    db.commit()
                    assert client.get("/api/v1/auth/me", headers=auth).status_code == 200
                    assert client.post("/api/v1/auth/login", json=credentials, headers=headers).status_code == 200
                assert client.post("/api/v1/auth/logout", headers=auth).status_code == 204
                assert client.get("/api/v1/auth/me", headers=auth).status_code == 401
    finally:
        app.dependency_overrides.pop(get_db, None)


def test_chat_rest_retry_returns_the_same_message(db, school, school_actor):
    staff = _user(db, UserRole.STAFF, school.id, "Colleague")
    headers = {"Authorization": f"Bearer {create_access_token({'sub': str(school_actor.id)})}"}
    client = _client(db)
    try:
        conversation = client.post("/api/v1/chat/conversations", json={"user_id": str(staff.id)}, headers=headers)
        assert conversation.status_code == 201
        url = f"/api/v1/chat/conversations/{conversation.json()['id']}/messages"
        message = {"content": "Synthetic retry check", "client_message_id": str(uuid4())}
        first = client.post(url, json=message, headers=headers)
        retry = client.post(url, json=message, headers=headers)
        assert first.status_code == retry.status_code == 201
        assert first.json()["id"] == retry.json()["id"]
        assert [stored["id"] for stored in client.get(url, headers=headers).json()["messages"]] == [first.json()["id"]]
    finally:
        app.dependency_overrides.clear()
        client.close()


def test_publish_requires_the_reviewed_draft_version(db, school, school_actor):
    from app.schemas.timetable import TimetableUpdate
    from app.services.timetable_service import TimetableService

    service = TimetableService(db)
    timetable = service.get_active_timetable(school.id)
    headers = {"Authorization": f"Bearer {create_access_token({'sub': str(school_actor.id)})}"}
    client = _client(db)
    url = f"/api/v1/timetable/timetables/{timetable.id}"
    try:
        reviewed = client.get(f"{url}/publish-diff", headers=headers).json()["current_version"]
        service._touch_timetable(school.id, timetable.id, school_actor.id)
        db.commit()
        stale = client.post(f"{url}/publish", params={"expected_version": reviewed}, headers=headers)
        assert stale.status_code == 409
        current = client.get(f"{url}/publish-diff", headers=headers).json()["current_version"]
        assert client.post(f"{url}/publish", params={"expected_version": current}, headers=headers).status_code == 400
        _finish_free_schedule(db, school.id, timetable, _user(db, UserRole.STAFF, school.id, "Teacher"))
        success = client.post(f"{url}/publish", params={"expected_version": current}, headers=headers)
        assert success.status_code == 200
        published_version = success.json()["version"]
        assert client.post(f"{url}/publish", params={"expected_version": current}, headers=headers).status_code == 409
        confirmed = client.get(f"{url}/publish-diff", headers=headers).json()
        assert confirmed["published_version"] == confirmed["current_version"] == published_version
        assert not confirmed["can_publish"]
        assert client.post(f"{url}/publish", params={"expected_version": published_version}, headers=headers).status_code == 409

        service.update_timetable(school.id, timetable.id, TimetableUpdate(name="Revised timetable"), school_actor.id)
        latest = client.get(f"{url}/publish-diff", headers=headers).json()
        assert latest["published_version"] == published_version
        assert latest["current_version"] > published_version
        assert latest["can_publish"]
        assert latest["affected_teachers_count"] == 0
        replacement = client.post(f"{url}/publish", params={"expected_version": latest["current_version"]}, headers=headers)
        assert replacement.status_code == 200
        assert replacement.json()["version"] == latest["next_version"]

        other = service.duplicate_timetable(school.id, timetable.id, school_actor.id)
        service.publish_timetable(school.id, other.id, school_actor.id, other.version)
        republished = client.post(f"{url}/publish", params={"expected_version": latest["next_version"]}, headers=headers)
        assert republished.status_code == 200
        assert service.published_timetable(school.id)["id"] == timetable.id
    finally:
        app.dependency_overrides.clear()
        client.close()
