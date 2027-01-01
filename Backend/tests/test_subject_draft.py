import pytest
from fastapi import HTTPException

from app.api.v1.endpoints.school_config import get_school_full_config, save_subject_draft
from app.models import Section
from app.schemas.school_config import ClassSubjectDraft


def sample(db, actor):
    grade = get_school_full_config(actor, db).classes[0]
    db.add(Section(name="B", class_id=grade.id, school_id=actor.school_id))
    db.commit()
    grade = get_school_full_config(actor, db).classes[0]
    a, b = grade.sections
    return ClassSubjectDraft(
        base=grade, shared=False, original_order=[], order=["new:2", "new:1"],
        subjects={
            "new:1": dict(name="Science", academic=True, parts=[
                dict(id="p1", name="Physics"), dict(id="p2", name="Chemistry")]),
            "new:2": dict(name="English", academic=True, parts=[]),
        },
        sections={
            a.id: dict(ids=["new:1", "new:2"], parallel=["p1"], single=False, room="104", rooms={"p1":"Lab"}),
            b.id: dict(ids=["new:2"], parallel=[], single=True, room="105", rooms={}),
        },
    )


def test_subject_draft_order_room_split_and_stale_write(db, school_actor):
    draft = sample(db, school_actor)
    save_subject_draft(draft.base.id, draft, school_actor, db)
    grade = get_school_full_config(school_actor, db).classes[0]
    a, b = grade.sections
    assert [s.name for s in a.subjects] == ["English", "Science"]
    assert a.room_number == "104"
    assert a.parallel_subject_ids == [a.subjects[1].child_subjects[0].id]
    assert a.room_overrides[a.parallel_subject_ids[0]] == "Lab"
    assert b.single_room and len(b.subjects) == 1
    with pytest.raises(HTTPException) as exc:
        save_subject_draft(grade.id, draft, school_actor, db)
    assert exc.value.status_code == 409
    request = ClassSubjectDraft(
        base=grade, shared=True,
        subjects={str(s.id): dict(name=s.name, original_name=s.name, original_academic=True,
                                   academic=True, parts=[dict(name=p.name, id=str(p.id)) for p in s.child_subjects])
                  for s in a.subjects},
        sections={s.id: dict(ids=[str(sub.id) for sub in a.subjects], parallel=[str(a.parallel_subject_ids[0])],
                             single=s.single_room, room=s.room_number, rooms={}) for s in grade.sections},
    )
    save_subject_draft(grade.id, ClassSubjectDraft.model_validate_json(request.model_dump_json()), school_actor, db)
    updated = get_school_full_config(school_actor, db).classes[0]
    assert updated.same_for_all_sections and all(len(s.subjects) == 2 for s in updated.sections)
    assert updated.sections[0].room_overrides == a.room_overrides


def test_late_failure_rolls_back_entire_draft(db, school_actor):
    draft = sample(db, school_actor)
    draft.sections[draft.base.sections[1].id].rooms = {"not-assigned":"Lab"}
    with pytest.raises(HTTPException) as exc:
        save_subject_draft(draft.base.id, draft, school_actor, db)
    assert exc.value.status_code == 400
    db.rollback()
    assert not get_school_full_config(school_actor, db).subjects


@pytest.mark.parametrize("value", [0, -2, 1.2, True, "7"])
def test_invalid_lecture_counts(value):
    from pydantic import ValidationError
    from app.schemas.school_config import LectureCounts
    for key in ("weekly", "max_daily"):
        with pytest.raises(ValidationError):
            LectureCounts(**{key: value})


def test_section_lecture_counts(db, school_actor):
    from app.schemas.school_config import LectureCounts
    draft = sample(db, school_actor)
    first, second = draft.sections.values()
    first.lecture_counts = {"new:2": LectureCounts(weekly=7, max_daily=2), "p1": LectureCounts(weekly=3)}
    second.lecture_counts = {"new:2": LectureCounts(weekly=5)}
    save_subject_draft(draft.base.id, draft, school_actor, db)
    db.expire_all()
    a, b = get_school_full_config(school_actor, db).classes[0].sections
    assert a.lecture_counts[a.subjects[0].id] == LectureCounts(weekly=7, max_daily=2)
    assert a.lecture_counts[a.subjects[1].child_subjects[0].id].weekly == 3
    assert b.lecture_counts[b.subjects[0].id].weekly == 5
