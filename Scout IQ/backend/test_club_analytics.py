from datetime import date,datetime,timezone
import pytest
from sqlalchemy import text
from sqlalchemy.exc import IntegrityError
from conftest import TestingSessionLocal
from app.models import Club,Competition,ImportBatch,Match,MatchParticipant,Player,PlayerMatchStats,Season


@pytest.fixture
def club_evidence(setup_test_database):
    with TestingSessionLocal() as db:
        competition=Competition(name='Club evidence league',country='England');season=Season(name='Evidence 2026',starts_on=date(2026,1,1),ends_on=date(2026,12,31))
        db.add_all([competition,season]);db.flush()
        a=Club(name='Alpha Club',country='England',competition_id=competition.id);b=Club(name='Beta Club',country='England',competition_id=competition.id);c=Club(name='Gamma Club',country='France')
        db.add_all([a,b,c]);db.flush()
        player=Player(name='Transferred player',age=24,position='FW',club=b.name,club_id=b.id,goals=99,assists=50,minutes_played=9999)
        db.add(player);db.flush()
        matches=[]
        for i,(home,away,hg,ag,status) in enumerate([(a,b,2,0,'finished'),(b,a,1,1,'finished'),(a,c,None,None,'finished'),(a,b,None,None,'scheduled')],1):
            match=Match(home_club_id=home.id,away_club_id=away.id,competition_id=competition.id,season_id=season.id,kickoff_at=datetime(2026,2,i,tzinfo=timezone.utc),status=status,home_score=hg,away_score=ag)
            db.add(match);db.flush();matches.append(match)
        for match,club,goals in [(matches[0],a,2),(matches[1],b,1)]:
            db.add(MatchParticipant(match_id=match.id,player_id=player.id,club_id=club.id));db.flush()
            db.add(PlayerMatchStats(match_id=match.id,player_id=player.id,minutes_played=90,goals=goals,assists=0,shots=3,passes_attempted=40,passes_completed=30))
        db.commit()
        return {'alpha':a.id,'beta':b.id,'gamma':c.id,'season':season.id,'competition':competition.id,'player':player.id,'matches':[m.id for m in matches]}


def test_club_results_unknowns_and_historical_player_attribution(client,club_evidence):
    d=club_evidence;r=client.get(f"/analytics/clubs/{d['alpha']}?season_id={d['season']}")
    assert r.status_code==200
    body=r.json();s=body['summary']
    assert (s['played'],s['wins'],s['draws'],s['losses'],s['points'])==(2,1,1,0,4)
    assert (s['goals_for'],s['goals_against'],s['goals_per_game'])==(3,1,1.5)
    assert body['home']['played']==1 and body['away']['played']==1
    assert body['coverage']['finished_matches']==3 and body['coverage']['scored_matches']==2
    assert body['matches'][2]['outcome'] is None
    assert body['squad'][0]['id']==d['player']
    assert body['squad'][0]['goals']==2 and body['squad'][0]['minutes_played']==90
    assert body['recorded_player_totals']['goals']==2
    assert body['pass_completion_pct']==75


def test_club_directory_filters_pagination_and_literal_search(client,club_evidence):
    assert client.get('/club-directory?page_size=1').json()['total']==3
    response=client.get('/club-directory?country=england&name=club&page_size=1').json()
    assert response['total']==2 and response['total_pages']==2 and response['clubs'][0]['name']=='Alpha Club'
    assert client.get('/club-directory?name=%25').json()['total']==0
    assert client.get('/club-directory?page_size=61').status_code==422
    assert client.get('/clubs').status_code==200  # Original list contract retained.


def test_derived_table_excludes_unknown_scores(client,club_evidence):
    d=club_evidence;body=client.get(f"/analytics/competitions/{d['competition']}/table?season_id={d['season']}").json()
    assert body['matches']==2 and len(body['rows'])==2
    assert [(r['name'],r['points']) for r in body['rows']]==[('Alpha Club',4),('Beta Club',1)]


def test_multiple_sources_require_selection(client,club_evidence):
    d=club_evidence
    with TestingSessionLocal() as db:
        batch=ImportBatch(user_id=None,kind='club-demo',source='Other provider',rights_basis='Disposable software fixture',status='complete',report={});db.add(batch);db.flush()
        db.add(Match(home_club_id=d['alpha'],away_club_id=d['beta'],competition_id=d['competition'],season_id=d['season'],kickoff_at=datetime(2026,3,1,tzinfo=timezone.utc),status='finished',home_score=9,away_score=0,import_batch_id=batch.id));db.commit()
    assert client.get(f"/analytics/clubs/{d['alpha']}").json()['status']=='source_required'
    assert client.get(f"/analytics/clubs/{d['alpha']}?data_source=%20%20").json()['status']=='source_required'
    selected=client.get(f"/analytics/clubs/{d['alpha']}?data_source=manual").json()
    assert selected['summary']['points']==4 and selected['summary']['goals_for']==3
    assert client.get(f"/analytics/competitions/{d['competition']}/table?season_id={d['season']}").json()['status']=='source_required'
    assert client.get(f"/analytics/competitions/{d['competition']}/table?season_id={d['season']}&data_source=%20%20").json()['status']=='source_required'


def test_club_without_results_does_not_claim_zero_goal_history(client,club_evidence):
    body=client.get(f"/analytics/clubs/{club_evidence['gamma']}").json()
    assert body['status']=='no_results' and body['summary']['goals_for'] is None and body['summary']['points'] is None
    assert client.get('/analytics/clubs/999999').status_code==404


def test_final_results_require_both_values_and_finished_status(admin_client,club_evidence):
    d=club_evidence;m=d['matches'][3]
    assert admin_client.put(f'/matches/{m}/result',json={'home_score':1,'away_score':0}).status_code==400
    assert admin_client.patch(f'/matches/{m}',json={'status':'finished'}).status_code==200
    assert admin_client.put(f'/matches/{m}/result',json={'home_score':1}).status_code==422
    assert admin_client.put(f'/matches/{m}/result',json={'home_score':-1,'away_score':0}).status_code==422
    result=admin_client.put(f'/matches/{m}/result',json={'home_score':1,'away_score':0})
    assert result.status_code==200 and result.json()['home_score']==1
    assert admin_client.patch(f'/matches/{m}',json={'status':'scheduled'}).status_code==409


def test_final_result_writes_require_admin(client,viewer_user,club_evidence):
    url=f"/matches/{club_evidence['matches'][0]}/result";payload={'home_score':7,'away_score':2}
    assert client.put(url,json=payload).status_code==401
    from app.core.security import create_access_token
    viewer_headers={'Authorization':'Bearer '+create_access_token(viewer_user.id,viewer_user.token_version)}
    assert client.put(url,json=payload,headers=viewer_headers).status_code==403


def test_final_scores_cannot_contradict_recorded_player_goals(admin_client,club_evidence):
    d=club_evidence;m=d['matches'][0]
    assert admin_client.put(f'/matches/{m}/result',json={'home_score':1,'away_score':0}).status_code==400
    assert admin_client.get(f'/matches/{m}').json()['home_score']==2
    stats={'minutes_played':90,'goals':3,'assists':0,'shots':3}
    assert admin_client.put(f"/matches/{m}/player-stats/{d['player']}",json=stats).status_code==400
    assert admin_client.get(f'/matches/{m}/player-stats').json()[0]['goals']==2


def test_goal_events_cannot_exceed_a_known_final_result(admin_client,club_evidence):
    d=club_evidence;m=d['matches'][2]
    with TestingSessionLocal() as db:
        db.add(MatchParticipant(match_id=m,player_id=d['player'],club_id=d['alpha']));db.commit()
    assert admin_client.put(f'/matches/{m}/result',json={'home_score':0,'away_score':0}).status_code==200
    event={'player_id':d['player'],'event_type':'goal','minute':10}
    assert admin_client.post(f'/matches/{m}/events',json=event).status_code==400
    assert admin_client.put(f'/matches/{m}/result',json={'home_score':1,'away_score':0}).status_code==200
    assert admin_client.post(f'/matches/{m}/events',json=event).status_code==201
    assert admin_client.put(f'/matches/{m}/result',json={'home_score':0,'away_score':0}).status_code==400
