from datetime import datetime, time, timezone
from uuid import UUID

import pytest
from fastapi import HTTPException

from app.api.v1.endpoints import school_config as config
from app.models import SchoolClass, Section, Subject, Timetable, TimetableEntry, TimetablePeriod, Wing
from app.schemas.school_config import (
    ClassCreateRequest, ClassSubjectsAssignRequest, ClassToggleSharedRequest,
    ClassUpdateRequest, SectionCreateRequest, StructureReorderRequest, WingCreateRequest, WingUpdateRequest,
)


def test_wing_assignment_and_hierarchy_order(db, school, school_actor):
    grade = db.query(SchoolClass).filter_by(school_id=school.id).one()
    primary = UUID(config.create_wing(
        WingCreateRequest(name="Primary", class_ids=[grade.id]), school_actor, db,
    )["id"])
    with pytest.raises(HTTPException) as error:
        config.update_class(grade.id, ClassUpdateRequest(update_wing=True), school_actor, db)
    assert error.value.status_code == 400
    with pytest.raises(HTTPException) as error:
        config.delete_wing(primary, school_actor, db, destination_wing_id=None)
    assert error.value.status_code == 409

    other = UUID(config.create_class(
        ClassCreateRequest(name="Grade 5", wing_id=primary, initial_sections=["C", "B"]),
        school_actor, db,
    )["id"])
    upper = UUID(config.create_class(
        ClassCreateRequest(name="Grade 9", wing_id=primary), school_actor, db,
    )["id"])
    senior = UUID(config.create_wing(
        WingCreateRequest(name="Senior", class_ids=[upper]), school_actor, db,
    )["id"])
    initial = config.get_school_full_config(school_actor, db)
    assert [record.id for record in initial.classes] == [grade.id, other, upper]
    sections = next(record.sections for record in initial.classes if record.id == other)
    assert [section.name for section in sections] == ["C", "B"]

    config.reorder_wings(StructureReorderRequest(ids=[senior, primary]), school_actor, db)
    config.reorder_wing_classes(primary, StructureReorderRequest(ids=[other, grade.id]), school_actor, db)
    config.reorder_class_sections(
        other, StructureReorderRequest(ids=[sections[1].id, sections[0].id]), school_actor, db,
    )
    ordered = config.get_school_full_config(school_actor, db)
    assert [record.id for record in ordered.classes] == [upper, other, grade.id]
    assert ordered.wings[1].class_ids == [other, grade.id]
    assert [section.name for section in ordered.classes[1].sections] == ["B", "C"]


def test_last_class_moves_and_deletes_empty_source_wing(db, school, school_actor):
    grade = db.query(SchoolClass).filter_by(school_id=school.id).one()
    with pytest.raises(HTTPException, match="Select at least one class"):
        config.create_wing(WingCreateRequest(name="Empty"), school_actor, db)

    source = UUID(config.create_wing(
        WingCreateRequest(name="Primary", class_ids=[grade.id]), school_actor, db,
    )["id"])
    second = UUID(config.create_class(
        ClassCreateRequest(name="Grade 7", wing_id=source), school_actor, db,
    )["id"])
    third = UUID(config.create_class(
        ClassCreateRequest(name="Grade 8", wing_id=source), school_actor, db,
    )["id"])
    destination = UUID(config.create_wing(
        WingCreateRequest(name="New wing", class_ids=[third]), school_actor, db,
    )["id"])

    with pytest.raises(HTTPException, match="Select at least one class"):
        config.update_wing(destination, WingUpdateRequest(class_ids=[]), school_actor, db)

    config.update_class(grade.id, ClassUpdateRequest(wing_id=destination), school_actor, db)
    assert db.get(Wing, source).deleted_at is None
    config.update_class(second, ClassUpdateRequest(wing_id=destination), school_actor, db)
    assert db.get(Wing, source).deleted_at is not None

    school_config = config.get_school_full_config(school_actor, db)
    assert {wing.id: wing.class_ids for wing in school_config.wings} == {
        destination: [third, grade.id, second],
    }


def test_deleting_last_class_also_deletes_its_wing(db, school, school_actor):
    grade = db.query(SchoolClass).filter_by(school_id=school.id).one()
    wing_id = UUID(config.create_wing(
        WingCreateRequest(name="Primary", class_ids=[grade.id]), school_actor, db,
    )["id"])

    config.delete_class(grade.id, school_actor, db)

    assert grade.deleted_at is not None
    assert db.get(Wing, wing_id).deleted_at is not None


def test_deleting_wing_moves_classes_to_selected_destination(db, school, school_actor):
    grade = db.query(SchoolClass).filter_by(school_id=school.id).one()
    source = UUID(config.create_wing(
        WingCreateRequest(name="Primary", class_ids=[grade.id]), school_actor, db,
    )["id"])
    other = UUID(config.create_class(
        ClassCreateRequest(name="Grade 7", wing_id=source), school_actor, db,
    )["id"])
    destination = UUID(config.create_wing(
        WingCreateRequest(name="Senior", class_ids=[other]), school_actor, db,
    )["id"])

    with pytest.raises(HTTPException, match="Select a destination wing"):
        config.delete_wing(source, school_actor, db, destination_wing_id=None)

    result = config.delete_wing(source, school_actor, db, destination_wing_id=destination)

    assert result["moved_class_count"] == 1
    assert db.get(Wing, source).deleted_at is not None
    school_config = config.get_school_full_config(school_actor, db)
    assert {wing.id: wing.class_ids for wing in school_config.wings} == {
        destination: [other, grade.id],
    }


def test_deleted_timetable_entries_do_not_block_class_deletion(db, school, school_actor):
    grade = db.query(SchoolClass).filter_by(school_id=school.id).one()
    section = db.query(Section).filter_by(class_id=grade.id).one()
    subject = Subject(name="Archived subject", school_id=school.id)
    archived = Timetable(
        name="Archived timetable",
        school_id=school.id,
        deleted_at=datetime.now(timezone.utc),
        deleted_by=school_actor.id,
    )
    db.add_all([subject, archived])
    db.flush()
    period = TimetablePeriod(
        school_id=school.id,
        timetable_id=archived.id,
        period_number=1,
        start_time=time(8, 0),
        end_time=time(9, 0),
    )
    db.add(period)
    db.flush()
    db.add(TimetableEntry(
        school_id=school.id,
        timetable_id=archived.id,
        section_id=section.id,
        subject_id=subject.id,
        period_id=period.id,
        day_of_week="MONDAY",
    ))
    db.flush()

    config.delete_class(grade.id, school_actor, db)

    assert grade.deleted_at is not None


def test_live_timetable_entries_still_block_class_deletion(db, school, school_actor):
    grade = db.query(SchoolClass).filter_by(school_id=school.id).one()
    section = db.query(Section).filter_by(class_id=grade.id).one()
    timetable = db.query(Timetable).filter_by(school_id=school.id, deleted_at=None).one()
    subject = Subject(name="Current subject", school_id=school.id)
    db.add(subject)
    db.flush()
    period = TimetablePeriod(
        school_id=school.id,
        timetable_id=timetable.id,
        period_number=1,
        start_time=time(8, 0),
        end_time=time(9, 0),
    )
    db.add(period)
    db.flush()
    db.add(TimetableEntry(
        school_id=school.id,
        timetable_id=timetable.id,
        section_id=section.id,
        subject_id=subject.id,
        period_id=period.id,
        day_of_week="MONDAY",
    ))
    db.flush()

    with pytest.raises(HTTPException, match="active timetable entries"):
        config.delete_class(grade.id, school_actor, db)


def test_parallel_tracks_shared_subjects_and_new_sections(db, school, school_actor):
    grade = db.query(SchoolClass).filter_by(school_id=school.id).one()
    config.create_wing(WingCreateRequest(name="Middle", class_ids=[grade.id]), school_actor, db)
    science = Subject(name="Science", school_id=school.id)
    db.add(science)
    db.flush()
    config.assign_class_subjects(grade.id, ClassSubjectsAssignRequest(subject_ids=[science.id]), school_actor, db)

    a = db.query(Section).filter_by(class_id=grade.id, name="A").one()
    b = UUID(config.create_section(grade.id, SectionCreateRequest(name="B"), school_actor, db)["id"])
    config.set_parallel_subject(b, science.id, True, school_actor, db)
    assert a.parallel_subject_ids == [str(science.id)]
    c = UUID(config.create_section(grade.id, SectionCreateRequest(name="C"), school_actor, db)["id"])
    assert db.get(Section, c).parallel_subject_ids == [str(science.id)]

    config.toggle_class_shared_subjects(
        grade.id, ClassToggleSharedRequest(same_for_all_sections=False), school_actor, db,
    )
    config.set_parallel_subject(a.id, science.id, False, school_actor, db)
    assert db.get(Section, b).parallel_subject_ids == [str(science.id)]
    config.toggle_class_shared_subjects(
        grade.id, ClassToggleSharedRequest(same_for_all_sections=True, source_section_id=a.id), school_actor, db,
    )
    assert all(not section.parallel_subject_ids for section in db.query(Section).filter_by(class_id=grade.id))
