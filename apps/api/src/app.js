import express from 'express';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { err, errorHandler, ApiError } from './errors.js';
import { generatePublicId, buildQrPayload, parseQrPayload } from './public-id.js';
import { createSseHub } from './sse.js';
import { seedSampleData } from './seed.js';

const __dirname = dirname(fileURLToPath(import.meta.url));

const DUP_SCAN_WINDOW_SEC = 30;
const ROLE_LABEL = { interpreter: '통역사', buyer: '바이어', seller: '셀러', staff: '운영' };

const CALL_TRANSITIONS = {
  waiting: ['calling', 'cancelled'],
  calling: ['answered', 'cancelled'],
  answered: ['consulting', 'cancelled'],
  consulting: ['done', 'cancelled'],
  done: [],
  cancelled: [],
};

const badgeJson = (r) => ({
  id: r.id,
  publicId: r.public_id,
  eventId: r.event_id,
  role: r.role,
  displayName: r.display_name,
  orgName: r.org_name,
  nameEn: r.name_en ?? null,
  avatarUrl: r.avatar_url ?? null,
  active: !!r.active,
});

const attendanceJson = (r) => ({
  id: r.id,
  eventId: r.event_id,
  badgeId: r.badge_id,
  type: r.type,
  scannedAt: r.scanned_at,
  isLate: !!r.is_late,
  correctedBy: r.corrected_by,
  correctedAt: r.corrected_at,
  note: r.note,
});

const callJson = (r, names = {}) => ({
  id: r.id,
  eventId: r.event_id,
  matchId: r.match_id,
  status: r.status,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
  answeredAt: r.answered_at,
  draft: r.consult_draft ? JSON.parse(r.consult_draft) : null,
  ...names,
});

export function createApp(db) {
  const app = express();
  app.use(express.json());
  app.use('/avatars', express.static(join(__dirname, '../public/avatars')));
  const sse = createSseHub();

  const now = () => new Date().toISOString();
  const currentEvent = () => db.prepare("SELECT * FROM events WHERE status='active' ORDER BY starts_at DESC LIMIT 1").get();
  const badgeByPublicId = (pid) => db.prepare('SELECT * FROM badges WHERE public_id=?').get(pid);

  function extractPublicId(body) {
    const raw = body?.qr ?? body?.publicId;
    const parsed = parseQrPayload(raw);
    if (!parsed) throw new ApiError(400, 'INVALID_QR', 'QR 내용을 해석할 수 없습니다.');
    return parsed;
  }

  function resolveBadge(parsed, { role } = {}) {
    const badge = badgeByPublicId(parsed.publicId);
    if (!badge) throw err.badgeNotFound();
    if (!badge.active) throw err.badgeInactive();
    const event = currentEvent();
    if (!event) throw err.notFound();
    if (badge.event_id !== event.id || (parsed.eventId && parsed.eventId !== event.id)) {
      throw err.wrongEvent();
    }
    if (role && badge.role !== role) throw err.wrongRole(ROLE_LABEL[role]);
    return { badge, event };
  }

  function lastAttendance(badgeId) {
    // 스캔 순서(삽입 순서) 기준 — 클라이언트가 정정한 scanned_at 과거값에 흔들리지 않음
    return db
      .prepare('SELECT * FROM attendance_records WHERE badge_id=? ORDER BY rowid DESC LIMIT 1')
      .get(badgeId);
  }

  function recordAttendance({ event, badge, type, scannedAt, isLate = 0 }) {
    const id = randomUUID();
    db.prepare(
      'INSERT INTO attendance_records (id,event_id,badge_id,type,scanned_at,is_late) VALUES (?,?,?,?,?,?)'
    ).run(id, event.id, badge.id, type, scannedAt, isLate);
    const row = db.prepare('SELECT * FROM attendance_records WHERE id=?').get(id);
    sse.broadcast('attendance.updated', attendanceJson(row));
    return row;
  }

  const badgeName = (id) => {
    const b = db.prepare('SELECT * FROM badges WHERE id=?').get(id);
    return b ? badgeJson(b) : null;
  };

  const callWithNames = (r) => {
    const match = db.prepare('SELECT * FROM matches WHERE id=?').get(r.match_id);
    return callJson(r, {
      buyer: badgeName(r.buyer_badge_id),
      interpreter: badgeName(r.interpreter_badge_id),
      seller: match ? badgeName(match.seller_badge_id) : null,
      slotLabel: match?.slot_label ?? null,
    });
  };

  function transitionCall(call, to) {
    if (!(CALL_TRANSITIONS[call.status] ?? []).includes(to)) throw err.invalidTransition();
    db.prepare('UPDATE calls SET status=?, updated_at=? WHERE id=?').run(to, now(), call.id);
    const row = db.prepare('SELECT * FROM calls WHERE id=?').get(call.id);
    sse.broadcast('call.updated', callWithNames(row));
    return row;
  }

  // --- event / seed ---
  app.get('/api/event/current', (req, res, next) => {
    const e = currentEvent();
    if (!e) return next(err.notFound());
    res.json({ id: e.id, name: e.name, startsAt: e.starts_at, endsAt: e.ends_at, checkInDeadlineAt: e.check_in_deadline_at, status: e.status });
  });

  app.post('/api/seed', (req, res) => {
    const { event, badges, matches } = seedSampleData(db, { live: true });
    res.json({ event, badges: badges.map(badgeJson), matches });
  });

  // --- badges ---
  app.get('/api/badges', (req, res) => {
    const withQr = req.query.withQr === '1';
    const rows = req.query.role
      ? db.prepare('SELECT * FROM badges WHERE role=? ORDER BY role, display_name').all(req.query.role)
      : db.prepare('SELECT * FROM badges ORDER BY role, display_name').all();
    res.json(rows.map((r) => ({ ...badgeJson(r), ...(withQr ? { qrPayload: buildQrPayload({ publicId: r.public_id, eventId: r.event_id }) } : {}) })));
  });

  app.post('/api/badges', (req, res, next) => {
    const { role, displayName, orgName, nameEn, avatarUrl } = req.body ?? {};
    if (!ROLE_LABEL[role]) return next(err.wrongRole('유효한 역할'));
    if (!displayName) return next(new ApiError(400, 'INVALID_INPUT', '이름이 필요합니다.'));
    const event = currentEvent();
    if (!event) return next(err.notFound());
    const id = randomUUID();
    const publicId = generatePublicId();
    db.prepare('INSERT INTO badges (id,public_id,event_id,role,display_name,org_name,name_en,avatar_url,active) VALUES (?,?,?,?,?,?,?,?,1)')
      .run(id, publicId, event.id, role, displayName, orgName ?? null, nameEn ?? null, avatarUrl ?? null);
    const row = db.prepare('SELECT * FROM badges WHERE id=?').get(id);
    res.status(201).json({ ...badgeJson(row), qrPayload: buildQrPayload({ publicId, eventId: event.id }) });
  });

  app.get('/api/badges/:publicId', (req, res, next) => {
    const badge = badgeByPublicId(req.params.publicId);
    if (!badge) return next(err.badgeNotFound());
    if (!badge.active) return next(err.badgeInactive());
    const event = currentEvent();
    res.json({ ...badgeJson(badge), eventValid: badge.event_id === event?.id });
  });

  // --- matches ---
  app.get('/api/matches', (req, res, next) => {
    const { buyerBadgeId, sellerBadgeId } = req.query;
    let row;
    if (buyerBadgeId) row = db.prepare('SELECT * FROM matches WHERE buyer_badge_id=?').get(buyerBadgeId);
    else if (sellerBadgeId) row = db.prepare('SELECT * FROM matches WHERE seller_badge_id=? ORDER BY id DESC').get(sellerBadgeId);
    if (!row) return next(err.matchNotFound());
    res.json({ id: row.id, slotLabel: row.slot_label, buyer: badgeName(row.buyer_badge_id), interpreter: badgeName(row.interpreter_badge_id), seller: badgeName(row.seller_badge_id) });
  });

  app.post('/api/matches', (req, res, next) => {
    const { buyerBadgeId, interpreterBadgeId, sellerBadgeId, slotLabel } = req.body ?? {};
    const event = currentEvent();
    if (!event) return next(err.notFound());
    for (const [badgeId, role] of [[buyerBadgeId, 'buyer'], [interpreterBadgeId, 'interpreter'], [sellerBadgeId, 'seller']]) {
      if (!badgeId) continue;
      const b = db.prepare('SELECT * FROM badges WHERE id=?').get(badgeId);
      if (!b) return next(err.badgeNotFound());
      if (b.event_id !== event.id) return next(err.wrongEvent());
      if (b.role !== role) return next(err.wrongRole(ROLE_LABEL[role]));
    }
    if (db.prepare('SELECT 1 FROM matches WHERE buyer_badge_id=?').get(buyerBadgeId)) return next(err.matchDuplicate());
    const id = randomUUID();
    db.prepare('INSERT INTO matches (id,event_id,buyer_badge_id,interpreter_badge_id,seller_badge_id,slot_label) VALUES (?,?,?,?,?,?)')
      .run(id, currentEvent().id, buyerBadgeId, interpreterBadgeId, sellerBadgeId ?? null, slotLabel ?? null);
    res.status(201).json({ id });
  });

  // --- attendance ---
  app.post('/api/scan/attendance', (req, res, next) => {
    try {
      const mode = req.body?.mode;
      if (!['check_in', 'check_out'].includes(mode)) throw err.invalidMode();
      const { badge, event } = resolveBadge(extractPublicId(req.body), { role: 'interpreter' });
      const last = lastAttendance(badge.id);
      const scannedAt = req.body?.scannedAt ?? now();
      if (last) {
        const gapSec = (new Date(scannedAt) - new Date(last.scanned_at)) / 1000;
        if (last.type === mode && gapSec >= 0 && gapSec < DUP_SCAN_WINDOW_SEC) throw err.duplicateScan();
        if (last.type === mode) throw err.invalidSequence();
      } else if (mode === 'check_out') {
        throw err.invalidSequence();
      }
      const isLate = mode === 'check_in' && Date.parse(scannedAt) > Date.parse(event.check_in_deadline_at) ? 1 : 0;
      const row = recordAttendance({ event, badge, type: mode, scannedAt, isLate });
      res.status(201).json({ ...attendanceJson(row), badge: badgeJson(badge) });
    } catch (e) { next(e); }
  });

  app.patch('/api/attendance/:id', (req, res, next) => {
    const row = db.prepare('SELECT * FROM attendance_records WHERE id=?').get(req.params.id);
    if (!row) return next(err.notFound());
    const { scannedAt, type, isLate, note } = req.body ?? {};
    db.prepare(
      'UPDATE attendance_records SET scanned_at=COALESCE(?,scanned_at), type=COALESCE(?,type), is_late=COALESCE(?,is_late), note=COALESCE(?,note), corrected_by=?, corrected_at=? WHERE id=?'
    ).run(scannedAt ?? null, type ?? null, isLate === undefined ? null : (isLate ? 1 : 0), note ?? null, 'operator', now(), row.id);
    const updated = db.prepare('SELECT * FROM attendance_records WHERE id=?').get(row.id);
    sse.broadcast('attendance.updated', attendanceJson(updated));
    res.json(attendanceJson(updated));
  });

  app.get('/api/attendance/summary', (req, res, next) => {
    const event = currentEvent();
    if (!event) return next(err.notFound());
    const interpreters = db.prepare("SELECT * FROM badges WHERE event_id=? AND role='interpreter' AND active=1").all(event.id);
    let checkedIn = 0, checkedOut = 0, late = 0;
    for (const b of interpreters) {
      const last = lastAttendance(b.id);
      if (last?.type === 'check_in') { checkedIn++; if (last.is_late) late++; }
      else if (last?.type === 'check_out') checkedOut++;
    }
    const records = db.prepare(
      "SELECT a.* FROM attendance_records a JOIN badges b ON b.id=a.badge_id WHERE a.event_id=? AND b.role='interpreter' ORDER BY a.scanned_at DESC"
    ).all(event.id);
    const buyerArrivals = db.prepare(
      "SELECT COUNT(*) c FROM attendance_records a JOIN badges b ON b.id=a.badge_id WHERE a.event_id=? AND b.role='buyer'"
    ).get(event.id).c;
    res.json({
      total: interpreters.length,
      checkedIn,
      checkedOut,
      late,
      absent: interpreters.length - checkedIn - checkedOut,
      buyerArrivals,
      records: records.map((r) => ({ ...attendanceJson(r), badge: badgeName(r.badge_id) })),
    });
  });

  // EXPOOPSMVP-46/47/49: 사람 단위 보드 — 통역사 출결 + 바이어 도착 큐
  app.get('/api/board', (req, res, next) => {
    const event = currentEvent();
    if (!event) return next(err.notFound());
    const attByBadge = new Map();
    for (const r of db.prepare('SELECT * FROM attendance_records WHERE event_id=? ORDER BY rowid').all(event.id)) {
      const arr = attByBadge.get(r.badge_id) ?? [];
      arr.push(r);
      attByBadge.set(r.badge_id, arr);
    }
    const matchByBuyer = new Map(
      db.prepare('SELECT * FROM matches WHERE event_id=?').all(event.id).map((m) => [m.buyer_badge_id, m])
    );
    const callByBuyer = new Map();
    for (const c of db.prepare('SELECT * FROM calls WHERE event_id=? ORDER BY created_at').all(event.id)) {
      callByBuyer.set(c.buyer_badge_id, c);
    }
    const people = db
      .prepare("SELECT * FROM badges WHERE event_id=? AND role IN ('interpreter','buyer') AND active=1 ORDER BY display_name")
      .all(event.id);
    const interpreters = people
      .filter((b) => b.role === 'interpreter')
      .map((b) => {
        const recs = attByBadge.get(b.id) ?? [];
        const last = recs.at(-1);
        const checkIn = recs.findLast((r) => r.type === 'check_in');
        return {
          badge: badgeJson(b),
          status: last?.type === 'check_in' ? 'in' : last?.type === 'check_out' ? 'out' : 'absent',
          arrivedAt: checkIn?.scanned_at ?? null,
          leftAt: last?.type === 'check_out' ? last.scanned_at : null,
          isLate: !!checkIn?.is_late,
          corrected: !!checkIn?.corrected_at,
          recordId: checkIn?.id ?? last?.id ?? null,
        };
      });
    const buyers = people
      .filter((b) => b.role === 'buyer')
      .map((b) => {
        const last = (attByBadge.get(b.id) ?? []).at(-1);
        const match = matchByBuyer.get(b.id);
        const call = callByBuyer.get(b.id);
        return {
          badge: badgeJson(b),
          arrived: !!last,
          arrivedAt: last?.scanned_at ?? null,
          match: match ? { id: match.id, slotLabel: match.slot_label, interpreter: badgeName(match.interpreter_badge_id), seller: badgeName(match.seller_badge_id) } : null,
          call: call
            ? { id: call.id, status: call.status, createdAt: call.created_at, updatedAt: call.updated_at, answeredAt: call.answered_at }
            : null,
        };
      });
    res.json({ interpreters, buyers });
  });

  // --- buyer arrive ---
  // 바이어 도착 + 호출 생성 (트랜잭션) — 스캔 라우트와 데모 플레이어가 공용 사용
  function arriveBuyer({ event, badge, match }) {
    const callId = randomUUID();
    const arrivalId = randomUUID();
    const ts = now();
    db.exec('BEGIN');
    try {
      db.prepare('INSERT INTO attendance_records (id,event_id,badge_id,type,scanned_at,is_late) VALUES (?,?,?,?,?,0)')
        .run(arrivalId, event.id, badge.id, 'check_in', ts);
      db.prepare('INSERT INTO calls (id,event_id,match_id,buyer_badge_id,interpreter_badge_id,status,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?)')
        .run(callId, event.id, match.id, badge.id, match.interpreter_badge_id, 'calling', ts, ts);
      db.exec('COMMIT');
    } catch (e2) {
      db.exec('ROLLBACK');
      throw e2;
    }
    const arrival = db.prepare('SELECT * FROM attendance_records WHERE id=?').get(arrivalId);
    const payload = callWithNames(db.prepare('SELECT * FROM calls WHERE id=?').get(callId));
    sse.broadcast('attendance.updated', attendanceJson(arrival));
    sse.broadcast('call.updated', payload);
    return { arrival, payload };
  }

  function answerCall(call) {
    db.prepare('UPDATE calls SET status=?, answered_at=?, updated_at=? WHERE id=?').run('answered', now(), now(), call.id);
    const row = db.prepare('SELECT * FROM calls WHERE id=?').get(call.id);
    sse.broadcast('call.updated', callWithNames(row));
    return row;
  }

  app.post('/api/scan/buyer-arrive', (req, res, next) => {
    try {
      const { badge, event } = resolveBadge(extractPublicId(req.body), { role: 'buyer' });
      if (lastAttendance(badge.id)) throw err.duplicateArrival();
      const match = db.prepare('SELECT * FROM matches WHERE buyer_badge_id=? AND event_id=?').get(badge.id, event.id);
      if (!match) throw err.matchNotFound();
      // EXPOOPSMVP-42: 출근 중(현장) 통역사에게만 호출 배정
      if (lastAttendance(match.interpreter_badge_id)?.type !== 'check_in') throw err.interpreterAbsent();
      const { arrival, payload } = arriveBuyer({ event, badge, match });
      res.status(201).json({
        arrivedAt: arrival.scanned_at,
        buyer: badgeJson(badge),
        match: { id: match.id, slotLabel: match.slot_label, interpreter: badgeName(match.interpreter_badge_id), seller: badgeName(match.seller_badge_id) },
        call: payload,
      });
    } catch (e) { next(e); }
  });

  // --- calls ---
  app.get('/api/calls', (req, res, next) => {
    const event = currentEvent();
    if (!event) return next(err.notFound());
    const rows = db.prepare('SELECT * FROM calls WHERE event_id=? ORDER BY created_at').all(event.id);
    res.json(rows.map(callWithNames));
  });

  app.get('/api/calls/:id', (req, res, next) => {
    const row = db.prepare('SELECT * FROM calls WHERE id=?').get(req.params.id);
    if (!row) return next(err.callNotFound());
    res.json(callWithNames(row));
  });

  app.post('/api/calls/:id/answer', (req, res, next) => {
    try {
      const call = db.prepare('SELECT * FROM calls WHERE id=?').get(req.params.id);
      if (!call) throw err.callNotFound();
      if (call.status === 'answered' || call.status === 'consulting' || call.status === 'done') throw err.alreadyAnswered();
      if (call.status === 'cancelled') throw err.invalidTransition();
      res.json(callWithNames(answerCall(call)));
    } catch (e) { next(e); }
  });

  app.post('/api/calls/:id/transition', (req, res, next) => {
    try {
      const call = db.prepare('SELECT * FROM calls WHERE id=?').get(req.params.id);
      if (!call) throw err.callNotFound();
      res.json(callWithNames(transitionCall(call, req.body?.to)));
    } catch (e) { next(e); }
  });

  app.patch('/api/calls/:id/draft', (req, res, next) => {
    const call = db.prepare('SELECT * FROM calls WHERE id=?').get(req.params.id);
    if (!call) return next(err.callNotFound());
    if (call.status !== 'consulting') return next(err.consultNotStarted());
    const existing = call.consult_draft ? JSON.parse(call.consult_draft) : {};
    const merged = { ...existing, ...(req.body?.draft ?? {}) };
    db.prepare('UPDATE calls SET consult_draft=?, updated_at=? WHERE id=?').run(JSON.stringify(merged), now(), call.id);
    res.json(callWithNames(db.prepare('SELECT * FROM calls WHERE id=?').get(call.id)));
  });

  // --- seller scan ---
  app.post('/api/scan/seller', (req, res, next) => {
    try {
      const { badge, event } = resolveBadge(extractPublicId(req.body), { role: 'seller' });
      // 셀러가 여러 매칭을 가질 수 있으므로 consulting 콜이 있는 매칭을 고른다
      const rows = db.prepare(
        `SELECT c.id AS call_id, c.status, c.consult_draft, c.created_at AS call_created,
                m.id AS match_id, m.slot_label, m.buyer_badge_id, m.interpreter_badge_id
         FROM matches m LEFT JOIN calls c ON c.match_id = m.id AND c.status = 'consulting'
         WHERE m.seller_badge_id=? AND m.event_id=?
         ORDER BY c.created_at DESC`
      ).all(badge.id, event.id);
      if (!rows.length) throw err.matchNotFound();
      const hit = rows.find((r) => r.call_id);
      if (!hit) throw err.consultNotStarted();
      res.json({
        draft: {
          callId: hit.call_id,
          matchId: hit.match_id,
          slotLabel: hit.slot_label,
          seller: badgeJson(badge),
          buyer: badgeName(hit.buyer_badge_id),
          interpreter: badgeName(hit.interpreter_badge_id),
          callStatus: hit.status,
          saved: hit.consult_draft ? JSON.parse(hit.consult_draft) : null,
        },
      });
    } catch (e) { next(e); }
  });

  // --- SSE ---
  app.get('/api/sse', sse.subscribe);

  // --- EXPOOPSMVP-54: 자동 시연 플레이어 ---
  // 결정적 시나리오를 서버가 재생 — 실제 도메인 함수 경유해 attendance/call.updated SSE emit
  // 트리거는 ?demo=1 클라이언트의 POST /api/demo/start 또는 DEMO_AUTO=1 부팅
  // DEMO_ENABLED=1 필수 — 리시드가 DB를 통째로 갈아엎으므로 운영 환경 보호
  const DEMO_STEP_MS = Number(process.env.DEMO_STEP_MS) || 4000;
  const DEMO_ENABLED = process.env.DEMO_ENABLED === '1';
  const demoBadge = (displayName, role) =>
    db.prepare('SELECT * FROM badges WHERE display_name=? AND role=? AND event_id=?')
      .get(displayName, role, currentEvent()?.id ?? '');
  const latestCallOf = (badgeId) =>
    db.prepare('SELECT * FROM calls WHERE buyer_badge_id=? ORDER BY rowid DESC LIMIT 1').get(badgeId);
  const demoMatch = (badgeId) =>
    db.prepare('SELECT * FROM matches WHERE buyer_badge_id=? AND event_id=?').get(badgeId, currentEvent()?.id ?? '');

  const demoCheckIn = (name) => {
    const badge = demoBadge(name, 'interpreter');
    if (badge) recordAttendance({ event: currentEvent(), badge, type: 'check_in', scannedAt: now() });
  };
  const demoCheckOut = (name) => {
    const badge = demoBadge(name, 'interpreter');
    if (badge && lastAttendance(badge.id)?.type === 'check_in') {
      recordAttendance({ event: currentEvent(), badge, type: 'check_out', scannedAt: now() });
    }
  };
  const demoArrive = (name) => {
    const badge = demoBadge(name, 'buyer');
    const match = badge && demoMatch(badge.id);
    if (match && !lastAttendance(badge.id)) arriveBuyer({ event: currentEvent(), badge, match });
  };
  const demoCallStep = (name, fn) => {
    const badge = demoBadge(name, 'buyer');
    const call = badge && latestCallOf(badge.id);
    if (call) fn(call);
  };

  // 한 사이클: 미출근 통역사 출근 → 바이어 도착 → 호출 → 응답 → 상담 → 완료 → 퇴근 → 루프(리시드)
  const DEMO_STEPS = [
    () => demoCheckIn('최통역'),
    () => demoArrive('Buyer Beta'),
    () => demoCallStep('Buyer Beta', answerCall),
    () => demoCallStep('Buyer Beta', (c) => transitionCall(c, 'consulting')),
    () => demoCallStep('Buyer Beta', (c) => transitionCall(c, 'done')),
    () => demoCheckOut('박통역'),
    () => demoCheckIn('이통역'), // 퇴근 후 재입장
  ];

  let demoTimer = null;
  let demoStep = null; // null = 다음 start에서 리시드부터. stop 후 resume은 진행 지점 유지
  function demoReset() {
    // 트랜잭션 — 리시드 중간에 읽는 요청이 빈 DB를 보지 않도록
    db.exec('BEGIN');
    try {
      seedSampleData(db, { live: true });
      // 시나리오 배우(Beta·최통역)의 라이브 상태 제거 — 도착→호출→응답→상담→완료 전 구간을
      // 실제 전이로 재생하기 위해 (라이브 시드의 Beta 도착+cancelled 콜이 재사용되면 시나리오 스킵)
      const beta = demoBadge('Buyer Beta', 'buyer');
      if (beta) {
        db.prepare('DELETE FROM calls WHERE buyer_badge_id=?').run(beta.id);
        db.prepare('DELETE FROM attendance_records WHERE badge_id=?').run(beta.id);
      }
      const choi = demoBadge('최통역', 'interpreter');
      if (choi) db.prepare('DELETE FROM attendance_records WHERE badge_id=?').run(choi.id);
      db.exec('COMMIT');
    } catch (e) {
      db.exec('ROLLBACK');
      throw e;
    }
    sse.broadcast('attendance.updated', { reset: true });
    sse.broadcast('call.updated', { reset: true });
  }
  function demoStart() {
    if (demoTimer) return;
    try {
      if (demoStep === null) {
        demoReset();
        demoStep = 0;
      }
    } catch (e) {
      console.error('demo reset', e.message);
      return;
    }
    const tick = () => {
      try {
        if (demoStep >= DEMO_STEPS.length) {
          demoReset();
          demoStep = 0;
        } else {
          DEMO_STEPS[demoStep]();
          demoStep += 1;
        }
      } catch (e) {
        console.error('demo step', demoStep, e.message);
      } finally {
        // 스텝/리시드 실패해도 루프는 유지 (unhandled throw로 프로세스 죽는 것 방지)
        demoTimer = setTimeout(tick, DEMO_STEP_MS);
        if (demoTimer.unref) demoTimer.unref();
      }
    };
    demoTimer = setTimeout(tick, DEMO_STEP_MS);
    if (demoTimer.unref) demoTimer.unref();
  }
  function demoStop() {
    clearTimeout(demoTimer);
    demoTimer = null;
  }

  app.get('/api/demo', (req, res) => res.json({ running: !!demoTimer, enabled: DEMO_ENABLED, stepMs: DEMO_STEP_MS }));
  app.post('/api/demo/start', (req, res, next) => {
    try {
      if (!DEMO_ENABLED) throw err.demoDisabled();
      demoStart();
      res.json({ running: true });
    } catch (e) { next(e); }
  });
  app.post('/api/demo/stop', (req, res) => { demoStop(); res.json({ running: false }); });
  if (DEMO_ENABLED && process.env.DEMO_AUTO === '1') demoStart();

  app.use(errorHandler);
  return app;
}
