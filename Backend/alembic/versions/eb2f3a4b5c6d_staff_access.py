"""Add school staff grants with baseline defaults."""
from alembic import op
import sqlalchemy as sa

revision = "eb2f3a4b5c6d"
down_revision = "da1e2f3a4b5c"
branch_labels = None
depends_on = None


def upgrade():
    op.add_column("staff_profiles", sa.Column("timetable_level", sa.SmallInteger(), nullable=False, server_default="0"))
    op.add_column("staff_profiles", sa.Column("manage_staff", sa.Boolean(), nullable=False, server_default=sa.false()))
    op.add_column("staff_profiles", sa.Column("access_version", sa.Integer(), nullable=False, server_default="0"))
    op.create_check_constraint("ck_staff_timetable_level", "staff_profiles", "timetable_level BETWEEN 0 AND 2")
    # Cover every account-status writer, including platform administration.
    op.execute("""
        CREATE FUNCTION reset_staff_access() RETURNS trigger LANGUAGE plpgsql AS $$
        BEGIN
            UPDATE staff_profiles SET timetable_level = 0, manage_staff = false,
                access_version = access_version + 1 WHERE user_id = NEW.id;
            RETURN NEW;
        END $$
    """)
    op.execute("""CREATE TRIGGER reset_staff_access_on_status AFTER UPDATE OF is_active ON users
        FOR EACH ROW WHEN (OLD.is_active IS DISTINCT FROM NEW.is_active)
        EXECUTE FUNCTION reset_staff_access()""")


def downgrade():
    op.execute("DROP TRIGGER reset_staff_access_on_status ON users")
    op.execute("DROP FUNCTION reset_staff_access()")
    op.drop_constraint("ck_staff_timetable_level", "staff_profiles", type_="check")
    for column in ("access_version", "manage_staff", "timetable_level"):
        op.drop_column("staff_profiles", column)
