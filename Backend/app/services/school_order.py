"""Display names and order for the school hierarchy."""

import re
from sqlalchemy import select

from app.models.school_class import SchoolClass
from app.models.section import Section
from app.models.wing import Wing, WingClass


def section_display_name(name: str | None) -> str:
    return re.sub(r"^section\s+", "", (name or "").strip(), flags=re.IGNORECASE)


def class_order():
    def wing_value(column):
        return (
            select(column).select_from(WingClass).join(Wing)
            .where(WingClass.class_id == SchoolClass.id,
                   WingClass.school_id == SchoolClass.school_id,
                   WingClass.deleted_at.is_(None), Wing.deleted_at.is_(None))
            .order_by(Wing.order_index, Wing.name, Wing.id).limit(1)
            .correlate(SchoolClass).scalar_subquery().nulls_last()
        )

    return (wing_value(Wing.order_index), wing_value(Wing.name),
            SchoolClass.order_index, SchoolClass.name, SchoolClass.id)


def section_order():
    return (Section.order_index, Section.name, Section.id)


def timetable_teacher_order(classes, class_to_sections, subject_teachers=()):
    """Rank teachers by their first class or section in Manage School order."""
    ranks = {}
    for school_class in classes:
        for section in class_to_sections.get(school_class.id, ()):
            teacher_ids = [section.class_teacher_id]
            teacher_ids.extend(
                teacher_id for (section_id, _), teacher_id in subject_teachers.items()
                if section_id == section.id
            )
            for teacher_id in teacher_ids:
                if teacher_id is not None:
                    ranks.setdefault(teacher_id, len(ranks))
    # Stable sorting retains alphabetical order for teachers without a class.
    return lambda teacher: ranks.get(teacher["id"], len(ranks))
