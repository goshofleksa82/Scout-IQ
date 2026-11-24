"""Reproduce the attributed 2017/18 English club showcase without large JSON loads."""
from collections import defaultdict, Counter
from datetime import date, datetime, timedelta, timezone
from pathlib import Path
import argparse, hashlib, io, json, math, re, sys, zipfile

ROOT=Path(__file__).resolve().parent
sys.path.insert(0,str(ROOT.parent))
from app.schemas.statistics import StatsValues


def json_array(stream):
    decoder=json.JSONDecoder();buffer='';ended=False;position=0
    while True:
        chunk=stream.read(1024*1024)
        if not chunk: ended=True
        buffer=buffer[position:]+chunk;position=0
        while True:
            while position<len(buffer) and buffer[position].isspace():position+=1
            if position==len(buffer): break
            if buffer[position] in '[,': position+=1;continue
            if buffer[position]==']':
                if buffer[position+1:].strip() or stream.read().strip(): raise ValueError('Trailing JSON data')
                return
            try: value,end=decoder.raw_decode(buffer,position)
            except json.JSONDecodeError:
                if ended: raise
                break
            yield value;position=end
        if ended: raise ValueError('Incomplete JSON array')


def build(source,out=ROOT):
    provenance=[]
    for article in [7765196,7765310,7770599,7770422]:
        meta=json.loads((source/f'{article}-metadata.json').read_text(encoding='utf-8'))
        assert meta['license']['name']=='CC BY 4.0'
        for record in meta['files']:
            raw=source/record['name'];digest=hashlib.md5(raw.read_bytes()).hexdigest()
            assert digest==(record.get('computed_md5') or record.get('supplied_md5'))
            provenance.append({'article_doi':meta['doi'],'name':record['name'],'download_url':record['download_url'],'md5':digest})
    teams={t['wyId']:t for t in json.loads((source/'teams.json').read_text(encoding='utf-8'))}
    people={p['wyId']:p for p in json.loads((source/'players.json').read_text(encoding='utf-8'))}
    with zipfile.ZipFile(source/'matches.zip') as z: matches=json.loads(z.read('matches_England.json'))
    matches.sort(key=lambda m:(m['dateutc'],m['wyId']))
    assert len(matches)==380 and all(m['duration']=='Regular' and m['status']=='Played' for m in matches)
    pairs=defaultdict(lambda:{'goals':0,'assists':0,'shots':0,'passes_attempted':0,'passes_completed':0,'dismissal':None,'events':0})
    events=0
    with zipfile.ZipFile(source/'events.zip') as z, z.open('events_England.json') as raw, io.TextIOWrapper(raw,encoding='utf-8') as stream:
        for event in json_array(stream):
            events+=1
            if event['matchPeriod'] not in ['1H','2H']: continue
            key=(event['matchId'],event['playerId']);row=pairs[key];row['events']+=1;tags={t['id'] for t in event['tags']}
            shot=event['eventName']=='Shot' or event['eventName']=='Free Kick' and event['subEventName'] in ['Penalty','Free kick shot']
            if shot: row['shots']+=1;row['goals']+=int(101 in tags and 102 not in tags)
            row['assists']+=int(301 in tags)
            if event['eventName']=='Pass': row['passes_attempted']+=1;row['passes_completed']+=int(1801 in tags)
            if tags.intersection({1701,1703}):
                minute=min(90,(45 if event['matchPeriod']=='2H' else 0)+math.ceil(event['eventSec']/60))
                row['dismissal']=minute if row['dismissal'] is None else min(row['dismissal'],minute)
    clean=lambda s:re.sub(r'\\u([0-9a-fA-F]{4})',lambda m:chr(int(m[1],16)),s)
    roster=[];statistics=[];omitted=[];appearances=defaultdict(list);known_goals_checked=0
    for match in matches:
        for tid,side in match['teamsData'].items():
            tid=int(tid);formation=side['formation'];raw_subs=formation.get('substitutions');unknown_subs=not isinstance(raw_subs,list);subs=raw_subs if isinstance(raw_subs,list) else []
            starters={p['playerId'] for p in formation['lineup']}
            entered={s['playerIn'] for s in subs}
            for record in [*formation['lineup'],*[p for p in formation['bench'] if p['playerId'] in entered]]:
                pid=record['playerId'];roster.append({'match_id':match['wyId'],'player_id':pid,'team_id':tid});appearances[pid].append((match['dateutc'][:10],tid))
                feed=pairs[match['wyId'],pid]
                if unknown_subs:
                    omitted.append({'match':match['wyId'],'player':pid,'reason':'Substitution list unavailable'});continue
                if not feed['events']:
                    omitted.append({'match':match['wyId'],'player':pid,'reason':'No attributable event evidence'});continue
                if str(record.get('goals')).isdigit():
                    if int(record['goals'])!=feed['goals']:
                        omitted.append({'match':match['wyId'],'player':pid,'reason':'Source lineup and event goals disagree'});continue
                    known_goals_checked+=1
                start=0 if pid in starters else next(s['minute'] for s in subs if s['playerIn']==pid)
                end=next((s['minute'] for s in subs if s['playerOut']==pid),90)
                if str(record.get('redCards'))=='1' and feed['dismissal'] is None:
                    omitted.append({'match':match['wyId'],'player':pid,'reason':'Dismissal minute unknown'});continue
                if feed['dismissal'] is not None: end=min(end,feed['dismissal'])
                minutes=max(0,min(90,end)-min(90,start))
                if minutes==0:
                    omitted.append({'match':match['wyId'],'player':pid,'reason':'No reconstructable regulation minutes'});continue
                values={k:feed[k] for k in ['goals','assists','shots','passes_attempted','passes_completed']}
                values.update(minutes_played=minutes,tackles=None,progressive_passes=None,progressive_carries=None)
                StatsValues.model_validate(values)
                statistics.append({'match_id':match['wyId'],'player_id':pid,'team_id':tid,**values})
    totals=defaultdict(lambda:{'goals':0,'assists':0,'minutes_played':0})
    for row in statistics:
        for key in totals[row['player_id']]: totals[row['player_id']][key]+=row[key]
    as_of=date.fromisoformat(max(m['dateutc'][:10] for m in matches));start=min(m['dateutc'][:10] for m in matches)
    players=[];memberships=[]
    for pid,records in sorted(appearances.items()):
        person=people[pid];born=date.fromisoformat(person['birthDate']);records=sorted(set(records));tid=records[-1][1]
        role={'Forward':'FW','Midfielder':'CM','Defender':'CB','Goalkeeper':'GK'}[person['role']['name']]
        players.append({'external_id':str(pid),'name':clean(' '.join(filter(None,[person['firstName'],person['lastName']]))),'age':as_of.year-born.year-((as_of.month,as_of.day)<(born.month,born.day)),'position':role,'club':clean(teams[tid]['name']),'team_id':tid,**totals[pid]})
        # These are observed spells, not claimed transfer/contract dates.
        spell=[]
        for observed in records:
            if spell and observed[1]!=spell[-1][1]:
                memberships.append({'player_id':pid,'team_id':spell[0][1],'joined_on':spell[0][0],'left_on':(date.fromisoformat(spell[-1][0])+timedelta(days=1)).isoformat()});spell=[]
            spell.append(observed)
        memberships.append({'player_id':pid,'team_id':spell[0][1],'joined_on':spell[0][0],'left_on':(date.fromisoformat(spell[-1][0])+timedelta(days=1)).isoformat()})
    match_rows=[];clubs={int(t) for m in matches for t in m['teamsData']}
    for match in matches:
        home=next(v for v in match['teamsData'].values() if v['side']=='home');away=next(v for v in match['teamsData'].values() if v['side']=='away')
        match_rows.append({'external_id':str(match['wyId']),'home_team_id':home['teamId'],'away_team_id':away['teamId'],'home_score':home['score'],'away_score':away['score'],'kickoff_at':datetime.fromisoformat(match['dateutc']).replace(tzinfo=timezone.utc).isoformat(),'duration_minutes':90,'status':'finished'})
    data={'schema_version':2,'source':'Wyscout open dataset · England 2017–18','license':'CC BY 4.0','license_url':'https://creativecommons.org/licenses/by/4.0/','citation':'Pappalardo et al. (2019), Scientific Data 6, 236. https://doi.org/10.1038/s41597-019-0247-7','collection':'https://doi.org/10.6084/m9.figshare.c.4415000','age_as_of':as_of.isoformat(),'observation_window':'English league 2017–18, 380 recorded matches. Regulation minutes reconstructed from lineups, substitutions and dismissal tags, rounded up to whole dismissal minutes and capped at 90; added time excluded. Source assist tag 301; shots include penalties/direct free kicks; passes use Pass events and accuracy tag 1801. Unknown tackles/progressive actions remain missing. Omitted playing-time samples are listed.','team_context':'Professional clubs represented in the historical 2017–18 sample. Player club is their last observed club in that season, not a current contract. Membership intervals are observed appearance spells, not actual transfer dates.','position_context':'Broad source roles: Forward→FW, Midfielder→CM, Defender→CB, Goalkeeper→GK.','competition':{'name':'Premier League 2017–18 · licensed demo','country':'England'},'season':{'name':'Premier League 2017–18 demo','starts_on':start,'ends_on':as_of.isoformat()},'clubs':[{'external_id':str(t),'name':clean(teams[t]['name']),'country':teams[t]['area']['name']} for t in sorted(clubs)],'players':players,'memberships':memberships,'matches':match_rows,'roster':roster,'statistics':statistics,'omitted':omitted}
    raw=(json.dumps(data,ensure_ascii=False,indent=2)+'\n').encode('utf-8');out.mkdir(parents=True,exist_ok=True);(out/'england-2017-18.json').write_bytes(raw)
    manifest={'dataset_sha256':hashlib.sha256(raw).hexdigest(),'counts':{key:len(data[key]) for key in ['clubs','players','memberships','matches','roster','statistics','omitted']},'validation':{'events_read':events,'known_player_goal_fields_checked':known_goals_checked,'all_statistics_pass_schema_validation':True,'all_results_from_source_match_scores':True},'source_files':provenance}
    (out/'england-2017-18-manifest.json').write_text(json.dumps(manifest,indent=2)+'\n',encoding='utf-8')
    return manifest


if __name__=='__main__':
    parser=argparse.ArgumentParser();parser.add_argument('--source-dir',type=Path,required=True);parser.add_argument('--output-dir',type=Path,default=ROOT);args=parser.parse_args()
    print(json.dumps(build(args.source_dir,args.output_dir),indent=2))
