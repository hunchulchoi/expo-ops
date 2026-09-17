// EXPOOPSMVP-10: 역할별 샘플 시드 데이터
// EXPOOPSMVP-12: 중복 배정·없는 명찰 검증
import { describe, it, expect } from 'vitest';
import { makeTestApp, get, post } from './helpers.js';

describe('seed', () => {
  it('creates 1 event + role badges + match', async () => {
    const { app, badges } = makeTestApp();
    const ev = await get(app, '/api/event/current');
    expect(ev.status).toBe(200);
    expect(ev.json.name).toBeTruthy();
    const byRole = {};
    for (const b of badges) (byRole[b.role] ??= []).push(b);
    expect(byRole.interpreter.length).toBeGreaterThanOrEqual(2);
    expect(byRole.buyer.length).toBeGreaterThanOrEqual(2);
    expect(byRole.seller.length).toBeGreaterThanOrEqual(1);
  });

  it('buyer resolves to interpreter+seller match', async () => {
    const { app, matches } = makeTestApp();
    const res = await get(app, `/api/matches?buyerBadgeId=${matches[0].buyer_badge_id}`);
    expect(res.status).toBe(200);
    expect(res.json.interpreter).toBeTruthy();
    expect(res.json.seller).toBeTruthy();
  });

  it('reseed via POST /api/seed resets and returns sample', async () => {
    const { app } = makeTestApp();
    const res = await post(app, '/api/seed');
    expect(res.status).toBe(200);
    expect(res.json.event.id).toBeTruthy();
    expect(res.json.badges.length).toBeGreaterThanOrEqual(5);
  });

  // EXPOOPSMVP-50: 리셋 후 라이브 상태 재현 — 보드/모니터가 빈 화면이 아니어야 함
  it('live seed populates every board/queue/call state', async () => {
    const { app } = makeTestApp();
    await post(app, '/api/seed');
    const board = (await get(app, '/api/board')).json;

    const iStatus = Object.fromEntries(board.interpreters.map((p) => [p.badge.displayName, p]));
    expect(iStatus['김통역'].status).toBe('in');
    expect(iStatus['박통역'].status).toBe('in');
    expect(iStatus['박통역'].isLate).toBe(true); // 지각 1
    expect(iStatus['이통역'].status).toBe('out'); // 퇴근 1
    expect(iStatus['최통역'].status).toBe('absent'); // 미출근 1

    const buyers = Object.fromEntries(board.buyers.map((b) => [b.badge.displayName, b]));
    expect(buyers['Buyer Gamma'].arrived).toBe(false); // 미도착
    expect(buyers['Buyer Gamma'].match).toBeNull(); // 매칭 없음
    expect(buyers['Buyer Beta'].arrived).toBe(true); // 도착했지만 통역사 미출근
    expect(buyers['Buyer Beta'].match.interpreter.displayName).toBe('최통역');

    const statuses = new Set(board.buyers.map((b) => b.call?.status).filter(Boolean));
    for (const s of ['waiting', 'calling', 'answered', 'consulting', 'cancelled', 'done']) {
      expect(statuses).toContain(s);
    }
    // 타임라인용 시각
    expect(board.buyers.find((b) => b.call)?.call.createdAt).toBeTruthy();
    // consulting/answered 콜은 answeredAt 노출 — 타임라인 응답 이벤트
    const consulting = board.buyers.find((b) => b.call?.status === 'consulting').call;
    expect(consulting.answeredAt).toBeTruthy();
    expect(consulting.answeredAt < consulting.updatedAt).toBe(true);

    const calls = (await get(app, '/api/calls')).json;
    expect(calls.length).toBeGreaterThanOrEqual(5);
  });

  it('live seed is repeatable after reset', async () => {
    const { app } = makeTestApp();
    await post(app, '/api/seed');
    const first = (await get(app, '/api/board')).json;
    await post(app, '/api/seed');
    const second = (await get(app, '/api/board')).json;
    expect(second.interpreters.map((p) => p.status)).toEqual(first.interpreters.map((p) => p.status));
    expect(second.buyers.map((b) => b.call?.status ?? null)).toEqual(first.buyers.map((b) => b.call?.status ?? null));
  });
});

describe('validation (issue 12)', () => {
  it('unknown badge → BADGE_NOT_FOUND', async () => {
    const { app } = makeTestApp();
    const res = await get(app, '/api/badges/nonexistent_public_id_000');
    expect(res.status).toBe(404);
    expect(res.json.error.code).toBe('BADGE_NOT_FOUND');
    expect(res.json.error.message).toMatch(/명찰/);
  });

  it('duplicate buyer match assignment → MATCH_DUPLICATE', async () => {
    const { app, matches } = makeTestApp();
    const res = await post(app, '/api/matches', {
      buyerBadgeId: matches[0].buyer_badge_id,
      interpreterBadgeId: matches[0].interpreter_badge_id,
      sellerBadgeId: matches[0].seller_badge_id,
    });
    expect(res.status).toBe(400);
    expect(res.json.error.code).toBe('MATCH_DUPLICATE');
  });

  it('match create with wrong-role badge → WRONG_ROLE', async () => {
    const { app, badges } = makeTestApp();
    const buyer = badges.find((b) => b.role === 'buyer');
    const seller = badges.find((b) => b.role === 'seller');
    const res = await post(app, '/api/matches', {
      buyerBadgeId: buyer.id,
      interpreterBadgeId: seller.id, // seller를 interpreter 자리에
    });
    expect(res.status).toBe(400);
    expect(res.json.error.code).toBe('WRONG_ROLE');
  });
});
