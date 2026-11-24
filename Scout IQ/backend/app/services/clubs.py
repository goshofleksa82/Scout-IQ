"""Club evidence uses the match's club attribution, never today's player club."""
from sqlalchemy import and_, case, func, or_, select, union_all
from app.models import Club, Competition, ImportBatch, Match, MatchParticipant, Player, PlayerMatchStats, Season
from app.services.entities import required


def source_name():
    return func.lower(func.coalesce(ImportBatch.source, 'manual'))


def club_directory(db, name=None, country=None, competition_id=None, season_id=None, page=1, page_size=12, sort_by='name'):
    current = db.query(Player.club_id.label('club_id'), func.count().label('n')).group_by(Player.club_id).subquery()
    observed = db.query(MatchParticipant.club_id.label('club_id'), func.count(func.distinct(MatchParticipant.player_id)).label('n')).join(Match, Match.id == MatchParticipant.match_id)
    if season_id is not None: observed = observed.filter(Match.season_id == season_id)
    observed = observed.group_by(MatchParticipant.club_id).subquery()
    sides = union_all(select(Match.home_club_id.label('club_id'), Match.season_id), select(Match.away_club_id.label('club_id'), Match.season_id)).subquery()
    counts = db.query(sides.c.club_id, func.count().label('n'))
    if season_id is not None: counts = counts.filter(sides.c.season_id == season_id)
    counts = counts.group_by(sides.c.club_id).subquery()
    squad = func.coalesce(observed.c.n, current.c.n, 0)
    games = func.coalesce(counts.c.n, 0)
    query = db.query(Club, Competition.name, squad, games, func.coalesce(observed.c.n, 0)).outerjoin(Competition, Competition.id == Club.competition_id).outerjoin(current, current.c.club_id == Club.id).outerjoin(observed, observed.c.club_id == Club.id).outerjoin(counts, counts.c.club_id == Club.id)
    if name:
        value = name.strip().replace('\\', '\\\\').replace('%', '\\%').replace('_', '\\_')
        query = query.filter(Club.name.ilike('%' + value + '%', escape='\\'))
    if country: query = query.filter(func.lower(Club.country) == country.strip().lower())
    if competition_id is not None: query = query.filter(Club.competition_id == competition_id)
    if season_id is not None: query = query.filter(games > 0)
    total = query.count()
    ordering = {'name': func.lower(Club.name), 'squad': squad.desc(), 'matches': games.desc()}[sort_by]
    rows = query.order_by(ordering, func.lower(Club.name), Club.id).offset((page - 1) * page_size).limit(page_size).all()
    return {'clubs': [{'id': c.id, 'name': c.name, 'country': c.country, 'competition_id': c.competition_id, 'competition': comp, 'squad_count': n, 'observed_players': obs, 'matches_recorded': m} for c, comp, n, m, obs in rows], 'total': total, 'page': page, 'page_size': page_size, 'total_pages': (total + page_size - 1) // page_size,
            'filters': {'countries': [r[0] for r in db.query(Club.country).filter(Club.country.is_not(None)).distinct().order_by(Club.country)], 'competitions': [{'id': r.id, 'name': r.name} for r in db.query(Competition).order_by(Competition.name).limit(100)]},
            'note': 'Squad size counts observed match participants when available; otherwise it uses current club records. Historical appearances are not current contracts.'}


def rounded(value, denominator=1):
    return round(float(value) / denominator, 2) if value is not None and denominator else None


def result_summary(rows):
    scored = [r for r in rows if r['goals_for'] is not None]
    if not scored: return {'played': 0, 'wins': None, 'draws': None, 'losses': None, 'goals_for': None, 'goals_against': None, 'goal_difference': None, 'points': None, 'points_per_game': None, 'goals_per_game': None, 'conceded_per_game': None, 'win_pct': None, 'clean_sheets': None}
    wins = sum(r['goals_for'] > r['goals_against'] for r in scored)
    draws = sum(r['goals_for'] == r['goals_against'] for r in scored)
    gf = sum(r['goals_for'] for r in scored); ga = sum(r['goals_against'] for r in scored); n = len(scored)
    return {'played': n, 'wins': wins, 'draws': draws, 'losses': n - wins - draws, 'goals_for': gf, 'goals_against': ga, 'goal_difference': gf-ga, 'points': 3*wins+draws, 'points_per_game': rounded(3*wins+draws, n), 'goals_per_game': rounded(gf,n), 'conceded_per_game': rounded(ga,n), 'win_pct': rounded(100*wins,n), 'clean_sheets': sum(r['goals_against']==0 for r in scored)}


def club_profile(db, club_id, season_id=None, data_source=None):
    club = required(db, Club, club_id)
    season = required(db, Season, season_id) if season_id is not None else None
    competition = db.get(Competition, club.competition_id) if club.competition_id else None
    query = db.query(Match, ImportBatch.source).outerjoin(ImportBatch, ImportBatch.id == Match.import_batch_id).filter(or_(Match.home_club_id == club_id, Match.away_club_id == club_id))
    if season_id is not None: query = query.filter(Match.season_id == season_id)
    sources = sorted({r[0] for r in query.with_entities(source_name()).distinct()})
    chosen = (data_source or '').strip().lower() or (sources[0] if len(sources)==1 else None)
    base = {'club': {'id': club.id, 'name': club.name, 'country': club.country, 'competition_id': club.competition_id, 'competition': competition.name if competition else None}, 'season_id': season_id, 'season': season.name if season else None, 'available_sources': sources, 'data_source': chosen}
    if len(sources)>1 and chosen is None:
        return {**base, 'status': 'source_required', 'summary': result_summary([]), 'squad': [], 'matches': [], 'form': [], 'provenance': [], 'note': 'Choose a single result source before aggregating club evidence.'}
    if chosen: query = query.filter(source_name() == chosen)
    # One club across ordinary seasons is small. Bound the response explicitly;
    # never imply that a truncated multi-season view is the complete club record.
    total = query.count()
    selected = query.order_by(Match.kickoff_at.desc(), Match.id.desc()).limit(1000).all()
    ids = [m.id for m, _ in selected]
    opponents = {r.id: r.name for r in db.query(Club).filter(Club.id.in_({v for m,_ in selected for v in [m.home_club_id,m.away_club_id]}))} if ids else {}
    history = []
    for match, provider in reversed(selected):
        home = match.home_club_id == club_id
        gf, ga = (match.home_score, match.away_score) if home else (match.away_score, match.home_score)
        outcome = None if gf is None else 'W' if gf>ga else 'D' if gf==ga else 'L'
        history.append({'id': match.id, 'kickoff_at': match.kickoff_at, 'opponent_id': match.away_club_id if home else match.home_club_id, 'opponent': opponents[match.away_club_id if home else match.home_club_id], 'venue': 'home' if home else 'away', 'status': match.status, 'goals_for': gf, 'goals_against': ga, 'outcome': outcome, 'points': None if outcome is None else {'W':3,'D':1,'L':0}[outcome], 'source': provider or 'manual'})
    running = 0
    for row in history:
        if row['points'] is not None: running += row['points']
        row['cumulative_points'] = running if row['points'] is not None else None
    stats = db.query(PlayerMatchStats).join(MatchParticipant, and_(MatchParticipant.match_id==PlayerMatchStats.match_id, MatchParticipant.player_id==PlayerMatchStats.player_id)).outerjoin(ImportBatch, ImportBatch.id==PlayerMatchStats.import_batch_id).filter(MatchParticipant.club_id==club_id, PlayerMatchStats.match_id.in_(ids))
    if chosen: stats=stats.filter(source_name()==chosen)
    stats=stats.join(Match,Match.id==PlayerMatchStats.match_id).filter(Match.status=='finished')
    # Group in SQL so roster size, rather than appearances, bounds materialization.
    fields = ['minutes_played','goals','assists','shots','passes_attempted','passes_completed']
    sums = [func.sum(getattr(PlayerMatchStats,key)) for key in fields]
    rows = stats.with_entities(Player.id, Player.name, Player.age, Player.position, func.count(PlayerMatchStats.id), *sums).join(Player,Player.id==PlayerMatchStats.player_id).group_by(Player.id).order_by(func.sum(PlayerMatchStats.minutes_played).desc(),Player.name).all()
    squad = [{'id': r[0], 'name': r[1], 'age': r[2], 'position': r[3], 'appearances': r[4], **dict(zip(fields,r[5:])), 'goals_per_90': rounded(r[6]*90, r[5])} for r in rows]
    expressions = [func.count(PlayerMatchStats.id)]
    for key in fields: expressions.extend([func.sum(getattr(PlayerMatchStats,key)),func.count(getattr(PlayerMatchStats,key))])
    aggregate = stats.with_entities(*expressions).one(); n = aggregate[0]
    totals = {key: aggregate[1+i*2] if n and aggregate[2+i*2]==n else None for i,key in enumerate(fields)}
    coverage = {key: {'available': aggregate[2+i*2], 'total': n} for i,key in enumerate(fields)}
    provenance = []
    for batch in db.query(ImportBatch).join(Match,Match.import_batch_id==ImportBatch.id).filter(Match.id.in_(ids)).distinct():
        provenance.append({'source': batch.source, 'rights_basis': batch.rights_basis, **{k: batch.report.get(k) for k in ['age_as_of','observation_window','team_context','position_context','citation','collection']}})
    summary = result_summary(history)
    return {**base, 'status': 'available' if summary['played'] else 'no_results', 'summary': summary, 'home': result_summary([r for r in history if r['venue']=='home']), 'away': result_summary([r for r in history if r['venue']=='away']), 'form': [r for r in history if r['outcome']][-5:], 'matches': history, 'match_count': total, 'history_truncated': total>1000, 'squad': squad, 'recorded_player_totals': totals, 'metric_coverage': coverage, 'pass_completion_pct': rounded(totals['passes_completed']*100,totals['passes_attempted']) if totals['passes_completed'] is not None else None, 'provenance': provenance,
            'coverage': {'matches_in_view': len(history), 'finished_matches': sum(r['status']=='finished' for r in history), 'scored_matches': summary['played'], 'player_stat_records': n, 'roster_records': db.query(MatchParticipant).filter(MatchParticipant.club_id==club_id,MatchParticipant.match_id.in_(ids)).count()},
            'note': 'Results use recorded final scores. Unknown scores are excluded, never treated as 0–0. Points use 3 for a win and 1 for a draw, without sanctions or competition-specific tiebreaks. Player evidence is attributed to the club represented in each match; it is not a current contracted squad. Player action totals can omit unrecorded appearances and own goals. At most the latest 1000 matches are included.'}


def competition_table(db, competition_id, season_id, data_source=None):
    required(db,Competition,competition_id);required(db,Season,season_id)
    query=db.query(Match).outerjoin(ImportBatch,ImportBatch.id==Match.import_batch_id).filter(Match.competition_id==competition_id,Match.season_id==season_id,Match.status=='finished',Match.home_score.is_not(None))
    sources=sorted(r[0] for r in query.with_entities(source_name()).distinct())
    chosen=(data_source or '').strip().lower() or (sources[0] if len(sources)==1 else None)
    if len(sources)>1 and chosen is None: return {'rows':[],'status':'source_required','available_sources':sources}
    if chosen: query=query.filter(source_name()==chosen)
    matches=query.order_by(Match.id).limit(10001).all()
    if len(matches)>10000: return {'rows':[],'status':'sample_too_large','available_sources':sources}
    clubs={r.id:r.name for r in db.query(Club).filter(Club.id.in_({x for m in matches for x in [m.home_club_id,m.away_club_id]}))} if matches else {}
    samples={key:[] for key in clubs}
    for match in matches:
        samples[match.home_club_id].append({'goals_for':match.home_score,'goals_against':match.away_score})
        samples[match.away_club_id].append({'goals_for':match.away_score,'goals_against':match.home_score})
    rows=[{'id':key,'name':clubs[key],**result_summary(values)} for key,values in samples.items()]
    rows.sort(key=lambda r:(-r['points'],-r['goal_difference'],-r['goals_for'],r['name']))
    previous=None;rank=0
    for i,row in enumerate(rows,1):
        tie=(row['points'],row['goal_difference'],row['goals_for'])
        if tie!=previous:rank=i
        row['rank']=rank;previous=tie
    return {'rows':rows,'status':'available' if rows else 'no_results','available_sources':sources,'data_source':chosen,'matches':len(matches),'note':'Derived from recorded scores: 3 points per win, 1 per draw; sort by points, goal difference, goals for. Equal triples share a rank. This is a sample table, not an official league table with sanctions or bespoke tiebreak rules.'}
