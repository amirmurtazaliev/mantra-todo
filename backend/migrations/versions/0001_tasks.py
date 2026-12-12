"""Create the task board and its tasks."""

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects.postgresql import ARRAY

revision = "0001_tasks"
down_revision = None
branch_labels = None
depends_on = None


def upgrade() -> None:
    state = op.create_table(
        "board_state",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("initialized", sa.Boolean(), nullable=False),
    )
    op.bulk_insert(state, [{"id": 1, "initialized": False}])
    op.create_table(
        "tasks",
        sa.Column("id", sa.String(100), primary_key=True),
        sa.Column("title", sa.String(200), nullable=False),
        sa.Column("status", sa.String(16), nullable=False),
        sa.Column("priority", sa.String(8), nullable=False),
        sa.Column("position", sa.Integer(), nullable=False),
        sa.Column("tags", ARRAY(sa.String(50)), nullable=False),
        sa.Column("project", sa.String(50), nullable=False),
        sa.Column("legacy_tag", sa.String(50), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.CheckConstraint("status IN ('not-started', 'in-progress', 'completed')", name="task_status"),
        sa.CheckConstraint("priority IN ('', 'low', 'medium', 'high')", name="task_priority"),
        sa.CheckConstraint("position >= 0", name="task_position"),
    )
    op.create_index("ix_tasks_status_position", "tasks", ["status", "position"])


def downgrade() -> None:
    op.drop_table("tasks")
    op.drop_table("board_state")
