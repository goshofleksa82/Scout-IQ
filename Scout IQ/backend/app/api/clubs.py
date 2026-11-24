from typing import Literal
from fastapi import APIRouter,Depends,Query
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.core.rate_limits import limit_analytics
from app.services.clubs import club_directory,club_profile,competition_table

router=APIRouter(dependencies=[Depends(limit_analytics)],tags=['Club intelligence'])


@router.get('/club-directory')
def directory(name:str|None=Query(None,max_length=100),country:str|None=Query(None,max_length=100),competition_id:int|None=Query(None,ge=1),season_id:int|None=Query(None,ge=1),page:int=Query(1,ge=1),page_size:int=Query(12,ge=1,le=60),sort_by:Literal['name','squad','matches']='name',db:Session=Depends(get_db)):
    return club_directory(db,name,country,competition_id,season_id,page,page_size,sort_by)


@router.get('/analytics/clubs/{club_id}')
def profile(club_id:int,season_id:int|None=Query(None,ge=1),data_source:str|None=Query(None,min_length=1,max_length=255),db:Session=Depends(get_db)):
    return club_profile(db,club_id,season_id,data_source)


@router.get('/analytics/competitions/{competition_id}/table')
def table(competition_id:int,season_id:int=Query(...,ge=1),data_source:str|None=Query(None,min_length=1,max_length=255),db:Session=Depends(get_db)):
    return competition_table(db,competition_id,season_id,data_source)
