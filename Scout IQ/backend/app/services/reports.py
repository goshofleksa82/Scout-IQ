from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.exc import SQLAlchemyError
from app.models import ScoutingReport,ScoutingReportVersion,Player
from app.schemas.reports import ReportValues,ReportResponse
from app.services.entities import required
from app.services.prospects import owned_prospect


def owned_report(db,user_id,report_id,lock=False):
    query=select(ScoutingReport).where(ScoutingReport.id==report_id,ScoutingReport.author_id==user_id)
    if lock: query=query.with_for_update()
    row=db.scalar(query)
    if row is None: raise HTTPException(status_code=404,detail='Scouting report not found')
    return row


def save_report(db,user_id,data,report_id=None):
    row=owned_report(db,user_id,report_id,lock=True) if report_id is not None else None
    if row is not None and row.version!=data.expected_version: raise HTTPException(status_code=409,detail='This report has a newer revision. Reload it before editing.')
    if row is None:
        row = ScoutingReport(author_id=user_id, player_id=data.player_id,
                             prospect_id=data.prospect_id, version=0)
    if row.prospect_id is not None:
        prospect = owned_prospect(db, user_id, row.prospect_id, lock=True)
        snapshot = {"kind":"prospect", "name":prospect.name, "position":prospect.position,
                    "club":prospect.observed_club, "age":prospect.age,
                    "age_as_of":prospect.age_as_of.isoformat() if prospect.age_as_of else None,
                    "catalogue_player_id":prospect.catalogue_player_id}
    else:
        player = required(db, Player, row.player_id)
        snapshot = {"kind":"catalogue", "name":player.name, "position":player.position, "club":player.club}
    values = data.model_dump(exclude={'player_id','prospect_id','expected_version'})
    for name,value in values.items(): setattr(row,name,value)
    row.version+=1
    try:
        db.add(row);db.flush()
        content = ReportValues.model_validate(values).model_dump(mode='json')
        content["subject_snapshot"] = snapshot
        db.add(ScoutingReportVersion(report_id=row.id, version=row.version, content=content))
        # Materialize before commit so response reads cannot race a later edit.
        payload = ReportResponse.model_validate(row).model_copy(update={"subject_snapshot":snapshot})
        db.commit();return payload
    except SQLAlchemyError:
        db.rollback();raise HTTPException(status_code=500,detail='Unable to save scouting report') from None
