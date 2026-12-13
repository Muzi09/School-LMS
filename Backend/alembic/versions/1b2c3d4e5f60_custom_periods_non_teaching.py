"""Make existing custom Class periods non-teaching and retire their assignments.

Revision ID: 1b2c3d4e5f60
Revises: 0a1b2c3d4e5f
"""
from alembic import context, op
import sqlalchemy as sa


revision = "1b2c3d4e5f60"
down_revision = "0a1b2c3d4e5f"
branch_labels = None
depends_on = None


def upgrade():
    if context.is_offline_mode():
        return
    db = op.get_bind()
    custom_periods = sa.text("""
        SELECT p.id FROM timetable_periods p
        WHERE p.deleted_at IS NULL
          AND (
            p.period_type = 'CUSTOM'
            OR (p.period_type = 'CLASS' AND p.label !~* '^(P[0-9]+|period[[:space:]]*[0-9]+)$')
            OR (p.period_type = 'RECESS' AND p.label !~* '^(R[0-9]+|recess([[:space:]]+[0-9]+)?)$')
            OR (p.period_type = 'ASSEMBLY' AND p.label !~* '^(A[0-9]+|assembly([[:space:]]+[0-9]+)?)$')
            OR (p.period_type IN ('ACTIVITY', 'EXTRA_CURRICULAR')
                AND p.label !~* '^(E[0-9]+|activity([[:space:]]+[0-9]+)?|extra-curricular([[:space:]]+[0-9]+)?)$')
            OR EXISTS (
              SELECT 1 FROM timetable_setups s,
                jsonb_array_elements(COALESCE(s.schedules_json, '[]')::jsonb) sch
              WHERE s.id = p.setup_id AND sch->>'id' = p.schedule_id
                AND (sch->'periodOptions'->(p.period_number::text)->>'hasCustomLabel')::boolean IS TRUE
            )
          )
    """)
    db.execute(sa.text("""
        UPDATE timetable_entries SET deleted_at = now(), updated_at = now()
        WHERE deleted_at IS NULL AND period_id IN (
    """ + custom_periods.text + ")"))
    db.execute(sa.text("""
        UPDATE timetable_periods SET period_type = 'CUSTOM', updated_at = now()
        WHERE id IN (
    """ + custom_periods.text + ")"))


def downgrade():
    # Retired timetable assignments cannot be reconstructed safely.
    pass
