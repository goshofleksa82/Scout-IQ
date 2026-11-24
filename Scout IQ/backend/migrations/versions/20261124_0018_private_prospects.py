"""Owner-private players and independently preserved report identities."""
from alembic import op
import sqlalchemy as sa

revision = "20261124_0018"
down_revision = "20261119_0017"
branch_labels = depends_on = None


def upgrade():
    op.create_table(
        "private_prospects",
        sa.Column("id", sa.Integer, sa.Identity(), primary_key=True),
        sa.Column("owner_id", sa.Integer, sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("name", sa.String(100), nullable=False),
        sa.Column("position", sa.String(30)),
        sa.Column("observed_club", sa.String(100)),
        sa.Column("age", sa.Integer),
        sa.Column("age_as_of", sa.Date),
        sa.Column("catalogue_player_id", sa.Integer, sa.ForeignKey("players.id", ondelete="SET NULL")),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.UniqueConstraint("owner_id", "id", name="uq_prospect_owner_id"),
        sa.CheckConstraint("length(trim(name)) > 0", name="ck_prospect_name"),
        sa.CheckConstraint("((age IS NULL) = (age_as_of IS NULL)) AND (age IS NULL OR age BETWEEN 1 AND 100)",
                           name="ck_prospect_age_observed"),
    )
    op.create_index("ix_private_prospects_owner_id", "private_prospects", ["owner_id"])
    op.add_column("scouting_reports", sa.Column("prospect_id", sa.Integer))
    op.alter_column("scouting_reports", "player_id", existing_type=sa.Integer, nullable=True)
    op.create_foreign_key("fk_report_prospect_owner", "scouting_reports", "private_prospects",
                          ["author_id", "prospect_id"], ["owner_id", "id"])
    op.create_check_constraint("ck_report_one_subject", "scouting_reports", "(player_id IS NULL) <> (prospect_id IS NULL)")
    op.create_index("ix_reports_author_prospect", "scouting_reports", ["author_id", "prospect_id"])


def downgrade():
    db = op.get_bind()
    if db.scalar(sa.text("SELECT 1 FROM private_prospects LIMIT 1")):
        raise RuntimeError("Cannot downgrade while private prospects exist")
    op.drop_index("ix_reports_author_prospect", "scouting_reports")
    op.drop_constraint("ck_report_one_subject", "scouting_reports", type_="check")
    op.drop_constraint("fk_report_prospect_owner", "scouting_reports", type_="foreignkey")
    op.drop_column("scouting_reports", "prospect_id")
    op.alter_column("scouting_reports", "player_id", existing_type=sa.Integer, nullable=False)
    op.drop_table("private_prospects")
