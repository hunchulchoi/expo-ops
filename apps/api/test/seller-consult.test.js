// EXPOOPSMVP-33/34/35/36: 셀러 QR 검증, 초안 자동입력, 예외, 수정 저장
import { describe, it, expect } from 'vitest';
import { makeTestApp, get, post, patch, checkInMatchedInterpreter } from './helpers.js';

async function arriveAndAnswer(app, badges, matches) {
  await checkInMatchedInterpreter(app, badges, matches);
  const buyer = badges.find((b) => b.id === matches[0].buyer_badge_id);
  const arr = await post(app, '/api/scan/buyer-arrive', { publicId: buyer.public_id });
  await post(app, `/api/calls/${arr.json.call.id}/answer`);
  return arr.json.call;
}

const sellerOf = (badges, matches) => badges.find((b) => b.id === matches[0].seller_badge_id);

describe('seller scan', () => {
  it('consulting call → draft autofilled with seller+buyer+interpreter+status', async () => {
    const { app, badges, matches } = makeTestApp();
    const call = await arriveAndAnswer(app, badges, matches);
    await post(app, `/api/calls/${call.id}/transition`, { to: 'consulting' });
    const seller = sellerOf(badges, matches);
    const res = await post(app, '/api/scan/seller', { publicId: seller.public_id });
    expect(res.status).toBe(200);
    expect(res.json.draft.seller.displayName).toBe(seller.display_name);
    expect(res.json.draft.buyer).toBeTruthy();
    expect(res.json.draft.interpreter).toBeTruthy();
    expect(res.json.draft.callStatus).toBe('consulting');
    expect(res.json.draft.callId).toBe(call.id);
  });

  it('call answered but not consulting → CONSULT_NOT_STARTED, empty draft', async () => {
    const { app, badges, matches } = makeTestApp();
    await arriveAndAnswer(app, badges, matches);
    const seller = sellerOf(badges, matches);
    const res = await post(app, '/api/scan/seller', { publicId: seller.public_id });
    expect(res.status).toBe(400);
    expect(res.json.error.code).toBe('CONSULT_NOT_STARTED');
  });

  it('seller with multiple matches → draft from the consulting call match', async () => {
    const { app, badges, matches } = makeTestApp();
    // 셀러A: Alpha(매칭1, 콜 없음) + Zeta(매칭2) — Zeta 쪽만 consulting
    const seller = sellerOf(badges, matches);
    const zeta = matches.find((m) => m.seller_badge_id === seller.id && m.id !== matches[0].id);
    expect(zeta).toBeTruthy();
    const interp = badges.find((b) => b.id === zeta.interpreter_badge_id);
    await post(app, '/api/scan/attendance', { publicId: interp.public_id, mode: 'check_in' });
    const buyer = badges.find((b) => b.id === zeta.buyer_badge_id);
    const arr = await post(app, '/api/scan/buyer-arrive', { publicId: buyer.public_id });
    await post(app, `/api/calls/${arr.json.call.id}/answer`);
    await post(app, `/api/calls/${arr.json.call.id}/transition`, { to: 'consulting' });
    const res = await post(app, '/api/scan/seller', { publicId: seller.public_id });
    expect(res.status).toBe(200);
    expect(res.json.draft.callId).toBe(arr.json.call.id);
    expect(res.json.draft.buyer.displayName).toBe(buyer.display_name);
  });

  it('seller without match → MATCH_NOT_FOUND', async () => {
    const { app, badges, matches } = makeTestApp();
    const seller = badges.find((b) => b.role === 'seller' && !matches.some((m) => m.seller_badge_id === b.id));
    expect(seller).toBeTruthy();
    const res = await post(app, '/api/scan/seller', { publicId: seller.public_id });
    expect(res.status).toBe(400);
    expect(res.json.error.code).toBe('MATCH_NOT_FOUND');
  });

  it('non-seller badge → WRONG_ROLE', async () => {
    const { app, badges } = makeTestApp();
    const res = await post(app, '/api/scan/seller', {
      publicId: badges.find((b) => b.role === 'interpreter').public_id,
    });
    expect(res.status).toBe(400);
    expect(res.json.error.code).toBe('WRONG_ROLE');
  });

  it('saved draft survives re-scan (memo restored)', async () => {
    const { app, badges, matches } = makeTestApp();
    const call = await arriveAndAnswer(app, badges, matches);
    await post(app, `/api/calls/${call.id}/transition`, { to: 'consulting' });
    await patch(app, `/api/calls/${call.id}/draft`, { draft: { memo: '기존 메모' } });
    const seller = sellerOf(badges, matches);
    const res = await post(app, '/api/scan/seller', { publicId: seller.public_id });
    expect(res.status).toBe(200);
    expect(res.json.draft.saved.memo).toBe('기존 메모');
  });

  it('draft PATCH rejected when call not consulting', async () => {
    const { app, badges, matches } = makeTestApp();
    const call = await arriveAndAnswer(app, badges, matches);
    const res = await patch(app, `/api/calls/${call.id}/draft`, { draft: { memo: 'x' } });
    expect(res.status).toBe(400);
    expect(res.json.error.code).toBe('CONSULT_NOT_STARTED');
  });

  it('draft edits persist via PATCH', async () => {
    const { app, badges, matches } = makeTestApp();
    const call = await arriveAndAnswer(app, badges, matches);
    await post(app, `/api/calls/${call.id}/transition`, { to: 'consulting' });
    const res = await patch(app, `/api/calls/${call.id}/draft`, {
      draft: { memo: '관심 품목: 부품', buyerName: '수정된 바이어명' },
    });
    expect(res.status).toBe(200);
    expect(res.json.draft.memo).toBe('관심 품목: 부품');
    const again = await get(app, `/api/calls/${call.id}`);
    expect(again.json.draft.memo).toBe('관심 품목: 부품');
  });
});
