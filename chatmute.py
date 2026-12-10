"""Preferences owned by the daily Sunroom pilot, independent of host plugins."""
import hashlib
import sqlite3
from contextlib import closing
from pathlib import Path
from uuid import UUID


class ChatMute:
    def __init__(self, path, chat):
        self.path = Path(path)
        self.key = hashlib.sha256(b"sunroom-local-chat-v1" + UUID(chat).bytes).digest()

    def _row(self, db):
        return db.execute("SELECT muted, revision FROM mute WHERE chat=?", (self.key,)).fetchone() or (0, 0)

    def read(self):
        try:
            self.path.stat()
        except FileNotFoundError:
            return (0, 0)
        with closing(sqlite3.connect(self.path.as_uri() + "?mode=ro", uri=True)) as db:
            return self._row(db)

    def save(self, muted, revision):
        self.path.parent.mkdir(parents=True, exist_ok=True)
        with closing(sqlite3.connect(self.path)) as db, db:
            db.execute("BEGIN IMMEDIATE")
            db.execute("CREATE TABLE IF NOT EXISTS mute (chat BLOB PRIMARY KEY, muted INTEGER NOT NULL, revision INTEGER NOT NULL)")
            current, version = self._row(db)
            if not muted and version != revision:
                raise ValueError("mute preference changed")
            # Repeat mute is a fresh veto against an earlier pending unmute.
            db.execute("INSERT OR REPLACE INTO mute VALUES (?, ?, ?)", (self.key, int(muted), version + 1))
