"""add_nfc_uid_and_status_to_clothing_items

Revision ID: 0001_add_nfc_status
Revises: 
Create Date: 2026-09-08 16:10:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '0001_add_nfc_status'
down_revision: Union[str, None] = None
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # 1. Add nfc_uid column to clothing_items
    op.add_column(
        'clothing_items',
        sa.Column('nfc_uid', sa.String(), nullable=True),
    )
    # 2. Create unique index for nfc_uid
    op.create_index(
        op.f('ix_clothing_items_nfc_uid'),
        'clothing_items',
        ['nfc_uid'],
        unique=True,
    )

    # 3. Add status column with default 'in_wardrobe'
    op.add_column(
        'clothing_items',
        sa.Column(
            'status',
            sa.String(length=32),
            nullable=False,
            server_default=sa.text("'in_wardrobe'"),
        ),
    )
    # 4. Create index for status
    op.create_index(
        op.f('ix_clothing_items_status'),
        'clothing_items',
        ['status'],
        unique=False,
    )

    # 5. Data backfill: Synchronize existing records' status based on is_in_closet
    op.execute(
        sa.text("""
            UPDATE clothing_items 
            SET status = CASE 
                WHEN is_in_closet = false THEN 'in_laundry' 
                ELSE 'in_wardrobe' 
            END
            WHERE status IS NULL OR status = 'in_wardrobe'
        """)
    )


def downgrade() -> None:
    # Drop indexes
    op.drop_index(op.f('ix_clothing_items_status'), table_name='clothing_items')
    op.drop_index(op.f('ix_clothing_items_nfc_uid'), table_name='clothing_items')

    # Drop columns
    op.drop_column('clothing_items', 'status')
    op.drop_column('clothing_items', 'nfc_uid')
