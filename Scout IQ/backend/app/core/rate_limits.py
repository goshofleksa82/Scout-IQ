"""Shared fixed-window quotas. PostgreSQL supplies the clock and atomic increments."""
import hmac
import ipaddress

import jwt
from fastapi import Depends, HTTPException, Request
from sqlalchemy import delete, func, select, tuple_
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.database import SessionLocal
from app.core.security import decode_access_claims
from app.models import RateLimitBucket, User


def get_rate_db():
    # A failed login or a rolled-back write must still consume its quota.
    with SessionLocal() as db:
        yield db


def peer_identity(request):
    # Uvicorn resolves trusted ingress. Never read forwarding headers here.
    host = request.client.host if request.client else "unknown"
    try:
        address = ipaddress.ip_address(host)
    except ValueError:
        return host
    if address.version == 6:
        if address.ipv4_mapped:
            return str(address.ipv4_mapped)
        return str(ipaddress.ip_network((address, 64), strict=False))
    return str(address)


def database_seconds(db):
    return int(db.scalar(select(func.extract("epoch", func.clock_timestamp()))))


def consume(db, action, limits, window):
    bucket = RateLimitBucket
    try:
        now = database_seconds(db)
        expires = (now // window + 1) * window
        expired = (select(bucket.key, bucket.expires_at)
                   .where(bucket.expires_at <= now).order_by(bucket.expires_at, bucket.key)
                   .limit(64).with_for_update(skip_locked=True))
        db.execute(delete(bucket).where(tuple_(bucket.key, bucket.expires_at).in_(expired))
                   .execution_options(synchronize_session=False))
        for scope, identity, maximum in limits:
            key = hmac.new(settings.jwt_secret.encode(),
                           f"scoutiq/quota/{action}/{scope}/{identity}".encode(), "sha256").hexdigest()
            statement = insert(bucket).values(key=key, expires_at=expires, count=1)
            statement = statement.on_conflict_do_update(
                index_elements=[bucket.key, bucket.expires_at],
                set_={"count": bucket.count + 1}, where=bucket.count < maximum,
            ).returning(bucket.count)
            if db.scalar(statement) is None:
                # Preserve an earlier peer increment even if an account limit blocked the request.
                db.commit()
                raise HTTPException(429, "Too many requests. Please try again later.",
                                    headers={"Retry-After": str(expires - now)})
        db.commit()
    except SQLAlchemyError:
        db.rollback()
        raise HTTPException(503, "Request quota service unavailable") from None


def limit_account(db, request, action, username=None):
    maximum = getattr(settings, action + "_limit")
    # A shared NAT can serve several accounts. Individual account limits still apply.
    limits = [("peer", peer_identity(request), maximum * 4 if username is not None else maximum)]
    if username is not None:
        limits.append(("account", username.casefold(), maximum))
    consume(db, action, limits, 60 if action == "refresh" else 900)


def limit_analytics(request: Request, db: Session = Depends(get_rate_db)):
    scope, identity = "peer", peer_identity(request)
    scheme, _, token = request.headers.get("authorization", "").partition(" ")
    if scheme.lower() == "bearer" and token:
        try:
            user_id, version = decode_access_claims(token)
        except jwt.PyJWTError:
            pass  # Public analytics remain available under the anonymous peer limit.
        else:
            user = db.get(User, user_id)
            if user and user.is_active and user.token_version == version:
                scope, identity = "user", str(user_id)
    consume(db, "analytics", [(scope, identity, settings.analytics_limit)], 60)
