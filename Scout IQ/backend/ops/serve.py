"""Container entry point. Database migrations run separately, once per deployment."""
import os,sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
import uvicorn
from app.core.config import settings
from app.core.database import engine
from app.core.operations import SafeJSONFormatter
from app.core.runtime_access import has_limited_database_access

config={'version':1,'disable_existing_loggers':False,'formatters':{'safe':{'()':SafeJSONFormatter}},'handlers':{'stdout':{'class':'logging.StreamHandler','formatter':'safe','stream':'ext://sys.stdout'}},'root':{'handlers':['stdout'],'level':'INFO'},'loggers':{'uvicorn':{'handlers':['stdout'],'level':'INFO','propagate':False},'uvicorn.error':{'level':'INFO'},'uvicorn.access':{'handlers':[],'propagate':False}}}
trusted_ingress = os.getenv('FORWARDED_ALLOW_IPS', '')
if '*' in trusted_ingress:
    raise RuntimeError('Configure explicit trusted ingress peers')
if settings.environment in {'staging', 'production'}:
    with engine.connect() as connection:
        if not has_limited_database_access(connection):
            raise SystemExit('Hosted API requires a least-privilege PostgreSQL runtime role')
uvicorn.run('app.main:app',host='0.0.0.0',port=int(os.getenv('PORT','8001')),proxy_headers=bool(trusted_ingress),forwarded_allow_ips=trusted_ingress,access_log=False,log_config=config)
