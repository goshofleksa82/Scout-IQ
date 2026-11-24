from fastapi import HTTPException
from sqlalchemy import case, func, select, tuple_
from app.models import ImportBatch, Match, MatchEvent, MatchParticipant, Player, PlayerMatchStats, Season
from app.services.entities import required
from app.services.matches import commit,locked_match

METRICS = ('minutes_played','goals','assists','shots','passes_attempted','passes_completed','tackles','progressive_passes','progressive_carries')


def validate_statistics(db, matches, rows, *, replacing=None):
    """Validate an ordered set of new rows while their parent matches are locked."""
    if not rows:
        return []
    pairs = {(match_id, player_id) for _, player_id, match_id, _ in rows}
    participants = {
        (match_id, player_id): club_id
        for match_id, player_id, club_id in db.execute(
            select(MatchParticipant.match_id, MatchParticipant.player_id, MatchParticipant.club_id)
            .where(tuple_(MatchParticipant.match_id, MatchParticipant.player_id).in_(pairs))
        )
    }
    event_counts = {
        (match_id, player_id, event): count
        for match_id, player_id, event, count in db.execute(
            select(MatchEvent.match_id, MatchEvent.player_id, MatchEvent.event_type, func.count())
            .where(tuple_(MatchEvent.match_id, MatchEvent.player_id).in_(pairs),
                   MatchEvent.event_type.in_(('goal', 'assist')))
            .group_by(MatchEvent.match_id, MatchEvent.player_id, MatchEvent.event_type)
        )
    }
    stat_totals = (
        select(PlayerMatchStats.match_id, MatchParticipant.club_id, func.sum(PlayerMatchStats.goals))
        .join(MatchParticipant, (MatchParticipant.match_id == PlayerMatchStats.match_id)
              & (MatchParticipant.player_id == PlayerMatchStats.player_id))
        .where(PlayerMatchStats.match_id.in_([m.id for m in matches.values() if m.home_score is not None]))
        .group_by(PlayerMatchStats.match_id, MatchParticipant.club_id)
    )
    if replacing is not None:  # Single-record service may replace an existing player's row.
        stat_totals = stat_totals.where(PlayerMatchStats.player_id != replacing)
    totals = {(mid, club): goals for mid, club, goals in db.execute(stat_totals)}
    errors = []
    for line, player_id, match_id, item in rows:
        match = matches.get(match_id)
        club = participants.get((match_id, player_id))
        if match is None or club is None:
            message = 'Player is not a registered participant'
        elif match.status == 'scheduled':
            message = 'Scheduled matches cannot have recorded statistics'
        elif item.minutes_played > match.duration_minutes + 30:
            message = 'Playing time exceeds match duration and stoppage allowance'
        elif any(getattr(item, metric) < event_counts.get((match_id, player_id, event), 0)
                 for metric, event in (('goals', 'goal'), ('assists', 'assist'))):
            message = 'Statistics cannot be lower than recorded match events'
        else:
            key = (match_id, club)
            totals[key] = totals.get(key, 0) + item.goals
            score = match.home_score if club == match.home_club_id else match.away_score
            if score is None or totals[key] <= score:
                continue
            message = 'Player goal totals cannot exceed the recorded final score'
        errors.append({'line': line, 'message': message})
    return errors


def save_statistics(db, match_id, player_id, data, replace=False):
    match = locked_match(db, match_id)
    errors = validate_statistics(db, {match.id: match}, [(1, player_id, match_id, data)], replacing=player_id)
    if errors:
        raise HTTPException(status_code=400, detail=errors[0]['message'])
    existing = db.scalar(select(PlayerMatchStats).where(PlayerMatchStats.match_id==match_id,PlayerMatchStats.player_id==player_id))
    if replace and existing is None: raise HTTPException(status_code=404,detail='Player match statistics not found')
    if not replace and existing is not None: raise HTTPException(status_code=409,detail='Player match statistics already recorded')
    values = data.model_dump(exclude={'player_id'})
    row = existing or PlayerMatchStats(match_id=match_id,player_id=player_id)
    for name,value in values.items(): setattr(row,name,value)
    return commit(db,row)


def aggregate_statistics(db, player_id, season_id=None, data_source=None):
    required(db,Player,player_id)
    if season_id is not None: required(db,Season,season_id)
    expressions = [func.count(PlayerMatchStats.id),func.count(case((PlayerMatchStats.minutes_played>0,1)))]
    for name in METRICS:
        column=getattr(PlayerMatchStats,name)
        expressions.extend((func.sum(column),func.count(column)))
    query=db.query(*expressions).join(Match,Match.id==PlayerMatchStats.match_id).filter(PlayerMatchStats.player_id==player_id,Match.status=='finished')
    if season_id is not None: query=query.filter(Match.season_id==season_id)
    source=func.lower(func.coalesce(ImportBatch.source,'manual'))
    if data_source is not None:
        query=query.outerjoin(ImportBatch,ImportBatch.id==PlayerMatchStats.import_batch_id).filter(source==data_source.strip().lower())
    row=query.one(); count=row[0]
    sources=db.query(func.distinct(func.lower(func.coalesce(ImportBatch.source,'manual')))).select_from(PlayerMatchStats).join(Match,Match.id==PlayerMatchStats.match_id).outerjoin(ImportBatch,ImportBatch.id==PlayerMatchStats.import_batch_id).filter(PlayerMatchStats.player_id==player_id,Match.status=='finished')
    if season_id is not None: sources=sources.filter(Match.season_id==season_id)
    if data_source is not None: sources=sources.filter(source==data_source.strip().lower())
    source_names=sorted(value[0] for value in sources.all())
    totals={}; coverage={}
    for index,name in enumerate(METRICS):
        value,available=row[2+index*2:4+index*2]
        totals[name]=value if count>0 and available==count else None
        coverage[name]={'available':available,'total':count}
    updated=db.query(func.max(PlayerMatchStats.updated_at)).join(Match,Match.id==PlayerMatchStats.match_id).outerjoin(ImportBatch,ImportBatch.id==PlayerMatchStats.import_batch_id).filter(PlayerMatchStats.player_id==player_id,Match.status=='finished')
    if season_id is not None: updated=updated.filter(Match.season_id==season_id)
    if data_source is not None: updated=updated.filter(source==data_source.strip().lower())
    return {'player_id':player_id,'season_id':season_id,'matches_recorded':count,'matches_played':row[1],'updated_at':updated.scalar(),
            'totals':totals,'metric_coverage':coverage,'source':'player_match_stats','data_sources':source_names,
            'data_status':'no_data' if count==0 else ('partial' if any(v is None for v in totals.values()) else 'available')}
