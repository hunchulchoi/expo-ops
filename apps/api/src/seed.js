import { randomUUID } from 'node:crypto';
import { generatePublicId } from './public-id.js';

const SAMPLE = {
  interpreters: [
    { displayName: '김통역', orgName: '통역팀' },
    { displayName: '이통역', orgName: '통역팀' },
    { displayName: '박통역', orgName: '통역팀' },
  ],
  buyers: [
    { displayName: 'Buyer Alpha', orgName: 'Alpha Trading' },
    { displayName: 'Buyer Beta', orgName: 'Beta Corp' },
    { displayName: 'Buyer Gamma', orgName: 'Gamma Ltd' },
  ],
  sellers: [
    { displayName: '셀러A', orgName: '주식회사 에이' },
    { displayName: '셀러B', orgName: '주식회사 비' },
    { displayName: '셀러C', orgName: '주식회사 씨' },
  ],
  staff: [{ displayName: '운영자', orgName: '운영본부' }],
  // buyer index -> [interpreter index, seller index]; buyer[2] has no match (매칭 없음 시연용)
  matchPairs: [
    [0, 0, 0],
    [1, 1, 1],
  ],
};

export function seedSampleData(db) {
  db.exec('DELETE FROM calls; DELETE FROM attendance_records; DELETE FROM matches; DELETE FROM badges; DELETE FROM events;');

  const eventId = randomUUID();
  db.prepare(
    'INSERT INTO events (id,name,starts_at,ends_at,check_in_deadline_at,status) VALUES (?,?,?,?,?,?)'
  ).run(
    eventId,
    '2026 수출상담회 (샘플)',
    '2026-10-29T09:00:00+09:00',
    '2026-10-29T18:00:00+09:00',
    '2026-10-29T10:00:00+09:00',
    'active'
  );

  const badges = [];
  const insBadge = db.prepare(
    'INSERT INTO badges (id,public_id,event_id,role,display_name,org_name,active) VALUES (?,?,?,?,?,?,1)'
  );
  for (const [role, list] of Object.entries({
    interpreter: SAMPLE.interpreters,
    buyer: SAMPLE.buyers,
    seller: SAMPLE.sellers,
    staff: SAMPLE.staff,
  })) {
    for (const p of list) {
      const id = randomUUID();
      insBadge.run(id, generatePublicId(), eventId, role, p.displayName, p.orgName);
      badges.push({ id, event_id: eventId, role, display_name: p.displayName });
    }
  }
  for (const b of badges) {
    b.public_id = db.prepare('SELECT public_id FROM badges WHERE id=?').get(b.id).public_id;
  }

  const matches = [];
  const insMatch = db.prepare(
    'INSERT INTO matches (id,event_id,buyer_badge_id,interpreter_badge_id,seller_badge_id,slot_label) VALUES (?,?,?,?,?,?)'
  );
  for (const [bi, ii, si] of SAMPLE.matchPairs) {
    const id = randomUUID();
    insMatch.run(
      id,
      eventId,
      badges.filter((b) => b.role === 'buyer')[bi].id,
      badges.filter((b) => b.role === 'interpreter')[ii].id,
      badges.filter((b) => b.role === 'seller')[si].id,
      `SLOT ${bi + 1}`
    );
    matches.push(db.prepare('SELECT * FROM matches WHERE id=?').get(id));
  }

  return {
    event: db.prepare('SELECT * FROM events WHERE id=?').get(eventId),
    badges: db.prepare('SELECT * FROM badges WHERE event_id=?').all(eventId),
    matches,
  };
}
