"""Preview the difference between current and proposed staff availability."""
from sqlalchemy import or_
from sqlalchemy.orm import joinedload

from app.models import Subject
from app.models.section import Section
from app.models.timetable import Timetable, TimetableEntry, TimetablePeriod
from app.services.school_readiness import shift_times
from app.services.timetable_service import TimetableService


def staff_impact(db, school_id, user, change):
    profile = user.staff_profile
    data = change.profile.model_dump(exclude_none=True) if change.profile else {}
    inactive = user.is_active and change.is_active is False
    nonacademic = profile.is_academic and data.get("is_academic") is False
    removed = set(map(str, profile.assigned_wing_ids)) - set(map(str, data.get("assigned_wing_ids", profile.assigned_wing_ids)))
    before = list(shift_times(profile.working_shifts or []))
    after = list(shift_times(data.get("working_shifts", profile.working_shifts) or []))
    result = {"duties": [], "lessons": [], "published": []}
    if not (inactive or nonacademic or removed or before != after):
        return result

    def reasons(wing, start=None, end=None):
        why = []
        if inactive:
            why.append("account will be inactive")
        if nonacademic:
            why.append("staff member will no longer teach")
        if str(wing) in removed:
            why.append("wing removed")
        if start and end and after and before != after:
            fits_before = not before or any(a <= start and end <= b for a, b in before)
            if fits_before and not any(a <= start and end <= b for a, b in after):
                why.append("outside proposed working hours")
        return ", ".join(why)

    service = TimetableService(db)
    school = service.school_readiness(school_id)
    names = dict(db.query(Subject.id, Subject.name).filter_by(school_id=school_id).all())
    for sid, section in school.sections.items():
        if inactive and section.class_teacher_id == user.id:
            result["duties"].append(f"{school.labels[sid]} · class teacher")
    for (sid, subject), teacher in school.allocations.items():
        why = reasons(school.wings[sid])
        if teacher == user.id and why:
            result["duties"].append(f"{school.labels[sid]} · {names[subject]} · {why}")
    entries = db.query(TimetableEntry, Timetable.name).select_from(TimetableEntry).join(TimetablePeriod, TimetablePeriod.id == TimetableEntry.period_id).join(
        Timetable, Timetable.id == TimetablePeriod.timetable_id
    ).options(joinedload(TimetableEntry.period), joinedload(TimetableEntry.section).joinedload(Section.school_class)).filter(
        TimetableEntry.school_id == school_id, Timetable.school_id == school_id, Timetable.deleted_at.is_(None),
        TimetableEntry.teacher_user_id == user.id, TimetableEntry.deleted_at.is_(None),
        or_(TimetableEntry.timetable_id == Timetable.id, TimetableEntry.timetable_id.is_(None)),
    )
    for lesson, edition in entries:
        p = lesson.period
        why = reasons(school.wings.get(lesson.section_id), p.start_time, p.end_time)
        if why:
            label = school.labels.get(lesson.section_id) or f"{lesson.section.school_class.name} {lesson.section.name}"
            result["lessons"].append(f"{edition} · {label} · {names.get(lesson.subject_id, 'Lesson')} · {lesson.day_of_week.title()} {p.start_time:%H:%M}–{p.end_time:%H:%M} · {why}")
    from datetime import time
    published = service.published_timetable(school_id)
    for slot in published.get("slots", []):
        for lesson in slot["lessons"]:
            if lesson["teacher_id"] != str(user.id):
                continue
            why = reasons(slot["wing_id"], time.fromisoformat(slot["start"]), time.fromisoformat(slot["end"]))
            if why:
                result["published"].append(f"Version {published['version']} · {slot['section_name']} · {lesson['subject']} · {slot['day'].title()} {slot['start']}–{slot['end']} · {why}")
    return {key: sorted(values) for key, values in result.items()}
