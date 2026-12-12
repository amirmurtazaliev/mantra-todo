"""Accounts, revocable sessions, and isolated boards."""

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects.postgresql import ARRAY

revision = "0002_account_boards"
down_revision = "0001_tasks"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.rename_table("tasks", "legacy_tasks")
    op.create_table(
        "accounts",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column("email", sa.String(254), nullable=False, unique=True),
        sa.Column("password_hash", sa.String(255), nullable=False),
        sa.Column("board_initialized", sa.Boolean(), nullable=False),
    )
    op.create_table(
        "login_sessions",
        sa.Column("token_hash", sa.String(64), primary_key=True),
        sa.Column("account_id", sa.Uuid(), sa.ForeignKey("accounts.id", ondelete="CASCADE"), nullable=False),
        sa.Column("expires_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_login_sessions_account_id", "login_sessions", ["account_id"])
    op.create_index("ix_login_sessions_expires_at", "login_sessions", ["expires_at"])
    op.create_table(
        "tasks",
        sa.Column("owner_id", sa.Uuid(), sa.ForeignKey("accounts.id", ondelete="CASCADE"), nullable=False),
        sa.Column("id", sa.String(100), nullable=False),
        sa.Column("title", sa.String(200), nullable=False),
        sa.Column("status", sa.String(16), nullable=False),
        sa.Column("priority", sa.String(8), nullable=False),
        sa.Column("position", sa.Integer(), nullable=False),
        sa.Column("tags", ARRAY(sa.String(50)), nullable=False),
        sa.Column("project", sa.String(50), nullable=False),
        sa.Column("legacy_tag", sa.String(50), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("deleted_at", sa.DateTime(timezone=True), nullable=True),
        sa.PrimaryKeyConstraint("owner_id", "id", name="account_tasks_pkey"),
        sa.CheckConstraint("status IN ('not-started', 'in-progress', 'completed')", name="task_status"),
        sa.CheckConstraint("priority IN ('', 'low', 'medium', 'high')", name="task_priority"),
        sa.CheckConstraint("position >= 0", name="task_position"),
    )
    op.create_index("ix_tasks_owner_status_position", "tasks", ["owner_id", "status", "position"])


def downgrade() -> None:
    connection = op.get_bind()
    if connection.scalar(sa.text("SELECT EXISTS (SELECT 1 FROM accounts)")):
        raise RuntimeError("Export account data before removing the account schema.")
    op.drop_table("tasks")
    op.drop_table("login_sessions")
    op.drop_table("accounts")
    op.rename_table("legacy_tasks", "tasks")
