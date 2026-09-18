import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';

const SCHEMA = `
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS events (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  starts_at TEXT NOT NULL,
  ends_at TEXT NOT NULL,
  check_in_deadline_at TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'active'
);

CREATE TABLE IF NOT EXISTS badges (
  id TEXT PRIMARY KEY,
  public_id TEXT NOT NULL UNIQUE,
  event_id TEXT NOT NULL REFERENCES events(id),
  role TEXT NOT NULL CHECK(role IN ('interpreter','buyer','seller','staff')),
  display_name TEXT NOT NULL,
  org_name TEXT,
  name_en TEXT,
  avatar_url TEXT,
  active INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS attendance_records (
  id TEXT PRIMARY KEY,
  event_id TEXT NOT NULL REFERENCES events(id),
  badge_id TEXT NOT NULL REFERENCES badges(id),
  type TEXT NOT NULL CHECK(type IN ('check_in','check_out')),
  scanned_at TEXT NOT NULL,
  is_late INTEGER NOT NULL DEFAULT 0,
  corrected_by TEXT,
  corrected_at TEXT,
  note TEXT
);

CREATE TABLE IF NOT EXISTS matches (
  id TEXT PRIMARY KEY,
  event_id TEXT NOT NULL REFERENCES events(id),
  buyer_badge_id TEXT NOT NULL REFERENCES badges(id),
  interpreter_badge_id TEXT NOT NULL REFERENCES badges(id),
  seller_badge_id TEXT REFERENCES badges(id),
  slot_label TEXT,
  UNIQUE(event_id, buyer_badge_id)
);

CREATE TABLE IF NOT EXISTS calls (
  id TEXT PRIMARY KEY,
  event_id TEXT NOT NULL REFERENCES events(id),
  match_id TEXT NOT NULL REFERENCES matches(id),
  buyer_badge_id TEXT NOT NULL REFERENCES badges(id),
  interpreter_badge_id TEXT NOT NULL REFERENCES badges(id),
  status TEXT NOT NULL CHECK(status IN ('waiting','calling','answered','consulting','cancelled','done')),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  answered_at TEXT,
  consult_draft TEXT
);
`;

export function openDb(path = ':memory:') {
  if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true });
  const db = new DatabaseSync(path);
  db.exec(SCHEMA);
  try { db.exec('ALTER TABLE badges ADD COLUMN avatar_url TEXT;'); } catch {}
  try { db.exec('ALTER TABLE badges ADD COLUMN name_en TEXT;'); } catch {}
  return db;
}
