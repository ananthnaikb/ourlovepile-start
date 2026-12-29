CREATE TABLE IF NOT EXISTS posts (
  id TEXT PRIMARY KEY, sticker TEXT NOT NULL, text TEXT NOT NULL,
  state TEXT NOT NULL DEFAULT 'wait',        -- wait | up | hidden (reported)
  risk INTEGER NOT NULL DEFAULT 0,           -- 1: the writer may be at risk
  cleared INTEGER NOT NULL DEFAULT 0,        -- 1: you put it back after a report
  told INTEGER NOT NULL DEFAULT 0,           -- 1: you were emailed about it
  likes INTEGER NOT NULL DEFAULT 0, reports INTEGER NOT NULL DEFAULT 0,
  shuffle REAL NOT NULL, token TEXT NOT NULL UNIQUE, made INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS pile ON posts (state, shuffle);
CREATE TABLE IF NOT EXISTS hits (k TEXT PRIMARY KEY, n INTEGER NOT NULL, until INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS keys (h TEXT PRIMARY KEY, kind TEXT NOT NULL, until INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS settings (k TEXT PRIMARY KEY, v TEXT NOT NULL);
