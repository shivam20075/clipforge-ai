"""Small data layer over SQLite. Keep SQL access going through these helpers
so a PostgreSQL driver can replace this module later."""
import json
import sqlite3
import time
from contextlib import contextmanager

from . import config

SCHEMA = """
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY, email TEXT UNIQUE NOT NULL, name TEXT NOT NULL,
  password_hash TEXT NOT NULL, settings TEXT NOT NULL DEFAULT '{}', created REAL NOT NULL);
CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, expires REAL NOT NULL);
CREATE TABLE IF NOT EXISTS projects (
  id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL, source_type TEXT NOT NULL, source_url TEXT, source_file TEXT, subtitle_file TEXT,
  status TEXT NOT NULL, stage TEXT NOT NULL DEFAULT '', progress REAL NOT NULL DEFAULT 0, error TEXT,
  duration REAL, options TEXT NOT NULL DEFAULT '{}', words TEXT NOT NULL DEFAULT '[]', created REAL NOT NULL,
  reel_status TEXT NOT NULL DEFAULT 'none', reel_progress REAL NOT NULL DEFAULT 0, reel_error TEXT, reel_file TEXT, reel_version INTEGER NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS clips (
  id INTEGER PRIMARY KEY AUTOINCREMENT, project_id INTEGER NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  title TEXT NOT NULL, reason TEXT NOT NULL, score REAL NOT NULL, start REAL NOT NULL, end REAL NOT NULL,
  style TEXT NOT NULL, options TEXT NOT NULL, framing TEXT, status TEXT NOT NULL DEFAULT 'draft',
  progress REAL NOT NULL DEFAULT 0, error TEXT, file TEXT, version INTEGER NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS templates (
  id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL, style TEXT NOT NULL, created REAL NOT NULL);
"""
JSON_FIELDS = {"settings", "options", "words", "style", "framing"}


@contextmanager
def connect():
    config.DATA.mkdir(parents=True, exist_ok=True)
    con = sqlite3.connect(config.DATA / "clipforge.db", timeout=15)
    con.row_factory = sqlite3.Row
    con.execute("PRAGMA foreign_keys = ON")
    try:
        with con:
            yield con
    finally:
        con.close()


def init():
    with connect() as con:
        con.execute("PRAGMA journal_mode = WAL")
        con.executescript(SCHEMA)
        have = {r["name"] for r in con.execute("PRAGMA table_info(projects)")}
        for name, definition in (("reel_status", "TEXT NOT NULL DEFAULT 'none'"), ("reel_progress", "REAL NOT NULL DEFAULT 0"),
                                 ("reel_error", "TEXT"), ("reel_file", "TEXT"), ("reel_version", "INTEGER NOT NULL DEFAULT 0")):
            if name not in have:  # databases made by earlier versions
                con.execute(f"ALTER TABLE projects ADD COLUMN {name} {definition}")


def _decode(row):
    if row is None:
        return None
    item = dict(row)
    for key in JSON_FIELDS & item.keys():
        if item[key] is not None:
            item[key] = json.loads(item[key])
    return item


def _encode(values):
    return {k: json.dumps(v) if k in JSON_FIELDS and v is not None else v for k, v in values.items()}


def one(sql, *args):
    with connect() as con:
        return _decode(con.execute(sql, args).fetchone())


def many(sql, *args):
    with connect() as con:
        return [_decode(r) for r in con.execute(sql, args).fetchall()]


def run(sql, *args):
    with connect() as con:
        return con.execute(sql, args).rowcount


def insert(table, **values):
    values = _encode(values)
    columns = ", ".join(values)
    marks = ", ".join("?" * len(values))
    with connect() as con:
        return con.execute(f"INSERT INTO {table} ({columns}) VALUES ({marks})", list(values.values())).lastrowid


def update(table, row_id, **values):
    values = _encode(values)
    sets = ", ".join(f"{k} = ?" for k in values)
    with connect() as con:
        con.execute(f"UPDATE {table} SET {sets} WHERE id = ?", [*values.values(), row_id])


def now():
    return time.time()
