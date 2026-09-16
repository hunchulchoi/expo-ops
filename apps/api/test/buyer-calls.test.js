// EXPOOPSMVP-24/25/26/27: 바이어 도착, 매칭 조회, 예외, 호출 생성
// EXPOOPSMVP-28/29/32: 호출 상태머신, 응답, 예외
import { describe, it, expect } from 'vitest';
import { makeTestApp, get, post, checkInMatchedInterpreter } from './helpers.js';

const buyerWithMatch = (badges, matches) =>
  badges.find((b) => b.id === matches[0].buyer_badge_id);
const buyerNoMatch = (badges, matches) =>
  badges.find((b) => b.role === 'buyer' && !matches.some((m) => m.buyer_badge_id === b.id));

describe('buyer arrive', () => {
  it('valid buyer scan → arrival + match + call created', async () => {
    const { app, badges, matches } = makeTestApp();
    await checkInMatchedInterpreter(app, badges, matches);
    const buyer = buyerWithMatch(badges, matches);
    const res = await post(app, '/api/scan/buyer-arrive', { publicId: buyer.public_id });
    expect(res.status).toBe(201);
    expect(res.json.arrivedAt).toBeTruthy();
    expect(res.json.match.interpreter.displayName).toBeTruthy();
    expect(res.json.match.seller.displayName).toBeTruthy();
    expect(res.json.call.status).toBe('calling');
  });

  it('duplicate arrival → DUPLICATE_ARRIVAL', async () => {
    const { app, badges, matches } = makeTestApp();
    await checkInMatchedInterpreter(app, badges, matches);
    const buyer = buyerWithMatch(badges, matches);
    await post(app, '/api/scan/buyer-arrive', { publicId: buyer.public_id });
    const res = await post(app, '/api/scan/buyer-arrive', { publicId: buyer.public_id });
    expect(res.status).toBe(400);
    expect(res.json.error.code).toBe('DUPLICATE_ARRIVAL');
  });

  it('buyer without match → MATCH_NOT_FOUND, no orphan arrival', async () => {
    const { app, db, badges, matches } = makeTestApp();
    const buyer = buyerNoMatch(badges, matches);
    expect(buyer).toBeTruthy();
    const res = await post(app, '/api/scan/buyer-arrive', { publicId: buyer.public_id });
    expect(res.status).toBe(400);
    expect(res.json.error.code).toBe('MATCH_NOT_FOUND');
    // 도착 기록이 남지 않아 매칭 수정 후 재스캔 가능해야 한다
    const cnt = db.prepare('SELECT COUNT(*) c FROM attendance_records WHERE badge_id=?').get(buyer.id).c;
    expect(cnt).toBe(0);
  });

  it('EXPOOPSMVP-42: checked-out interpreter → INTERPRETER_ABSENT', async () => {
    const { app, badges, matches } = makeTestApp();
    const interp = badges.find((b) => b.id === matches[0].interpreter_badge_id);
    const buyer = badges.find((b) => b.id === matches[0].buyer_badge_id);
    // 출근 후 퇴근 → 현장에 없음
    await post(app, '/api/scan/attendance', { publicId: interp.public_id, mode: 'check_in' });
    await post(app, '/api/scan/attendance', { publicId: interp.public_id, mode: 'check_out' });
    const res = await post(app, '/api/scan/buyer-arrive', { publicId: buyer.public_id });
    expect(res.status).toBe(400);
    expect(res.json.error.code).toBe('INTERPRETER_ABSENT');
    // 도착 기록·호출이 남지 않아야 한다
    expect(res.json.call).toBeUndefined();
  });

  it('EXPOOPSMVP-42: never-checked-in interpreter → INTERPRETER_ABSENT', async () => {
    const { app, badges, matches } = makeTestApp();
    const buyer = badges.find((b) => b.id === matches[0].buyer_badge_id);
    const res = await post(app, '/api/scan/buyer-arrive', { publicId: buyer.public_id });
    expect(res.status).toBe(400);
    expect(res.json.error.code).toBe('INTERPRETER_ABSENT');
  });

  it('EXPOOPSMVP-42: checked-in interpreter → call created normally', async () => {
    const { app, badges, matches } = makeTestApp();
    const interp = badges.find((b) => b.id === matches[0].interpreter_badge_id);
    const buyer = badges.find((b) => b.id === matches[0].buyer_badge_id);
    await post(app, '/api/scan/attendance', { publicId: interp.public_id, mode: 'check_in' });
    const res = await post(app, '/api/scan/buyer-arrive', { publicId: buyer.public_id });
    expect(res.status).toBe(201);
    expect(res.json.call.status).toBe('calling');
  });

  it('non-buyer badge → WRONG_ROLE', async () => {
    const { app, badges } = makeTestApp();
    const pid = badges.find((b) => b.role === 'interpreter').public_id;
    const res = await post(app, '/api/scan/buyer-arrive', { publicId: pid });
    expect(res.status).toBe(400);
    expect(res.json.error.code).toBe('WRONG_ROLE');
  });
});

describe('call state machine', () => {
  async function makeCall(app, badges, matches) {
    await checkInMatchedInterpreter(app, badges, matches);
    const buyer = buyerWithMatch(badges, matches);
    const res = await post(app, '/api/scan/buyer-arrive', { publicId: buyer.public_id });
    return res.json.call;
  }

  it('calling → answered → consulting → done', async () => {
    const { app, badges, matches } = makeTestApp();
    const call = await makeCall(app, badges, matches);
    const r1 = await post(app, `/api/calls/${call.id}/answer`);
    expect(r1.status).toBe(200);
    expect(r1.json.status).toBe('answered');
    expect(r1.json.answeredAt).toBeTruthy();
    const r2 = await post(app, `/api/calls/${call.id}/transition`, { to: 'consulting' });
    expect(r2.status).toBe(200);
    const r3 = await post(app, `/api/calls/${call.id}/transition`, { to: 'done' });
    expect(r3.status).toBe(200);
  });

  it('illegal transition rejected with INVALID_TRANSITION', async () => {
    const { app, badges, matches } = makeTestApp();
    const call = await makeCall(app, badges, matches);
    const res = await post(app, `/api/calls/${call.id}/transition`, { to: 'done' });
    expect(res.status).toBe(400);
    expect(res.json.error.code).toBe('INVALID_TRANSITION');
  });

  it('duplicate answer rejected', async () => {
    const { app, badges, matches } = makeTestApp();
    const call = await makeCall(app, badges, matches);
    await post(app, `/api/calls/${call.id}/answer`);
    const res = await post(app, `/api/calls/${call.id}/answer`);
    expect(res.status).toBe(400);
  });

  it('cancel from calling works; terminal call rejects further transitions', async () => {
    const { app, badges, matches } = makeTestApp();
    const call = await makeCall(app, badges, matches);
    const rc = await post(app, `/api/calls/${call.id}/transition`, { to: 'cancelled' });
    expect(rc.status).toBe(200);
    const res = await post(app, `/api/calls/${call.id}/transition`, { to: 'answered' });
    expect(res.status).toBe(400);
  });

  it('unknown call → CALL_NOT_FOUND', async () => {
    const { app } = makeTestApp();
    const res = await post(app, '/api/calls/nope/answer');
    expect(res.status).toBe(404);
    expect(res.json.error.code).toBe('CALL_NOT_FOUND');
  });

  it('GET /api/calls lists calls with names', async () => {
    const { app, badges, matches } = makeTestApp();
    await makeCall(app, badges, matches);
    const res = await get(app, '/api/calls');
    expect(res.status).toBe(200);
    expect(res.json[0].buyer.displayName).toBeTruthy();
    expect(res.json[0].interpreter.displayName).toBeTruthy();
  });
});
