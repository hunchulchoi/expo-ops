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
