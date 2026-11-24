from fastapi import HTTPException
from sqlalchemy import select

from app.models import PrivateProspect


def owned_prospect(db, owner_id, prospect_id, lock=False):
    stmt = select(PrivateProspect).where(PrivateProspect.owner_id == owner_id, PrivateProspect.id == prospect_id)
    row = db.scalar(stmt.with_for_update() if lock else stmt)
    if row is None:
        raise HTTPException(404, "Prospect not found")
    return row
