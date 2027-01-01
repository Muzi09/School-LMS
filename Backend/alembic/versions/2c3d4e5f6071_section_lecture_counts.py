"""Store weekly lecture counts and daily caps by section and subject."""
from alembic import op
import sqlalchemy as sa

revision = "2c3d4e5f6071"
down_revision = "1b2c3d4e5f60"
branch_labels = None
depends_on = None


def upgrade():
    op.add_column("sections", sa.Column("lecture_counts", sa.JSON(), nullable=True))


def downgrade():
    op.drop_column("sections", "lecture_counts")
