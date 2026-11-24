from datetime import date, datetime
from sqlalchemy import CheckConstraint, Date, DateTime, ForeignKey, Identity, String, UniqueConstraint, func
from sqlalchemy.orm import Mapped, mapped_column

from app.models import Base


class PrivateProspect(Base):
    __tablename__ = "private_prospects"

    id: Mapped[int] = mapped_column(Identity(), primary_key=True)
    owner_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    name: Mapped[str] = mapped_column(String(100))
    position: Mapped[str | None] = mapped_column(String(30))
    observed_club: Mapped[str | None] = mapped_column(String(100))
    age: Mapped[int | None]
    age_as_of: Mapped[date | None] = mapped_column(Date)
    catalogue_player_id: Mapped[int | None] = mapped_column(ForeignKey("players.id", ondelete="SET NULL"))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())

    __table_args__ = (
        UniqueConstraint("owner_id", "id", name="uq_prospect_owner_id"),
        CheckConstraint("length(trim(name)) > 0", name="ck_prospect_name"),
        CheckConstraint("((age IS NULL) = (age_as_of IS NULL)) AND (age IS NULL OR age BETWEEN 1 AND 100)",
                        name="ck_prospect_age_observed"),
    )
