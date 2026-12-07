"""Integration regressions. Set LMS_TEST_DATABASE_URL to a migrated PostgreSQL *_test database."""
import json
from datetime import date, time
from types import SimpleNamespace
from uuid import uuid4

import pytest

from app.core.exceptions import BadRequestException, ScheduleConflictException
from app.models import School, SchoolClass, Section, Subject, User, UserRole, Gender, StaffProfile
from app.models.subject import ClassSubject
from app.models.wing import Wing, WingClass
from app.models.timetable import Timetable, TimetableEntry, TimetablePeriod, TimetableSetup, TimetableSetupAssignment
from app.schemas.timetable import BulkSlotAssignRequest, ConflictCheckRequest, MoveLessonRequest
from app.services.timetable_service import TimetableService


@pytest.fixture
def school_bells(db):
    def save(obj):
        db.add(obj)
        db.flush()
        return obj
    school = save(School(name="Bell test", code=uuid4().hex[:12]))
    sid = school.id
    tt = save(Timetable(name="Summer", school_id=sid, is_active=True))
    actor = save(User(first_name="Sam", last_name="Teacher", login_mobile=str(uuid4().int)[-15:],
                      role=UserRole.STAFF, is_active=True))
    save(StaffProfile(school_id=sid, user_id=actor.id, roll_no="A", gender=next(iter(Gender)),
                      date_of_birth=date(1980, 1, 1), is_academic=True))
    sub = save(Subject(school_id=sid, name="Maths"))
    sections, periods = [], []
    for i, (name, times) in enumerate([("Primary", [(8, 0, 8, 40), (9, 0, 9, 30)]),
                                         ("Senior", [(8, 30, 9, 20), (10, 0, 10, 20)])]):
        wing = save(Wing(school_id=sid, name=name))
        cls = save(SchoolClass(school_id=sid, name=name+" class"))
        save(WingClass(school_id=sid, wing_id=wing.id, class_id=cls.id))
        sec = save(Section(school_id=sid, class_id=cls.id, name="A"))
        save(ClassSubject(school_id=sid, section_id=sec.id, class_id=cls.id, subject_id=sub.id))
        sections.append(sec.id)
        setup = save(TimetableSetup(name=name, timetable_id=tt.id, school_id=sid, is_default=i == 0,
            applicable_days=json.dumps(["MONDAY", "SATURDAY"]), schedules_json=json.dumps([
                {"id": "regular", "days": ["MONDAY"]}, {"id": "sat", "days": ["SATURDAY"]}])))
        save(TimetableSetupAssignment(school_id=sid, timetable_id=tt.id, target_type="WING",
                                      target_id=wing.id, setup_id=setup.id))
        ids = []
        for schedule, (h, m, eh, em) in zip(("regular", "sat"), times):
            ids.append(save(TimetablePeriod(school_id=sid, timetable_id=tt.id, setup_id=setup.id, schedule_id=schedule,
                       period_number=1, label="P1", start_time=time(h,m), end_time=time(eh,em))).id)
        periods.append(ids)
    yield SimpleNamespace(db=db, service=TimetableService(db), school=sid, tt=tt.id, actor=actor.id,
                          subject=sub.id, sections=sections, periods=periods)



def assign(f, section, day, period, **kwargs):
    body = dict(timetable_id=f.tt, section_id=f.sections[section], teacher_user_id=f.actor,
                day_of_week=day, period_id=period, subject_id=f.subject)
    body.update(kwargs)
    return f.service.bulk_assign_slot(f.school, BulkSlotAssignRequest(**body), f.actor)


def test_save_across_weekday_and_saturday_and_remove_exact_lesson(school_bells):
    f = school_bells
    weekday, saturday = f.periods[0]
    assign(f, 0, "MONDAY", weekday, apply_days=["MONDAY", "SATURDAY"])
    assign(f, 1, "SATURDAY", f.periods[1][1])
    data = f.service.get_class_wise_timetable(f.school, timetable_id=f.tt)
    assert {(e["section_id"], e["day_of_week"], e["period"]["start_time"], e["period"]["end_time"])
            for e in data["entries"]} == {(f.sections[0], "MONDAY", "08:00", "08:40"),
            (f.sections[0], "SATURDAY", "09:00", "09:30"), (f.sections[1], "SATURDAY", "10:00", "10:20")}
    with pytest.raises(BadRequestException):
        assign(f, 1, "SATURDAY", saturday, subject_id=None)
    with pytest.raises(BadRequestException):
        assign(f, 0, "SATURDAY", weekday)
    with pytest.raises(ScheduleConflictException):
        assign(f, 1, "MONDAY", f.periods[1][0])
    # Simulate a legacy record stored against a different setup's P1.
    wrong = TimetableEntry(school_id=f.school, timetable_id=f.tt, section_id=f.sections[0],
             day_of_week="SATURDAY", period_id=f.periods[1][1], subject_id=f.subject)
    f.db.add(wrong)
    f.db.flush()
    f.service.validate_timetable_conflicts(f.school, f.tt)
    assert wrong.period_id == f.periods[1][1]
    assign(f, 0, "SATURDAY", saturday, subject_id=None)
    rows = f.db.query(TimetableEntry).filter_by(timetable_id=f.tt, deleted_at=None).all()
    assert {r.period_id for r in rows} == {weekday, f.periods[1][1]} and wrong in rows
    assert len(rows) == 3


def test_export_mixed_bells_preserves_weekday_specific_times_and_free_stretches(school_bells):
    from openpyxl import load_workbook
    from app.services.timetable_export_service import TimetableExportService

    f = school_bells
    profile = f.db.query(StaffProfile).filter_by(user_id=f.actor).one()
    profile.working_shifts = [{"start_time": "07:30", "end_time": "11:00"}]
    assign(f, 0, "MONDAY", f.periods[0][0], apply_days=["MONDAY", "SATURDAY"])
    assign(f, 1, "SATURDAY", f.periods[1][1])
    workbook = load_workbook(TimetableExportService(f.db).export_timetable_excel(f.school, f.tt))
    section_rows = list(workbook.worksheets[0].values)
    assert any("P1\n09:00–09:30" in row for row in section_rows)
    assert any("P1\n10:00–10:20" in row for row in section_rows)
    teacher_rows = list(workbook.worksheets[1].values)
    saturday = next(row for row in teacher_rows if row[0] == "Saturday")
    assert any("09:00–09:30" in str(cell) and "Maths" in str(cell) for cell in saturday)
    assert any("10:00–10:20" in str(cell) and "Senior" in str(cell) for cell in saturday)
    assert any("09:30–10:00" in str(cell) and "F2" in str(cell) for cell in saturday)
    assert any("Assigned 3" in str(row[0]) for row in teacher_rows)


def test_teacher_overlap_reports_the_booked_class_bell_in_preview_and_save(school_bells):
    f = school_bells
    requested, booked = (f.db.get(TimetablePeriod, ids[0]) for ids in f.periods)
    for section_id, grade in zip(f.sections, ("Grade 9", "Grade 11")):
        f.db.get(Section, section_id).school_class.name = grade
    requested.period_number, requested.start_time, requested.end_time = 5, time(10, 40), time(11, 20)
    booked.period_number, booked.start_time, booked.end_time = 4, time(11), time(12)
    f.db.flush()
    assign(f, 1, "MONDAY", booked.id)

    preview = f.service.check_slot_conflict(f.school, ConflictCheckRequest(
        timetable_id=f.tt, teacher_user_id=f.actor, day_of_week="MONDAY", period_id=requested.id,
    ))
    with pytest.raises(ScheduleConflictException) as rejected:
        assign(f, 0, "MONDAY", requested.id)
    assert preview["has_conflict"]
    assert preview["message"] == rejected.value.message
    assert "Grade 11 A on Monday, P4 (11:00 AM – 12:00 PM)" in preview["message"]
    assert preview["conflicting_entry"]["period_number"] == rejected.value.details["period"] == 4
    assert rejected.value.details["start_time"] == "11:00"
    assert rejected.value.details["end_time"] == "12:00"
    assert f.db.query(TimetableEntry).filter_by(timetable_id=f.tt).one().period_id == booked.id


def test_move_and_failed_swap_preserve_source(school_bells):
    f = school_bells
    assign(f, 0, "MONDAY", f.periods[0][0])
    source = f.db.query(TimetableEntry).filter_by(timetable_id=f.tt).one()
    body = dict(timetable_id=f.tt, source_section_id=f.sections[0], source_day="MONDAY", source_period_id=f.periods[0][0],
                section_id=f.sections[1], day_of_week="SATURDAY", period_id=f.periods[1][0])
    with pytest.raises(BadRequestException):
        f.service.move_lesson(f.school, source.id, MoveLessonRequest(**body), f.actor)
    assert source.deleted_at is None and source.period_id == f.periods[0][0]
    body["period_id"] = f.periods[1][1]
    assign(f, 1, "SATURDAY", body["period_id"])
    target = f.db.query(TimetableEntry).filter_by(timetable_id=f.tt, section_id=f.sections[1]).one()
    body["expected_target_id"] = target.id
    f.service.move_lesson(f.school, source.id, MoveLessonRequest(**body), f.actor)
    assert source.section_id == f.sections[1] and source.period_id == f.periods[1][1]
    assert target.section_id == f.sections[0] and target.period_id == f.periods[0][0]


def test_live_dashboard_keeps_the_published_schedule_after_a_draft_edit(school_bells):
    f = school_bells
    from app.models.staff import StaffWing
    profile = f.db.query(StaffProfile).filter_by(user_id=f.actor).one()
    for wing in f.db.query(Wing).filter_by(school_id=f.school):
        f.db.add(StaffWing(staff_profile_id=profile.id, school_id=f.school, wing_id=wing.id))
    for section in f.db.query(Section).filter_by(school_id=f.school):
        section.class_teacher_id = f.actor
    for allocation in f.db.query(ClassSubject).filter_by(school_id=f.school):
        allocation.teacher_id = f.actor
    for period in f.db.query(TimetablePeriod).filter_by(timetable_id=f.tt):
        if period.id != f.periods[0][0]:
            period.period_type = "FREE"
    f.db.commit()
    assign(f, 0, "MONDAY", f.periods[0][0])
    assert f.service.published_timetable(f.school) == {"published": False}
    version = f.db.get(Timetable, f.tt).version
    f.service.publish_timetable(f.school, f.tt, f.actor, version)
    published = f.service.live_dashboard(f.school, f.tt)
    assert published["published"] and published["active"]
    assert published["lessons"][0]["teacher_id"] == str(f.actor)
    assign(f, 0, "MONDAY", f.periods[0][0], subject_id=None)
    assert f.service.published_timetable(f.school) == published
    assert any(slot["lessons"] for slot in published["slots"])
    assert published["grid"]["entries"]
    with pytest.raises(BadRequestException):
        f.service.publish_timetable(f.school, f.tt, f.actor, f.db.get(Timetable, f.tt).version)
    assert f.service.published_timetable(f.school) == published
    f.db.get(TimetablePeriod, f.periods[0][0]).period_type = "FREE"
    f.db.commit()
    f.service.publish_timetable(f.school, f.tt, f.actor, f.db.get(Timetable, f.tt).version)
    replacement = f.service.published_timetable(f.school)
    assert replacement["version"] > published["version"]
    assert not replacement["lessons"] and not replacement["grid"]["entries"]
    assert not any(slot["lessons"] for slot in replacement["slots"])

def test_staff_impact_previews_without_changing_assignments(school_bells):
    from app.models.staff import StaffWing
    from app.schemas.staff import StaffUpdate
    from app.services.staff_impact import staff_impact
    f = school_bells
    user = f.db.get(User, f.actor)
    profile = user.staff_profile
    profile.working_shifts = [{"start_time": "07:00", "end_time": "15:00"}]
    wings = f.db.query(Wing).filter_by(school_id=f.school).order_by(Wing.name).all()
    for wing in wings:
        f.db.add(StaffWing(school_id=f.school, wing_id=wing.id, staff_profile_id=profile.id))
    f.db.get(Section, f.sections[0]).class_teacher_id = user.id
    for row in f.db.query(ClassSubject).filter_by(school_id=f.school):
        row.teacher_id = user.id
    f.db.commit()
    assign(f, 0, "MONDAY", f.periods[0][0])
    assign(f, 1, "SATURDAY", f.periods[1][1])

    def preview(**fields):
        return staff_impact(f.db, f.school, user, StaffUpdate.model_validate(fields))

    deactivated = preview(is_active=False)
    assert len(deactivated["duties"]) == 3
    assert len(deactivated["lessons"]) == 2
    clipped = preview(profile={"working_shifts": [{"start_time":"08:15","end_time":"15:00"}]})
    assert len(clipped["lessons"]) == 1 and "Monday 08:00" in clipped["lessons"][0]
    moved = preview(profile={"assigned_wing_ids": [wings[1].id]})
    assert len(moved["lessons"]) == len(moved["duties"]) == 1
    assert "Primary" in moved["lessons"][0]
    assert not any(preview(profile={"working_shifts":[{"start_time":"06:00","end_time":"16:00"}]}).values())
    assert user.is_active and profile.working_shifts[0]["start_time"] == "07:00"
