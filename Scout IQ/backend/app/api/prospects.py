"""Owner-scoped prospect directory and explicit catalogue links."""
from datetime import date, datetime
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.dependencies import get_current_user
from app.models import Player, PrivateProspect, User
from app.services.prospects import owned_prospect

router = APIRouter(prefix="/prospects", tags=["Private prospects"])


class ProspectInput(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    name: str = Field(min_length=1, max_length=100)
    position: str | None = Field(default=None, max_length=30)
    observed_club: str | None = Field(default=None, max_length=100)
    age: int | None = Field(default=None, ge=1, le=100)
    age_as_of: date | None = None
    catalogue_player_id: int | None = Field(default=None, ge=1)

    @field_validator("position", "observed_club")
    @classmethod
    def blank_to_none(cls, value):
        return value or None

    @model_validator(mode="after")
    def require_age_date(self):
        if (self.age is None) != (self.age_as_of is None):
            raise ValueError("An observed age and observation date must be provided together")
        if self.age_as_of and self.age_as_of > date.today():
            raise ValueError("The date of an age observation cannot be in the future")
        return self


class ProspectResponse(ProspectInput):
    model_config = ConfigDict(from_attributes=True)
    id: int
    updated_at: datetime


Db = Annotated[Session, Depends(get_db)]
Actor = Annotated[User, Depends(get_current_user)]


def save(db, row, values):
    if values.catalogue_player_id is not None and db.get(Player, values.catalogue_player_id) is None:
        raise HTTPException(404, "Catalogue player not found")
    for key, value in values.model_dump().items():
        setattr(row, key, value)
    db.add(row)
    db.commit()
    db.refresh(row)
    return row


@router.get("")
def list_prospects(user: Actor, db: Db, q: str = Query("", max_length=100),
                  page: int = Query(1, ge=1), page_size: int = Query(20, ge=1, le=100)):
    stmt = select(PrivateProspect).where(PrivateProspect.owner_id == user.id)
    if q.strip():
        stmt = stmt.where(PrivateProspect.name.icontains(q.strip(), autoescape=True))
    total = db.scalar(select(func.count()).select_from(stmt.subquery()))
    items = db.scalars(stmt.order_by(PrivateProspect.updated_at.desc(), PrivateProspect.id)
                       .limit(page_size).offset((page-1)*page_size))
    return {"items": [ProspectResponse.model_validate(p) for p in items], "total": total, "page": page,
            "total_pages": (total+page_size-1)//page_size}


@router.post("", response_model=ProspectResponse, status_code=201)
def create(values: ProspectInput, user: Actor, db: Db):
    return save(db, PrivateProspect(owner_id=user.id), values)


@router.get("/{prospect_id}", response_model=ProspectResponse)
def detail(prospect_id: int, user: Actor, db: Db):
    return owned_prospect(db, user.id, prospect_id)


@router.put("/{prospect_id}", response_model=ProspectResponse)
def edit(prospect_id: int, values: ProspectInput, user: Actor, db: Db):
    return save(db, owned_prospect(db, user.id, prospect_id, lock=True), values)
