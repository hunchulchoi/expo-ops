import { randomUUID } from 'node:crypto';
import { generatePublicId } from './public-id.js';

const SAMPLE = {
  interpreters: [
    { displayName: '김통역', nameEn: 'Grace Kim', orgName: '통역팀 · 한국어/영어', avatarUrl: '/avatars/interp-0.jpg' },
    { displayName: '박통역', nameEn: 'Ravi Park', orgName: '통역팀 · 힌디어/영어', avatarUrl: '/avatars/interp-1.jpg' },
    { displayName: '이통역', nameEn: 'Claire Lee', orgName: '통역팀 · 프랑스어/영어', avatarUrl: '/avatars/interp-2.jpg' },
    { displayName: '최통역', nameEn: 'Lena Choi', orgName: '통역팀 · 독일어/영어', avatarUrl: '/avatars/interp-3.jpg' },
    { displayName: '정통역', nameEn: 'Marco Jung', orgName: '통역팀 · 스페인어/영어', avatarUrl: '/avatars/interp-4.jpg' },
  ],
  buyers: [
    { displayName: 'Buyer Alpha', orgName: 'Alpha Trading (중동)', avatarUrl: '/avatars/buyer-0.jpg' },
    { displayName: 'Buyer Beta', orgName: 'Beta Corp (동아시아)', avatarUrl: '/avatars/buyer-1.jpg' },
    { displayName: 'Buyer Gamma', orgName: 'Gamma Ltd (아프리카)', avatarUrl: '/avatars/buyer-2.jpg' },
    { displayName: 'Buyer Delta', orgName: 'Delta Industries (남아시아)', avatarUrl: '/avatars/buyer-3.jpg' },
    { displayName: 'Buyer Epsilon', orgName: 'Epsilon GmbH (유럽)', avatarUrl: '/avatars/buyer-4.jpg' },
    { displayName: 'Buyer Zeta', orgName: 'Zeta Sourcing (중남미)', avatarUrl: '/avatars/buyer-5.jpg' },
    { displayName: 'Buyer Eta', orgName: 'Eta Retail (동남아)', avatarUrl: '/avatars/buyer-6.jpg' },
  ],
  sellers: [
    { displayName: '셀러A', nameEn: 'Seller A', orgName: '주식회사 에이', avatarUrl: '/avatars/seller-0.jpg' },
    { displayName: '셀러B', nameEn: 'Seller B', orgName: '주식회사 비' },
    { displayName: '셀러C', nameEn: 'Seller C', orgName: '주식회사 씨' },
    { displayName: '셀러D', nameEn: 'Seller D', orgName: '주식회사 디' },
    { displayName: '셀러E', nameEn: 'Seller E', orgName: '주식회사 이' }, // 매칭 없는 셀러 (예외 시연용)
  ],
  staff: [{ displayName: '운영자', orgName: '운영본부' }],
  // [buyer idx, interpreter idx, seller idx]; buyer[2] Gamma = 매칭 없음 시연용
  matchPairs: [
    [0, 0, 0], // Alpha → 김통역 · 셀러A
    [1, 3, 1], // Beta → 최통역(미출근) · 셀러B
    [3, 1, 2], // Delta → 박통역(지각) · 셀러C
    [4, 4, 3], // Epsilon → 정통역 · 셀러D
    [5, 4, 0], // Zeta → 정통역 · 셀러A
    [6, 0, 0], // Eta → 김통역 · 셀러A (상담 완료 시연용)
  ],
};

// EXPOOPSMVP-50: 시연용 라이브 상태 — 리셋 후에도 동일하게 재현
// 행사일 2026-10-29, 출근 마감 10:00 기준
const LIVE = {
  // [interpreter idx, type, HH:mm] — 김 정상, 박 지각, 이 출근→퇴근, 최 미출근, 정 정상
  attendance: [
    [0, 'check_in', '09:12'],
    [1, 'check_in', '10:32'], // 지각
    [2, 'check_in', '09:05'],
    [2, 'check_out', '17:40'],
    [4, 'check_in', '09:48'],
  ],
  // [buyer idx, HH:mm] — Gamma만 미도착
  buyerArrivals: [
    [0, '09:40'],
    [1, '09:55'],
    [3, '10:10'],
    [4, '10:20'],
    [5, '10:25'],
    [6, '10:30'],
  ],
  // [buyer idx, status, created HH:mm, answered HH:mm|null, updated HH:mm] — 상태 전구간 커버
  calls: [
    [0, 'consulting', '09:40', '09:45', '09:50'],
    [1, 'cancelled', '09:55', null, '10:05'], // 통역사 미출근 → 호출 취소된 케이스
    [3, 'answered', '10:10', '10:15', '10:15'],
    [4, 'calling', '10:20', null, '10:20'],
    [5, 'waiting', '10:25', null, '10:25'],
    [6, 'done', '10:30', '10:35', '10:55'], // 상담 완료
  ],
};

export function seedSampleData(db, { live = false } = {}) {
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
    'INSERT INTO badges (id,public_id,event_id,role,display_name,org_name,name_en,avatar_url,active) VALUES (?,?,?,?,?,?,?,?,1)'
  );
  for (const [role, list] of Object.entries({
    interpreter: SAMPLE.interpreters,
    buyer: SAMPLE.buyers,
    seller: SAMPLE.sellers,
    staff: SAMPLE.staff,
  })) {
    for (const p of list) {
      const id = randomUUID();
      insBadge.run(id, generatePublicId(), eventId, role, p.displayName, p.orgName, p.nameEn ?? null, p.avatarUrl ?? null);
      badges.push({ id, event_id: eventId, role, display_name: p.displayName, name_en: p.nameEn ?? null, avatar_url: p.avatarUrl ?? null });
    }
  }
  for (const b of badges) {
    b.public_id = db.prepare('SELECT public_id FROM badges WHERE id=?').get(b.id).public_id;
  }

  const matches = [];
  const insMatch = db.prepare(
    'INSERT INTO matches (id,event_id,buyer_badge_id,interpreter_badge_id,seller_badge_id,slot_label) VALUES (?,?,?,?,?,?)'
  );
  const buyerBadges = badges.filter((b) => b.role === 'buyer');
  const interpBadges = badges.filter((b) => b.role === 'interpreter');
  const sellerBadges = badges.filter((b) => b.role === 'seller');
  for (const [bi, ii, si] of SAMPLE.matchPairs) {
    const id = randomUUID();
    insMatch.run(id, eventId, buyerBadges[bi].id, interpBadges[ii].id, sellerBadges[si].id, `SLOT ${bi + 1}`);
    matches.push(db.prepare('SELECT * FROM matches WHERE id=?').get(id));
  }

  const ctx = {
    event: db.prepare('SELECT * FROM events WHERE id=?').get(eventId),
    badges: db.prepare('SELECT * FROM badges WHERE event_id=?').all(eventId),
    matches,
  };
  if (live) seedLiveState(db, ctx);
  return ctx;
}

function seedLiveState(db, { event, badges, matches }) {
  const at = (hm) => `2026-10-29T${hm}:00+09:00`;
  const insAtt = db.prepare(
    'INSERT INTO attendance_records (id,event_id,badge_id,type,scanned_at,is_late) VALUES (?,?,?,?,?,?)'
  );
  for (const [ii, type, hm] of LIVE.attendance) {
    const b = interpAt(badges, ii);
    const late = type === 'check_in' && hm > '10:00' ? 1 : 0;
    insAtt.run(randomUUID(), event.id, b.id, type, at(hm), late);
  }
  const buyerAt = (i) => badges.filter((b) => b.role === 'buyer')[i];
  for (const [bi, hm] of LIVE.buyerArrivals) {
    insAtt.run(randomUUID(), event.id, buyerAt(bi).id, 'check_in', at(hm), 0);
  }
  const insCall = db.prepare(
    'INSERT INTO calls (id,event_id,match_id,buyer_badge_id,interpreter_badge_id,status,created_at,updated_at,answered_at) VALUES (?,?,?,?,?,?,?,?,?)'
  );
  for (const [bi, status, cHm, aHm, uHm] of LIVE.calls) {
    const match = matches.find((m) => m.buyer_badge_id === buyerAt(bi).id);
    insCall.run(randomUUID(), event.id, match.id, match.buyer_badge_id, match.interpreter_badge_id, status, at(cHm), at(uHm), aHm ? at(aHm) : null);
  }
}

const interpAt = (badges, i) => badges.filter((b) => b.role === 'interpreter')[i];
