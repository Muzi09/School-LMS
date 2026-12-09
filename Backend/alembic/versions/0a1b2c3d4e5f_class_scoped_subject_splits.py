"""Scope split subject parts to classes while retaining allocations and lessons.

Revision ID: 0a1b2c3d4e5f
Revises: eb2f3a4b5c6d
"""
from copy import deepcopy
import json
from uuid import UUID, uuid4

from alembic import context, op
import sqlalchemy as sa
from sqlalchemy.dialects.postgresql import UUID as PG_UUID


revision = "0a1b2c3d4e5f"
down_revision = "eb2f3a4b5c6d"
branch_labels = None
depends_on = None


def _remap_options(options, section_classes, remaps, option_ids):
    """Split a saved lesson option when its sections now use different part IDs."""
    result = []
    for option in options:
        old_subject = str(option["subject_id"])
        sections_by_subject = {}
        for section_id in option.get("section_ids", []):
            class_id = section_classes.get(str(section_id))
            subject_id = remaps.get((old_subject, class_id), old_subject)
            sections_by_subject.setdefault(subject_id, []).append(section_id)
        for subject_id, section_ids in sections_by_subject.items():
            updated = deepcopy(option)
            updated["subject_id"] = subject_id
            updated["section_ids"] = section_ids
            if subject_id != old_subject:
                updated["id"] = option_ids.setdefault((str(option["id"]), subject_id), str(uuid4()))
            result.append(updated)
    return result


def upgrade():
    op.add_column("subjects", sa.Column("split_class_id", PG_UUID(as_uuid=True), nullable=True))
    op.create_foreign_key("fk_subjects_split_class_id", "subjects", "school_classes",
                          ["split_class_id"], ["id"], ondelete="CASCADE")
    op.drop_index("uq_subjects_school_parent_name", table_name="subjects")
    op.create_index("uq_subjects_school_parent_class_name", "subjects",
                    ["school_id", "parent_id", "split_class_id", "name"], unique=True,
                    postgresql_where=sa.text("deleted_at IS NULL AND parent_id IS NOT NULL"))
    op.create_index("idx_subjects_split_class_id", "subjects", ["split_class_id"])

    if context.is_offline_mode():
        # The data rewrite below reads existing rows and runs during online upgrade.
        return

    db = op.get_bind()
    remaps = {}
    parents = db.execute(sa.text("""
        SELECT parent.id FROM subjects parent
        WHERE parent.parent_id IS NULL AND parent.deleted_at IS NULL
          AND (parent.is_split = true OR EXISTS (
              SELECT 1 FROM subjects child
              WHERE child.parent_id = parent.id AND child.deleted_at IS NULL
          ))
    """)).scalars().all()
    for parent_id in parents:
        class_ids = db.execute(sa.text("""
            SELECT DISTINCT class_id FROM (
                SELECT cs.class_id FROM class_subjects cs
                JOIN subjects child ON child.id = cs.subject_id
                WHERE cs.subject_id = :parent OR child.parent_id = :parent
                UNION
                SELECT sec.class_id FROM timetable_entries entry
                JOIN sections sec ON sec.id = entry.section_id
                JOIN subjects child ON child.id = entry.subject_id
                WHERE child.parent_id = :parent
            ) affected_classes ORDER BY class_id
        """), {"parent": parent_id}).scalars().all()
        children = db.execute(sa.text("""
            SELECT id, school_id, name, code, category, is_academic, order_index,
                   created_by, updated_by
            FROM subjects WHERE parent_id = :parent AND deleted_at IS NULL
            ORDER BY order_index, id
        """), {"parent": parent_id}).mappings().all()
        for child in children:
            for position, class_id in enumerate(class_ids):
                if position == 0:
                    target_id = child["id"]
                    db.execute(sa.text("UPDATE subjects SET split_class_id = :class_id WHERE id = :id"),
                               {"class_id": class_id, "id": target_id})
                else:
                    target_id = uuid4()
                    remaps[(str(child["id"]), str(class_id))] = str(target_id)
                    db.execute(sa.text("""
                        INSERT INTO subjects
                        (id, school_id, name, code, category, is_academic, order_index,
                         parent_id, split_class_id, is_split, created_by, updated_by)
                        VALUES (:id, :school_id, :name, :code, :category, :is_academic,
                                :order_index, :parent_id, :split_class_id, false,
                                :created_by, :updated_by)
                    """), {**dict(child), "id": target_id, "parent_id": parent_id,
                           "split_class_id": class_id})
                    db.execute(sa.text("""
                        UPDATE class_subjects SET subject_id = :new_id
                        WHERE subject_id = :old_id AND class_id = :class_id
                    """), {"new_id": target_id, "old_id": child["id"], "class_id": class_id})
                    db.execute(sa.text("""
                        UPDATE timetable_entries AS e SET subject_id = :new_id
                        FROM sections AS s
                        WHERE e.section_id = s.id AND s.class_id = :class_id
                          AND e.subject_id = :old_id
                    """), {"new_id": target_id, "old_id": child["id"], "class_id": class_id})
                    db.execute(sa.text("""
                        UPDATE sections SET parallel_subject_ids = (
                            SELECT coalesce(json_agg(
                                CASE WHEN value = :old_text THEN :new_text ELSE value END
                            ), '[]'::json)
                            FROM json_array_elements_text(parallel_subject_ids) AS parts(value)
                        )
                        WHERE class_id = :class_id AND parallel_subject_ids IS NOT NULL
                    """), {"old_text": str(child["id"]), "new_text": str(target_id),
                           "class_id": class_id})
                    db.execute(sa.text("""
                        UPDATE sections SET room_reviews =
                            ((room_reviews::jsonb - CAST(:old_text AS text)) ||
                             jsonb_build_object(CAST(:new_text AS text),
                                                room_reviews::jsonb -> CAST(:old_text AS text)))::json
                        WHERE class_id = :class_id AND room_reviews::jsonb ? CAST(:old_text AS text)
                    """), {"old_text": str(child["id"]), "new_text": str(target_id),
                           "class_id": class_id})
        db.execute(sa.text("UPDATE subjects SET is_split = false WHERE id = :id"), {"id": parent_id})

    if remaps:
        section_classes = {str(row.id): str(row.class_id) for row in db.execute(sa.text(
            "SELECT id, class_id FROM sections"
        )).mappings()}
        timetables = db.execute(sa.text(
            "SELECT id, lecture_plan FROM timetables WHERE lecture_plan IS NOT NULL"
        )).mappings().all()
        for timetable in timetables:
            plan = timetable["lecture_plan"]
            if isinstance(plan, str):
                plan = json.loads(plan)
            plan = deepcopy(plan)
            option_ids = {}
            for group_key in ("groups", "archived_groups"):
                for group in (plan.get(group_key) or {}).values():
                    group["options"] = _remap_options(
                        group.get("options", []), section_classes, remaps, option_ids)
            for placement in (plan.get("placements") or {}).values():
                placement["expected"] = _remap_options(
                    placement.get("expected", []), section_classes, remaps, option_ids)
            db.execute(sa.text("UPDATE timetables SET lecture_plan = :plan WHERE id = :id").bindparams(
                sa.bindparam("plan", type_=sa.JSON)), {"plan": plan, "id": timetable["id"]})
            for (old_option, new_subject), new_option in option_ids.items():
                db.execute(sa.text("""
                    UPDATE timetable_entries SET option_id = :new_option
                    WHERE timetable_id = :timetable AND option_id = :old_option
                      AND subject_id = :new_subject
                """), {"new_option": UUID(new_option), "timetable": timetable["id"],
                       "old_option": UUID(old_option), "new_subject": UUID(new_subject)})


def downgrade():
    raise RuntimeError("Class-scoped splits cannot be merged without losing distinct class configurations.")
