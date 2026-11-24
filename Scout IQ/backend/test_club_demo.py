import hashlib,json
from pathlib import Path
from uuid import uuid4
import pytest
from alembic import command
from alembic.config import Config
from sqlalchemy import create_engine,text
from sqlalchemy.engine import make_url
from sqlalchemy.orm import Session
from conftest import test_engine,TEST_DATABASE_URL
from app.models import Player,ImportBatch,Match
from app.schemas.statistics import StatsValues
from ops.load_club_demo import DEMO_DIR,load_club_demo


def test_professional_demo_provenance_and_coverage():
    raw=(DEMO_DIR/'england-2017-18.json').read_bytes();data=json.loads(raw);manifest=json.loads((DEMO_DIR/'england-2017-18-manifest.json').read_text(encoding='utf-8'))
    assert hashlib.sha256(raw).hexdigest()==manifest['dataset_sha256']
    assert data['license']=='CC BY 4.0' and data['age_as_of']=='2018-05-13'
    assert manifest['counts']=={'clubs':20,'players':515,'memberships':529,'matches':380,'roster':10443,'statistics':10277,'omitted':166}
    assert all(m['home_score'] is not None and m['away_score'] is not None for m in data['matches'])
    for row in data['statistics']:
        StatsValues.model_validate({key:row[key] for key in StatsValues.model_fields})
        assert row['tackles'] is None and row['progressive_passes'] is None
    assert any('disagree' in row['reason'] for row in data['omitted'])


def test_club_demo_requires_explicit_append_and_named_target():
    with pytest.raises(RuntimeError,match='allow_append'):load_club_demo('postgresql+psycopg://unused:unused@localhost/scoutiq')
    with pytest.raises(RuntimeError,match='named ScoutIQ'):load_club_demo('postgresql+psycopg://unused:unused@localhost/production',allow_append=True)


def test_club_demo_append_is_atomic_idempotent_and_preserves_existing_players(setup_test_database,tmp_path,monkeypatch):
    schema='scoutiq_club_demo_test_'+uuid4().hex[:8]
    with test_engine.begin() as conn:
        assert conn.scalar(text('SELECT current_database()'))=='scoutiq_test'
        conn.execute(text(f'CREATE SCHEMA "{schema}"'));conn.execute(text(f'SET LOCAL search_path TO "{schema}",public'))
        config=Config(str(Path(__file__).with_name('alembic.ini')));config.attributes['connection']=conn;command.upgrade(config,'head')
        club=conn.scalar(text("INSERT INTO clubs(name) VALUES ('Preserved local club') RETURNING id"))
        conn.execute(text("INSERT INTO players(name,age,position,club,club_id,goals,assists,minutes_played) VALUES ('Preserved local player',25,'CM','Preserved local club',:club,7,8,900)"),{'club':club})
    url=make_url(TEST_DATABASE_URL).update_query_dict({'options':'-csearch_path='+schema+',public'});engine=create_engine(url)
    try:
        data=json.loads((DEMO_DIR/'england-2017-18.json').read_bytes());data['statistics'][0]['goals']=999
        raw=json.dumps(data).encode();(tmp_path/'england-2017-18.json').write_bytes(raw)
        manifest=json.loads((DEMO_DIR/'england-2017-18-manifest.json').read_text(encoding='utf-8'));manifest['dataset_sha256']=hashlib.sha256(raw).hexdigest();(tmp_path/'england-2017-18-manifest.json').write_text(json.dumps(manifest),encoding='utf-8')
        import ops.load_club_demo as loader
        with monkeypatch.context() as scoped:
            scoped.setattr(loader,'DEMO_DIR',tmp_path)
            with pytest.raises(ValueError):load_club_demo(TEST_DATABASE_URL,schema=schema,allow_append=True)
        with Session(engine) as db: assert db.query(Player).count()==1 and db.query(Match).count()==0 and db.query(ImportBatch).count()==0
        result=load_club_demo(TEST_DATABASE_URL,schema=schema,allow_append=True);assert result['status']=='imported'
        with Session(engine) as db:
            old=db.query(Player).filter(Player.name=='Preserved local player').one();assert (old.goals,old.assists,old.minutes_played)==(7,8,900)
            assert db.query(Player).count()==516 and db.query(Match).count()==380
            batch=db.query(ImportBatch).one();assert batch.user_id is None and 'no user account' in batch.report['operator']
            from app.services.clubs import competition_table,club_profile
            sample=db.query(Match).first();table=competition_table(db,sample.competition_id,sample.season_id)
            assert len(table['rows'])==20 and table['rows'][0]['name']=='Manchester City' and table['rows'][0]['points']==100
            assert all(r['played']==38 for r in table['rows'])
            profile=club_profile(db,table['rows'][0]['id'],sample.season_id);assert profile['summary']['goals_for']==106
            from app.services.data_quality import run_checks
            assert run_checks(db)['error_count']==0
        assert load_club_demo(TEST_DATABASE_URL,schema=schema,allow_append=True)['status']=='already_imported'
        with Session(engine) as db:assert db.query(Player).count()==516
    finally:
        engine.dispose()
        with test_engine.begin() as conn:
            assert conn.scalar(text('SELECT current_database()'))=='scoutiq_test'
            conn.execute(text(f'DROP SCHEMA "{schema}" CASCADE'))
