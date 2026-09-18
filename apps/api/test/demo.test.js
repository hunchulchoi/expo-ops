// EXPOOPSMVP-54: 자동 시연 플레이어 — 결정적 시나리오가 실제 도메인 이벤트로 재생
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { makeTestApp, get, post } from './helpers.js';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
// 루프 리셋과 레이스하지 않도록 조건 만족까지 폴링
async function waitFor(fn, timeoutMs = 800) {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    const v = fn();
    if (v) return v;
    if (Date.now() > deadline) throw new Error('waitFor timeout');
    await sleep(5);
  }
}

describe('demo autoplay', () => {
  beforeAll(() => { process.env.DEMO_STEP_MS = '5'; });
  afterAll(() => { delete process.env.DEMO_STEP_MS; });

  it('start → running, 시나리오가 실제 상태를 변화시키며 루프, stop → 정지', async () => {
    const { app, db } = makeTestApp();
    const lastRec = (name) =>
      db.prepare(
        'SELECT a.type FROM attendance_records a JOIN badges b ON b.id=a.badge_id WHERE b.display_name=? ORDER BY a.rowid DESC LIMIT 1'
      ).get(name)?.type;
    const betaCall = () =>
      db.prepare(
        "SELECT status FROM calls WHERE buyer_badge_id=(SELECT id FROM badges WHERE display_name='Buyer Beta') ORDER BY created_at DESC LIMIT 1"
      ).get()?.status;

    expect((await get(app, '/api/demo')).json.running).toBe(false);
    expect((await post(app, '/api/demo/start')).json.running).toBe(true);
    expect((await get(app, '/api/demo')).json.running).toBe(true);

    // 시나리오: 최통역 check_in → Beta 도착/호출 → 응답 → 상담 → 완료
    await waitFor(() => lastRec('최통역') === 'check_in');
    await waitFor(() => betaCall() === 'done');

    // idempotent start + stop
    expect((await post(app, '/api/demo/start')).json.running).toBe(true);
    expect((await post(app, '/api/demo/stop')).json.running).toBe(false);
    expect((await get(app, '/api/demo')).json.running).toBe(false);
  });

  it('demo 없이는 자동 변조 없음 — 기본 상태 유지', async () => {
    const { app } = makeTestApp();
    await sleep(15);
    const res = await get(app, '/api/calls');
    // seed 기본 구조 데이터에는 live 콜 없음 — 자동 재생이 없으면 변화 없음
    expect(res.json.length).toBe(0);
  });
});
