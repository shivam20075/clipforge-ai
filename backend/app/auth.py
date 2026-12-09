import hashlib
import hmac
import re
import secrets
import time

from . import config, db

COOKIE = "clipforge_session"
EMAIL = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
_failures: dict[str, list[float]] = {}


def hash_password(password: str, salt: bytes | None = None) -> str:
    salt = salt or secrets.token_bytes(16)
    digest = hashlib.scrypt(password.encode(), salt=salt, n=2**14, r=8, p=1)
    return f"{salt.hex()}${digest.hex()}"


def verify_password(password: str, stored: str) -> bool:
    salt = bytes.fromhex(stored.split("$")[0])
    return hmac.compare_digest(hash_password(password, salt), stored)


def _digest(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


def create_session(user_id: int) -> str:
    token = secrets.token_urlsafe(32)
    db.run("DELETE FROM sessions WHERE expires < ?", time.time())
    db.run("INSERT INTO sessions VALUES (?, ?, ?)", _digest(token), user_id, time.time() + config.SESSION_DAYS * 86400)
    return token


def user_for(token: str | None):
    if not token:
        return None
    return db.one("SELECT u.* FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ? AND s.expires > ?",
                  _digest(token), time.time())


def end_session(token: str | None):
    if token:
        db.run("DELETE FROM sessions WHERE token_hash = ?", _digest(token))


def throttled(email: str) -> bool:
    recent = [t for t in _failures.get(email, []) if time.time() - t < 300]
    _failures[email] = recent
    return len(recent) >= 8


def record_failure(email: str):
    _failures.setdefault(email, []).append(time.time())
