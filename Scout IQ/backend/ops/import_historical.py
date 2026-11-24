"""Download and/or load the pinned historical archive."""
import argparse
import json
import os
from pathlib import Path
import sys

from dotenv import dotenv_values
from sqlalchemy import create_engine
from sqlalchemy.engine import make_url

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from providers.ingest import ingest
from providers.sources import verify


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("mode", choices=("download", "stage", "promote"))
    parser.add_argument("--raw-dir", required=True, type=Path)
    parser.add_argument("--receipt", type=Path)
    args = parser.parse_args()
    manifest = verify(args.raw_dir, fetch=args.mode == "download")
    if args.mode == "download":
        print(json.dumps(manifest, indent=2))
        return
    if args.receipt is None:
        parser.error("supply --receipt to write or read the staging validation")
    config = dotenv_values(Path(__file__).resolve().parents[1] / ".env")
    key = "FOOTBALL_STAGE_DATABASE_URL" if args.mode == "stage" else "DATABASE_URL"
    target = make_url(os.environ.get(key) or config.get(key) or "")
    if target.host not in {"localhost", "127.0.0.1", "::1"}:
        raise ValueError("Use a local database for this command")
    if args.mode == "stage" and not target.database.startswith("scoutiq_football_stage"):
        raise ValueError("Stage into a database named scoutiq_football_stage*")
    if args.mode == "promote" and target.database != "scoutiq":
        raise ValueError("Use the local scoutiq development database for promotion")
    expected = json.loads(args.receipt.read_bytes()) if args.mode == "promote" else None
    engine = create_engine(target, hide_parameters=True)
    wrapper = engine.raw_connection()
    try:
        with wrapper.driver_connection.transaction():
            result = ingest(wrapper.driver_connection, args.raw_dir, manifest, expected)
        if args.mode == "stage":
            args.receipt.write_text(json.dumps(result, indent=2) + "\n", encoding="utf-8")
        print(json.dumps(result, indent=2))
    finally:
        wrapper.close()
        engine.dispose()


if __name__ == "__main__":
    try:
        main()
    except Exception as exc:
        print(f"Historical import failed ({type(exc).__name__}).", file=sys.stderr)
        if isinstance(exc, ValueError):
            print(str(exc), file=sys.stderr)
        sys.exit(1)
