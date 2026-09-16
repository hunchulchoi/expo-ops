// EXPOOPSMVP-9: Event·Badge·Attendance·Match·Call 스키마와 관계 정의
import { describe, it, expect } from 'vitest';
import { openDb } from '../src/db.js';
import { seedSampleData } from '../src/seed.js';

describe('schema', () => {
  it('creates 5 core tables', () => {
    const db = openDb(':memory:');
    const tables = db
      .prepare("SELECT name FROM sqlite_master WHERE type='table' ORDER BY name")
      .all()
      .map((r) => r.name);
    for (const t of ['events', 'badges', 'attendance_records', 'matches', 'calls']) {
      expect(tables).toContain(t);
    }
  });

  it('enforces badge role check', () => {
    const db = openDb(':memory:');
    db.prepare(
      "INSERT INTO events (id,name,starts_at,ends_at,check_in_deadline_at,status) VALUES ('e1','E','2026-10-29T09:00:00+09:00','2026-10-29T18:00:00+09:00','2026-10-29T10:00:00+09:00','active')"
    ).run();
    expect(() =>
      db
        .prepare(
          "INSERT INTO badges (id,public_id,event_id,role,display_name,active) VALUES ('b1',?,'e1','vip','n',1)"
        )
        .run('x'.repeat(24))
    ).toThrow();
  });

  it('enforces call status check', () => {
    const db = openDb(':memory:');
    seedSampleData(db);
    const match = db.prepare('SELECT * FROM matches LIMIT 1').get();
    expect(() =>
      db
        .prepare(
          "INSERT INTO calls (id,event_id,match_id,buyer_badge_id,interpreter_badge_id,status,created_at,updated_at) VALUES ('c1',?,?,?,?,'bogus','2026-01-01T00:00:00Z','2026-01-01T00:00:00Z')"
        )
        .run(match.event_id, match.id, match.buyer_badge_id, match.interpreter_badge_id)
    ).toThrow();
  });
});
