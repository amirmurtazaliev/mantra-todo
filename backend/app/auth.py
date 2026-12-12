from datetime import UTC, datetime, timedelta
from hashlib import sha256
from secrets import token_urlsafe
from typing import Annotated
from uuid import UUID, uuid4

from fastapi import APIRouter, Cookie, Depends, HTTPException, Response
from pydantic import BaseModel, EmailStr, StringConstraints
from pwdlib import PasswordHash
from sqlalchemy import delete, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import Session

from .config import settings
from .db import get_session
from .models import Account, LoginSession

COOKIE = "mantra_session"
SESSION_LIFETIME = timedelta(days=7)
passwords = PasswordHash.recommended()
dummy_hash = passwords.hash(token_urlsafe(32))

router = APIRouter(prefix="/api/auth", tags=["Accounts"])
Database = Annotated[Session, Depends(get_session)]
SessionCookie = Annotated[str | None, Cookie(alias=COOKIE)]


class SignIn(BaseModel):
    email: EmailStr
    password: Annotated[str, StringConstraints(min_length=1, max_length=128)]


class Register(SignIn):
    password: Annotated[str, StringConstraints(min_length=8, max_length=128)]


class AccountRead(BaseModel):
    id: UUID
    email: EmailStr


def digest(token: str) -> str:
    return sha256(token.encode()).hexdigest()


def open_session(session: Session, account_id: UUID, previous_token: str | None) -> str:
    now = datetime.now(UTC)
    session.execute(delete(LoginSession).where(LoginSession.expires_at <= now))
    if previous_token:
        session.execute(delete(LoginSession).where(LoginSession.token_hash == digest(previous_token)))
    token = token_urlsafe(32)
    session.add(LoginSession(token_hash=digest(token), account_id=account_id, expires_at=now + SESSION_LIFETIME))
    return token


def set_cookie(response: Response, token: str) -> None:
    response.set_cookie(
        COOKIE, token, max_age=int(SESSION_LIFETIME.total_seconds()),
        httponly=True, secure=settings.session_cookie_secure, samesite="strict",
    )


def current_account(session: Database, token: SessionCookie = None) -> AccountRead:
    if token and len(token) <= 128:
        # End the authentication read transaction before the task handler starts its transaction.
        with session.begin():
            query = (
                select(Account.id, Account.email)
                .join(LoginSession, LoginSession.account_id == Account.id)
                .where(LoginSession.token_hash == digest(token), LoginSession.expires_at > datetime.now(UTC))
            )
            row = session.execute(query).one_or_none()
            if row:
                return AccountRead(id=row.id, email=row.email)
    raise HTTPException(401, "Please sign in.")


Authenticated = Annotated[AccountRead, Depends(current_account)]


@router.post("/register", status_code=201)
def register(data: Register, response: Response, session: Database, token: SessionCookie = None) -> AccountRead:
    email = data.email.casefold()
    account_id = uuid4()
    password_hash = passwords.hash(data.password)
    with session.begin():
        created = session.scalar(
            insert(Account)
            .values(id=account_id, email=email, password_hash=password_hash, board_initialized=False)
            .on_conflict_do_nothing(index_elements=[Account.email])
            .returning(Account.id)
        )
        if created is None:
            raise HTTPException(409, "An account with this email already exists.")
        new_token = open_session(session, account_id, token)
    set_cookie(response, new_token)
    return AccountRead(id=account_id, email=email)


@router.post("/login")
def login(data: SignIn, response: Response, session: Database, token: SessionCookie = None) -> AccountRead:
    with session.begin():
        account = session.scalar(select(Account).where(Account.email == data.email.casefold()))
        valid, replacement = passwords.verify_and_update(data.password, account.password_hash if account else dummy_hash)
        if account is None or not valid:
            raise HTTPException(401, "Incorrect email or password.")
        if replacement:
            account.password_hash = replacement
        result = AccountRead(id=account.id, email=account.email)
        new_token = open_session(session, account.id, token)
    set_cookie(response, new_token)
    return result


@router.get("/me")
def profile(account: Authenticated) -> AccountRead:
    return account


@router.post("/logout", status_code=204)
def logout(response: Response, session: Database, token: SessionCookie = None) -> None:
    if token:
        with session.begin():
            session.execute(delete(LoginSession).where(LoginSession.token_hash == digest(token)))
    response.delete_cookie(COOKIE, httponly=True, secure=settings.session_cookie_secure, samesite="strict")
