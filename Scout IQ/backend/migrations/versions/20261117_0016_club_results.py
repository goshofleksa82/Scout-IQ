"""Recorded final results and explicitly attributed local operator imports."""
from alembic import op
import sqlalchemy as sa

revision = '20261117_0016'
down_revision = '20261116_0015'
branch_labels = depends_on = None


def upgrade():
    op.add_column('matches', sa.Column('home_score', sa.Integer(), nullable=True))
    op.add_column('matches', sa.Column('away_score', sa.Integer(), nullable=True))
    op.create_check_constraint('ck_match_result', 'matches', "(home_score IS NULL AND away_score IS NULL) OR (home_score IS NOT NULL AND away_score IS NOT NULL AND home_score >= 0 AND away_score >= 0 AND status = 'finished')")
    # HTTP imports still require an authenticated admin. A trusted local operator
    # can load attributed licensed evidence without creating a fake user account.
    op.alter_column('import_batches', 'user_id', existing_type=sa.Integer(), nullable=True)


def downgrade():
    connection = op.get_bind()
    if connection.scalar(sa.text('SELECT count(*) FROM import_batches WHERE user_id IS NULL')):
        raise RuntimeError('Operator-attributed imports exist; downgrade would discard attribution semantics')
    op.alter_column('import_batches', 'user_id', existing_type=sa.Integer(), nullable=False)
    op.drop_constraint('ck_match_result', 'matches', type_='check')
    op.drop_column('matches', 'away_score')
    op.drop_column('matches', 'home_score')
