"""Read-only historical catalogue. Provider IDs are scoped to this archive."""
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.rate_limits import limit_analytics

router = APIRouter(prefix="/football-archive", tags=["Historical archive"],
                   dependencies=[Depends(limit_analytics)])

ATTRIBUTION = {
    "dataset": "Soccer match event dataset",
    "creators": "Luca Pappalardo and Emanuele Massucco",
    "url": "https://doi.org/10.6084/m9.figshare.c.4415000.v5",
    "license": "CC BY 4.0",
    "license_url": "https://creativecommons.org/licenses/by/4.0/",
    "changes": "Normalized relational schema and derived source-tag counts.",
}


def rows(db, sql, **params):
    return [dict(row) for row in db.execute(text(sql), params).mappings()]


def archive_db(db: Session = Depends(get_db)):
    if db.scalar(text("SELECT to_regclass('football_archive.release')")) is None:
        raise HTTPException(503, "The historical archive is not installed in this environment")
    db.execute(text("SET LOCAL statement_timeout='5s'"))
    return db


@router.get("/catalogue")
def catalogue(db: Session = Depends(archive_db)):
    release = rows(db, "SELECT fingerprint, quality FROM football_archive.release WHERE id=1")[0]
    return {**release, "attribution": ATTRIBUTION,
            "competitions": rows(db, "SELECT id,name,country FROM football_archive.competition ORDER BY name")}


@router.get("/matches")
def matches(competition: int = Query(ge=1), page: int = Query(1, ge=1, le=100), db: Session = Depends(archive_db)):
    return rows(db, """
        SELECT g.id,g.kickoff,g.home_score,g.away_score,h.name home,a.name away
        FROM football_archive.game g
        JOIN football_archive.team h ON h.id=g.home
        JOIN football_archive.team a ON a.id=g.away
        WHERE g.competition_id=:competition
        ORDER BY g.kickoff,g.id LIMIT 51 OFFSET :offset
    """, competition=competition, offset=(page-1)*50)


@router.get("/players")
def players(q: str = Query(min_length=2, max_length=80), db: Session = Depends(archive_db)):
    pattern = "%" + q.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_") + "%"
    return rows(db, """
        SELECT id,name,alias,position,nationality FROM football_archive.player
        WHERE name ILIKE :q OR alias ILIKE :q ORDER BY name,id LIMIT 40
    """, q=pattern)


@router.get("/players/{player_id}/seasons")
def player_seasons(player_id: int, db: Session = Depends(archive_db)):
    return rows(db, """
        SELECT m.*, c.name competition, t.name team
        FROM football_archive.season_metrics m
        JOIN football_archive.competition c ON c.id=m.competition_id
        JOIN football_archive.team t ON t.id=m.team_id
        WHERE m.player_id=:player ORDER BY c.name, t.name
    """, player=player_id)


@router.get("/matches/{match_id}/events")
def events(match_id: int, group: str = Query("shot", pattern="^(shot|pass|all)$"),
           team_id: int | None = Query(None, ge=1), player_id: int | None = Query(None, ge=1),
           page: int = Query(1, ge=1, le=40), db: Session = Depends(archive_db)):
    sides = rows(db, """SELECT t.id,t.name FROM football_archive.game g
          JOIN football_archive.team t ON t.id IN (g.home,g.away) WHERE g.id=:mid ORDER BY t.name""", mid=match_id)
    if not sides:
        raise HTTPException(404, "Archived match not found")
    sample = rows(db, """
        SELECT e.ordinal,e.period,e.seconds,e.kind,e.subtype,e.x,e.y,e.end_x,e.end_y,e.team_id,
               p.name player_name,101=ANY(e.tags) AND NOT 102=ANY(e.tags) goal,
               1801=ANY(e.tags) completed
        FROM football_archive.event e LEFT JOIN football_archive.player p ON p.id=e.player_id
        WHERE e.game_id=:mid AND e.period<>'P'
          AND (CAST(:team AS int) IS NULL OR e.team_id=:team)
          AND (CAST(:player AS int) IS NULL OR e.player_id=:player)
          AND (:mode='all' OR (:mode='pass' AND e.kind='Pass')
               OR (:mode='shot' AND (e.kind='Shot' OR e.subtype IN ('Penalty','Free kick shot'))))
        ORDER BY e.ordinal LIMIT 251 OFFSET :offset
    """, mid=match_id, team=team_id, player=player_id, mode=group, offset=(page-1)*250)
    return {"teams": sides, "events": sample[:250], "has_more": len(sample)>250 and page<40,
            "attribution": ATTRIBUTION}
