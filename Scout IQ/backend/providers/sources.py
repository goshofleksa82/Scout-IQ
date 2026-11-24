"""Pinned public releases. Raw files belong outside the source checkout."""
import hashlib
import json
import os
import tempfile
import time
import urllib.request
from pathlib import Path

ARTICLES = {7765196: (3, "players.json"), 7765310: (3, "teams.json"),
            7765316: (4, "competitions.json"), 7770422: (1, "matches.zip"),
            7770599: (1, "events.zip"), 11743818: (1, "tags2name.csv"),
            11743836: (1, "eventid2name.csv")}
OPEN_REV = "41a6eb96ba816757ff892387da5cb111390a7f9c"
OPEN_BASE = f"https://raw.githubusercontent.com/openfootball/football.json/{OPEN_REV}/"

def digest(path, algorithm="sha256"):
    with path.open("rb") as stream:
        return hashlib.file_digest(stream, algorithm).hexdigest()

def download(url, dest, md5=None):
    if dest.exists() and md5 and digest(dest,"md5")==md5:
        return
    for attempt in range(3):
        try:
            with tempfile.NamedTemporaryFile(dir=dest.parent,delete=False) as out:
                tmp=Path(out.name)
                with urllib.request.urlopen(url,timeout=60) as response:
                    while block:=response.read(1<<20):
                        out.write(block)
            if md5 and digest(tmp,"md5")!=md5:
                raise ValueError("Download checksum mismatch")
            os.replace(tmp,dest)
            return
        except (OSError,ValueError):
            if attempt==2: raise
            time.sleep(1+attempt)
        finally:
            if 'tmp' in locals(): tmp.unlink(missing_ok=True)

def verify(directory, fetch=False):
    if directory.resolve().is_relative_to(Path(__file__).resolve().parents[3]):
        raise ValueError("Choose a raw directory outside the repository")
    directory.mkdir(exist_ok=True,parents=True)
    sources=[]
    for article,(version,name) in ARTICLES.items():
        path=directory/name
        metadata=directory/f"{article}-metadata.json"
        if fetch: download(f"https://api.figshare.com/v2/articles/{article}/versions/{version}",metadata)
        meta=json.loads(metadata.read_bytes())
        expected_doi=f"10.6084/m9.figshare.{article}.v{version}"
        if meta["doi"]!=expected_doi or meta["license"]["name"]!="CC BY 4.0":
            raise ValueError(f"Unexpected rights/version for {name}")
        record=next(r for r in meta["files"] if r["name"]==name)
        md5=record["computed_md5"]
        if fetch: download(record["download_url"],path,md5)
        if digest(path,"md5")!=md5: raise ValueError(f"Source checksum mismatch: {name}")
        sources.append(dict(file=name,source=expected_doi,license="CC BY 4.0",sha256=digest(path)))
    for name,remote in [("openfootball-license.md","LICENSE.md"),("openfootball-en.json","2017-18/en.1.json")]:
        path=directory/name
        if fetch: download(OPEN_BASE+remote,path)
        sources.append(dict(file=name,source=OPEN_BASE+remote,license="CC0-1.0",sha256=digest(path)))
    if "CC0" not in (directory/"openfootball-license.md").read_text(encoding="utf-8"):
        raise ValueError("Unexpected OpenFootball dedication")
    return sources
