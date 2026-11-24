"""Explicit, append-only licensed showcase import. Never called by server startup."""
from pathlib import Path
from datetime import date
import argparse,hashlib,json,os,re,sys
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from sqlalchemy import create_engine,func,insert,select,text
from sqlalchemy.engine import make_url
from sqlalchemy.orm import Session
from app.core.urls import normalize_database_url
from app.core.auditing import set_actor
from app.models import Club,Competition,ImportBatch,ImportIdentity,Match,MatchParticipant,Membership,Player,PlayerMatchStats,Season,User
from app.schemas import PlayerCreate
from app.schemas.matches import MatchCreate
from app.schemas.statistics import StatsValues

DEMO_DIR=Path(__file__).resolve().parents[1]/'demo'


def load_club_demo(database_url,actor_username=None,schema=None,allow_append=False):
    if not allow_append: raise RuntimeError('Explicit allow_append is required; no data was changed')
    url=make_url(normalize_database_url(database_url))
    test_schema=url.database=='scoutiq_test' and schema and re.fullmatch(r'scoutiq_club_demo_[a-z0-9_]+',schema)
    if url.database not in {'scoutiq','scoutiq_staging'} and not (url.database or '').startswith('scoutiq_demo') and not test_schema:
        raise RuntimeError('Use a named ScoutIQ application/demo target or an isolated disposable test schema')
    if schema and not test_schema: raise RuntimeError('Schema overrides are restricted to disposable club-demo test schemas')
    if test_schema: url=url.update_query_dict({'options':'-csearch_path='+schema+',public'})
    raw=(DEMO_DIR/'england-2017-18.json').read_bytes();manifest=json.loads((DEMO_DIR/'england-2017-18-manifest.json').read_text(encoding='utf-8'))
    digest=hashlib.sha256(raw).hexdigest()
    if digest!=manifest['dataset_sha256']: raise RuntimeError('Club demo checksum mismatch')
    data=json.loads(raw)
    if data['license']!='CC BY 4.0': raise RuntimeError('Unexpected demonstration rights')
    engine=create_engine(url,connect_args={'connect_timeout':10})
    try:
        with Session(engine,autoflush=False) as db:
            db.execute(text('SELECT pg_advisory_xact_lock(705041851)'))
            existing=db.scalar(select(ImportBatch).where(ImportBatch.kind=='club-demo',ImportBatch.source==data['source'],ImportBatch.status=='complete'))
            if existing:
                if existing.report.get('dataset_sha256')!=digest: raise RuntimeError('A different version is already imported; existing data is never overwritten')
                return {'status':'already_imported',**manifest['counts']}
            actor=None
            if actor_username:
                actor=db.scalar(select(User).where(User.username==actor_username,User.role=='admin',User.is_active.is_(True)))
                if actor is None: raise RuntimeError('The named actor must be an existing active administrator')
                set_actor(db,actor.id)
            report={key:data[key] for key in ['age_as_of','observation_window','team_context','position_context','citation','collection','license_url']}
            report.update(demo=True,dataset_sha256=digest,counts=manifest['counts'],omitted_samples=data['omitted'],operator='authenticated administrator' if actor else 'trusted local operator CLI; no user account created')
            batch=ImportBatch(user_id=actor.id if actor else None,kind='club-demo',source=data['source'],rights_basis='CC BY 4.0; Pappalardo et al. (2019). https://doi.org/10.1038/s41597-019-0247-7',status='complete',report=report)
            competition=Competition(**data['competition']);season=Season(name=data['season']['name'],starts_on=date.fromisoformat(data['season']['starts_on']),ends_on=date.fromisoformat(data['season']['ends_on']))
            # Reusing a previously named competition/season could hide a partial
            # or unrelated import. Require the complete idempotent batch above.
            if db.scalar(select(Competition.id).where(func.lower(Competition.name)==competition.name.lower())) or db.scalar(select(Season.id).where(func.lower(Season.name)==season.name.lower())):
                raise RuntimeError('Named demo entities already exist without the verified complete batch; review before importing')
            db.add_all([batch,competition,season]);db.flush()
            clubs={}
            for record in data['clubs']:
                existing_club=db.scalar(select(Club).where(func.lower(Club.name)==record['name'].lower(),func.lower(Club.country)==record['country'].lower()))
                if existing_club: raise RuntimeError('A club with the same name and country already exists; existing relationships are never overwritten')
                row=Club(name=record['name'],country=record['country'],competition_id=competition.id);db.add(row);db.flush();clubs[int(record['external_id'])]=row
            identities=[]
            def identity(kind,external,row_id,values):
                identities.append({'source':data['source'].casefold(),'kind':kind,'external_id':str(external),'record_id':row_id,'fingerprint':hashlib.sha256(json.dumps(values,sort_keys=True,default=str).encode()).hexdigest(),'batch_id':batch.id})
            players={}
            for record in data['players']:
                values=PlayerCreate.model_validate({**{k:record[k] for k in ['name','age','position','club','goals','assists','minutes_played']},'club_id':clubs[record['team_id']].id}).model_dump()
                row=Player(**values,import_batch_id=batch.id);db.add(row);db.flush();players[int(record['external_id'])]=row;identity('players',record['external_id'],row.id,values)
            for record in data['memberships']:
                db.add(Membership(player_id=players[record['player_id']].id,club_id=clubs[record['team_id']].id,season_id=season.id,joined_on=date.fromisoformat(record['joined_on']),left_on=date.fromisoformat(record['left_on'])))
            matches={}
            for record in data['matches']:
                values=MatchCreate.model_validate({'home_club_id':clubs[record['home_team_id']].id,'away_club_id':clubs[record['away_team_id']].id,'competition_id':competition.id,'season_id':season.id,**{k:record[k] for k in ['kickoff_at','duration_minutes','status','home_score','away_score']}}).model_dump()
                row=Match(**values,import_batch_id=batch.id);db.add(row);db.flush();matches[int(record['external_id'])]=row;identity('matches',record['external_id'],row.id,values)
            roster=[{'match_id':matches[r['match_id']].id,'player_id':players[r['player_id']].id,'club_id':clubs[r['team_id']].id} for r in data['roster']]
            db.execute(insert(MatchParticipant),roster);db.flush()
            values=[];external={}
            for record in data['statistics']:
                stats=StatsValues.model_validate({k:record[k] for k in StatsValues.model_fields}).model_dump()
                row={'match_id':matches[record['match_id']].id,'player_id':players[record['player_id']].id,'import_batch_id':batch.id,**stats};values.append(row)
                external[row['match_id'],row['player_id']]=(f"{record['match_id']}:{record['player_id']}",stats)
            for offset in range(0,len(values),500):
                inserted=db.execute(insert(PlayerMatchStats).returning(PlayerMatchStats.id,PlayerMatchStats.match_id,PlayerMatchStats.player_id),values[offset:offset+500]).all()
                for row_id,match_id,player_id in inserted:
                    key,stats=external[match_id,player_id];identity('player-stats',key,row_id,stats)
            for offset in range(0,len(identities),500): db.execute(insert(ImportIdentity),identities[offset:offset+500])
            db.commit();return {'status':'imported',**manifest['counts']}
    finally: engine.dispose()


if __name__=='__main__':
    from dotenv import load_dotenv
    load_dotenv(Path(__file__).resolve().parents[1]/'.env')
    parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--allow-append',action='store_true',required=True);parser.add_argument('--actor');args=parser.parse_args()
    if not os.environ.get('DATABASE_URL'): raise SystemExit('Set DATABASE_URL in an environment secret')
    print(json.dumps(load_club_demo(os.environ['DATABASE_URL'],args.actor,allow_append=args.allow_append),indent=2))
