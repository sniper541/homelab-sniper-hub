"""Private Hub accounts. Registration requires a fresh login by the existing owner."""
from hashlib import sha256
from secrets import token_urlsafe
from threading import Lock
from time import time

from argon2 import PasswordHasher
from argon2.exceptions import VerificationError
from fastapi import APIRouter, Depends, HTTPException, Request, Response
from pydantic import BaseModel, Field, SecretStr
from sqlalchemy import delete, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Mapped, mapped_column, Session

from app.database import Base, get_db
from app.models import Item
from app.auth import legacy_claims

COOKIE = "__Host-hub"
LIFETIME = 8 * 3600
hasher = PasswordHasher()
# The SQLite deployment has one process. Bound memory use for Argon2.
login_lock = Lock()
router = APIRouter(prefix="/api/auth")


class Account(Base):
    __tablename__ = "hub_accounts"
    subject: Mapped[str] = mapped_column(primary_key=True)
    username: Mapped[str] = mapped_column(unique=True)
    password_hash: Mapped[str]
    attempts: Mapped[int] = mapped_column(default=0)
    retry_at: Mapped[int] = mapped_column(default=0)


class LoginSession(Base):
    __tablename__ = "hub_sessions"
    digest: Mapped[str] = mapped_column(primary_key=True)
    subject: Mapped[str]
    expires: Mapped[int]


class Credentials(BaseModel):
    username: str = Field(max_length=80)
    password: SecretStr


def origin(request: Request):
    if request.headers.getlist("origin") != ["https://hub.sniper541.com"]:
        raise HTTPException(403, "Invalid origin")


def digest(request: Request):
    return sha256(request.cookies.get(COOKIE, "").encode()).hexdigest()


def local_user(request: Request, db: Session = Depends(get_db)):
    if request.method not in {"GET", "HEAD"} or "origin" in request.headers:
        origin(request)
    session = db.get(LoginSession, digest(request))
    if not session or session.expires <= time() or not db.get(Account, session.subject):
        raise HTTPException(401, "Sign in required")
    return session.subject


def issue(db, subject, request, response):
    now = int(time())
    token = token_urlsafe(32)
    db.execute(delete(LoginSession).where(
        (LoginSession.expires <= now) | (LoginSession.digest == digest(request))))
    db.add(LoginSession(digest=sha256(token.encode()).hexdigest(),
                        subject=subject, expires=now + LIFETIME))
    db.commit()
    response.headers["Cache-Control"] = "no-store"
    response.set_cookie(COOKIE, token, max_age=LIFETIME, secure=True, httponly=True, samesite="strict")


@router.post("/enroll", status_code=204, dependencies=[Depends(origin)])
def enroll(body: Credentials, request: Request, response: Response,
           claims=Depends(legacy_claims), db: Session = Depends(get_db)):
    issued = claims.get("auth_time")
    subject = claims["sub"]
    if (claims.get("typ") != "ID" or claims.get("azp") != "sniper-hub" or "act" in claims or type(issued) is not int
            or not 0 <= time() - issued <= 300
            or not db.scalar(select(Item.id).where(Item.owner_id == subject).limit(1))):
        raise HTTPException(403, "Fresh owner login required")
    username = body.username.strip().casefold()
    password = body.password.get_secret_value()
    if not 3 <= len(username) <= 80 or not 14 <= len(password) <= 256:
        raise HTTPException(400, "Invalid account details")
    with login_lock:
        if db.get(Account, subject):
            raise HTTPException(409, "Already enrolled")
        db.add(Account(subject=subject, username=username, password_hash=hasher.hash(password)))
        try:
            issue(db, subject, request, response)
        except IntegrityError:
            db.rollback()
            raise HTTPException(409, "Account already enrolled") from None


@router.post("/login", status_code=204, dependencies=[Depends(origin)])
def login(body: Credentials, request: Request, response: Response, db: Session = Depends(get_db)):
    denied = HTTPException(401, "Sign in failed")
    with login_lock:
        account = db.scalar(select(Account).where(Account.username == body.username.strip().casefold()))
        now = int(time())
        if not account or account.retry_at > now or len(body.password.get_secret_value()) > 256:
            raise denied
        try:
            hasher.verify(account.password_hash, body.password.get_secret_value())
        except VerificationError:
            account.attempts = min(10, account.attempts + 1)
            account.retry_at = now + min(300, 2 ** (account.attempts - 1))
            db.commit()
            raise denied from None
        account.attempts = account.retry_at = 0
        issue(db, account.subject, request, response)


@router.get("/session", status_code=204)
def check(response: Response, subject: str = Depends(local_user)):
    response.headers["Cache-Control"] = "no-store"


@router.post("/logout", status_code=204, dependencies=[Depends(origin)])
def logout(request: Request, response: Response, db: Session = Depends(get_db)):
    db.execute(delete(LoginSession).where(LoginSession.digest == digest(request)))
    db.commit()
    response.delete_cookie(COOKIE, secure=True, httponly=True, samesite="strict")
