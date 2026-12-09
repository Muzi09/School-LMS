import importlib.util
from pathlib import Path
from uuid import uuid4

from app.api.v1.endpoints.school_config import (
    _format_subject_response,
    assign_class_subjects,
    get_school_classes,
    split_subject,
)
from app.models import SchoolClass, Section, Subject
from app.models.subject import ClassSubject
from app.schemas.school_config import ClassSubjectsAssignRequest, SubjectSplitRequest
from app.services.timetable_service import TimetableService


def test_saved_group_option_is_scoped_to_each_class():
    path = Path(__file__).resolve().parents[1] / "alembic" / "versions" / "0a1b2c3d4e5f_class_scoped_subject_splits.py"
    spec = importlib.util.spec_from_file_location("class_scoped_split_migration", path)
    migration = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(migration)
    subject, replacement, first, second, first_class, second_class = [uuid4() for _ in range(6)]
    option_id = uuid4()
    options = [{"id": str(option_id), "subject_id": str(subject),
                "section_ids": [str(first), str(second)]}]
    updated = migration._remap_options(
        options, {str(first): str(first_class), str(second): str(second_class)},
        {(str(subject), str(second_class)): str(replacement)}, {},
    )
    assert len(updated) == 2
    assert updated[0]["subject_id"] == str(subject)
    assert updated[0]["section_ids"] == [str(first)]
    assert updated[1]["subject_id"] == str(replacement)
    assert updated[1]["section_ids"] == [str(second)]
    assert updated[1]["id"] != str(option_id)


def test_subject_response_only_contains_parts_for_its_class():
    school_id, grade_nine, grade_ten = uuid4(), uuid4(), uuid4()
    science = Subject(id=uuid4(), school_id=school_id, name="Science", category="academic",
                      is_academic=True, is_split=False, order_index=0)
    science.child_subjects = [
        Subject(id=uuid4(), school_id=school_id, name="Biology", parent_id=science.id,
                split_class_id=grade_nine, category="academic", is_academic=True, order_index=0),
    ]
    nine = _format_subject_response(science, class_id=grade_nine)
    ten = _format_subject_response(science, class_id=grade_ten)
    assert nine.is_split and [part.name for part in nine.child_subjects] == ["Biology"]
    assert not ten.is_split and ten.child_subjects == []


def test_split_only_changes_selected_class_and_readd_starts_fresh(db, school, school_actor):
    grade_nine = db.query(SchoolClass).filter_by(school_id=school.id).first()
    grade_ten = SchoolClass(school_id=school.id, name="Grade 10")
    db.add(grade_ten)
    db.flush()
    db.add(Section(school_id=school.id, class_id=grade_nine.id, name="B"))
    ten_section = Section(school_id=school.id, class_id=grade_ten.id, name="A")
    db.add(ten_section)
    db.flush()
    science = Subject(school_id=school.id, name="Science", category="academic", is_academic=True)
    db.add(science)
    db.flush()
    for grade in (grade_nine, grade_ten):
        db.add(ClassSubject(school_id=school.id, class_id=grade.id, subject_id=science.id))
    db.flush()

    split_subject(science.id, SubjectSplitRequest(class_id=grade_nine.id,
                  parts=["Chemistry", "Biology"]), school_actor, db)
    db.refresh(science)
    assert _format_subject_response(science, class_id=grade_nine.id).is_split
    assert not _format_subject_response(science, class_id=grade_ten.id).is_split
    classes = get_school_classes(school_actor, db)
    nine = next(grade for grade in classes if grade.id == grade_nine.id)
    assert len(nine.sections) == 2
    assert all(section.subjects[0].is_split for section in nine.sections)
    nine_section_id = nine.sections[0].id
    assert {subject.name for subject in TimetableService(db).list_section_subjects(
        school.id, nine_section_id)} == {"Chemistry", "Biology"}
    assert [subject.name for subject in TimetableService(db).list_section_subjects(
        school.id, ten_section.id)] == ["Science"]

    chemistry = next(part for part in science.child_subjects if part.name == "Chemistry")
    chemistry_assignment = db.query(ClassSubject).filter_by(
        class_id=grade_nine.id, section_id=None, subject_id=chemistry.id, deleted_at=None,
    ).first()
    chemistry_assignment.teacher_id = school_actor.id
    db.commit()
    split_subject(science.id, SubjectSplitRequest(class_id=grade_nine.id,
                  parts=["Physical Science", "Biology"]), school_actor, db)
    db.expire_all()
    assert db.get(Subject, chemistry.id).name == "Physical Science"
    assert db.get(ClassSubject, chemistry_assignment.id).teacher_id == school_actor.id

    assign_class_subjects(grade_nine.id, ClassSubjectsAssignRequest(subject_ids=[]), school_actor, db)
    assign_class_subjects(grade_nine.id, ClassSubjectsAssignRequest(subject_ids=[science.id]), school_actor, db)
    db.expire_all()
    science = db.get(Subject, science.id)
    assert not _format_subject_response(science, class_id=grade_nine.id).is_split
    assert not _format_subject_response(science, class_id=grade_ten.id).is_split
