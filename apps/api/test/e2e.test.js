// EXPOOPSMVP-37: 정상 5분 플로우 통합 검증
// EXPOOPSMVP-38: 예외 4종 (중복 스캔, 매칭 없음, 호출 취소, 네트워크 재연결)
import { describe, it, expect } from 'vitest';
import { makeTestApp, get, post, patch, checkInMatchedInterpreter } from './helpers.js';

describe('E2E: 정상 5분 플로우', () => {
  it('시드 → 출근 → 도착 → 호출 → 응답 → 상담시작 → 셀러스캔 → 초안', async () => {
    const { app, badges, matches } = makeTestApp();
    const interp = badges.find((b) => b.id === matches[0].interpreter_badge_id);
    const buyer = badges.find((b) => b.id === matches[0].buyer_badge_id);
    const seller = badges.find((b) => b.id === matches[0].seller_badge_id);

    // 1. 통역사 출근
    const ci = await post(app, '/api/scan/attendance', { publicId: interp.public_id, mode: 'check_in' });
    expect(ci.status).toBe(201);

    // 2. 현황판 반영
    const sum = await get(app, '/api/attendance/summary');
    expect(sum.json.checkedIn).toBe(1);

    // 3. 바이어 도착 → 호출 생성
    const arr = await post(app, '/api/scan/buyer-arrive', { publicId: buyer.public_id });
    expect(arr.status).toBe(201);
    expect(arr.json.call.status).toBe('calling');

    // 4. 통역사 응답
    const ans = await post(app, `/api/calls/${arr.json.call.id}/answer`);
    expect(ans.json.status).toBe('answered');

    // 5. 상담 시작
    const con = await post(app, `/api/calls/${arr.json.call.id}/transition`, { to: 'consulting' });
    expect(con.json.status).toBe('consulting');

    // 6. 셀러 스캔 → 초안 자동입력
    const sel = await post(app, '/api/scan/seller', { publicId: seller.public_id });
    expect(sel.status).toBe(200);
    expect(sel.json.draft.buyer.displayName).toBe(buyer.display_name);

    // 7. 초안 수정 저장
    const save = await patch(app, `/api/calls/${arr.json.call.id}/draft`, { draft: { memo: 'E2E 확인' } });
    expect(save.json.draft.memo).toBe('E2E 확인');
  });
});

describe('E2E: 예외 4종', () => {
  it('중복 스캔 차단', async () => {
    const { app, badges } = makeTestApp();
    const pid = badges.find((b) => b.role === 'interpreter').public_id;
    await post(app, '/api/scan/attendance', { publicId: pid, mode: 'check_in' });
    const res = await post(app, '/api/scan/attendance', { publicId: pid, mode: 'check_in' });
    expect(res.status).toBe(400);
    expect(res.json.error.message).toBeTruthy();
  });

  it('매칭 없는 바이어 → MATCH_NOT_FOUND', async () => {
    const { app, badges, matches } = makeTestApp();
    const buyer = badges.find((b) => b.role === 'buyer' && !matches.some((m) => m.buyer_badge_id === b.id));
    const res = await post(app, '/api/scan/buyer-arrive', { publicId: buyer.public_id });
    expect(res.status).toBe(400);
    expect(res.json.error.code).toBe('MATCH_NOT_FOUND');
  });

  it('호출 취소 후 응답 거부', async () => {
    const { app, badges, matches } = makeTestApp();
    await checkInMatchedInterpreter(app, badges, matches);
    const buyer = badges.find((b) => b.id === matches[0].buyer_badge_id);
    const arr = await post(app, '/api/scan/buyer-arrive', { publicId: buyer.public_id });
    await post(app, `/api/calls/${arr.json.call.id}/transition`, { to: 'cancelled' });
    const res = await post(app, `/api/calls/${arr.json.call.id}/answer`);
    expect(res.status).toBe(400);
  });

  it('네트워크 재연결 후 SSE 재구독 가능', async () => {
    const { app, badges } = makeTestApp();
    const server = app.listen(0);
    const { port } = server.address();
    try {
      // 첫 연결 → 끊기 → 재연결 후 이벤트 수신 확인
      for (let i = 0; i < 2; i++) {
        const ac = new AbortController();
        const res = await fetch(`http://127.0.0.1:${port}/api/sse`, { signal: ac.signal });
        const reader = res.body.getReader();
        const interp = badges.find((b) => b.role === 'interpreter' && b.display_name === '이통역');
        await post(app, '/api/scan/attendance', {
          publicId: interp.public_id,
          mode: i === 0 ? 'check_in' : 'check_out',
          scannedAt: i === 0 ? '2026-10-29T09:00:00+09:00' : '2026-10-29T18:00:00+09:00',
        });
        const decoder = new TextDecoder();
        let got = '';
        await Promise.race([
          (async () => {
            while (!got.includes('attendance.updated')) {
              const { done, value } = await reader.read();
              if (done) break;
              got += decoder.decode(value, { stream: true });
            }
          })(),
          new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), 2000)),
        ]);
        ac.abort();
        expect(got).toContain('attendance.updated');
      }
    } finally {
      server.close();
    }
  });
});
