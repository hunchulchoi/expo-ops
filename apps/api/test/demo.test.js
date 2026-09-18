// EXPOOPSMVP-54: 자동 시연 플레이어 — 결정적 시나리오가 실제 도메인 이벤트로 재생
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { makeTestApp, get, post } from './helpers.js';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
// 루프 리셋과 레이스하지 않도록 조건 만족까지 폴링
async function waitFor(fn, timeoutMs = 800) {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    const v = await fn();
    if (v) return v;
    if (Date.now() > deadline) throw new Error('waitFor timeout');
    await sleep(5);
  }
}

const lastRec = (db, name) =>
  db.prepare(
    'SELECT a.type FROM attendance_records a JOIN badges b ON b.id=a.badge_id WHERE b.display_name=? ORDER BY a.rowid DESC LIMIT 1'
  ).get(name)?.type;
const betaCall = (db) =>
  db.prepare(
    "SELECT status FROM calls WHERE buyer_badge_id=(SELECT id FROM badges WHERE display_name='Buyer Beta') ORDER BY created_at DESC LIMIT 1"
  ).get()?.status;

describe('demo autoplay', () => {
  beforeAll(() => {
    process.env.DEMO_STEP_MS = '5';
    process.env.DEMO_ENABLED = '1';
  });
  afterAll(() => {
    delete process.env.DEMO_STEP_MS;
    delete process.env.DEMO_ENABLED;
  });

  it('start → running, 시나리오가 실제 상태를 변화시키며 루프, stop → 정지', async () => {
    const { app, db } = makeTestApp();

    expect((await get(app, '/api/demo')).json.running).toBe(false);
    expect((await post(app, '/api/demo/start')).json.running).toBe(true);
    expect((await get(app, '/api/demo')).json.running).toBe(true);

    // 시나리오: 최통역 check_in → Beta 도착/호출(calling) → 응답 → 상담 → 완료
    await waitFor(() => lastRec(db, '최통역') === 'check_in');
    // 리셋이 Beta의 시드 도착·cancelled 콜을 지웠으므로 새 콜이 생겨야 함 (calling은 5ms만 유지 — 진행 중 상태면 OK)
    await waitFor(() => ['calling', 'answered', 'consulting', 'done'].includes(betaCall(db)));
    await waitFor(() => betaCall(db) === 'done');

    // idempotent start + stop
    expect((await post(app, '/api/demo/start')).json.running).toBe(true);
    expect((await post(app, '/api/demo/stop')).json.running).toBe(false);
    expect((await get(app, '/api/demo')).json.running).toBe(false);
  });

  it('stop → resume은 진행 지점 유지 (리시드 없이 이어서 재생)', async () => {
    const { app, db } = makeTestApp();
    await post(app, '/api/demo/start');
    await waitFor(() => lastRec(db, '최통역') === 'check_in');
    await post(app, '/api/demo/stop');
    // resume — 리시드되면 최통역이 다시 미출근으로 돌아가므로 check_in 유지가 곧 연속성 증명
    await post(app, '/api/demo/start');
    await waitFor(() => betaCall(db) === 'done');
    expect(lastRec(db, '최통역')).toBe('check_in');
    await post(app, '/api/demo/stop');
  });

  it('전체 루프 — 박통역 퇴근·이통역 재입장 후 리셋으로 최통역이 다시 미출근', async () => {
    process.env.DEMO_STEP_MS = '40'; // 상태 윈도 넓혀서 레이스 방지
    try {
      const { app, db } = makeTestApp();
      await post(app, '/api/demo/start');
      // 후반 스텝: 박통역 check_out, 이통역 재입장
      await waitFor(() => lastRec(db, '박통역') === 'check_out', 2000);
      await waitFor(() => lastRec(db, '이통역') === 'check_in', 2000);
      // 루프 끝 리시드 → 최통역 레코드가 지워져 다시 미출근
      await waitFor(() => lastRec(db, '최통역') !== 'check_in', 2000);
      await post(app, '/api/demo/stop');
    } finally {
      process.env.DEMO_STEP_MS = '5';
    }
  });

  it('DEMO_AUTO=1 + DEMO_ENABLED=1 → 부팅 즉시 자동 재생', async () => {
    process.env.DEMO_AUTO = '1';
    try {
      const { app } = makeTestApp();
      await waitFor(async () => (await get(app, '/api/demo')).json.running);
      await post(app, '/api/demo/stop'); // 타이머 정리
    } finally {
      delete process.env.DEMO_AUTO;
    }
  });

  it('demo 없이는 자동 변조 없음 — 기본 상태 유지', async () => {
    const { app } = makeTestApp();
    await sleep(15);
    const res = await get(app, '/api/calls');
    // seed 기본 구조 데이터에는 live 콜 없음 — 자동 재생이 없으면 변화 없음
    expect(res.json.length).toBe(0);
  });
});

describe('demo guard — DEMO_ENABLED 없으면 거부', () => {
  it('POST /api/demo/start → 403 DEMO_DISABLED, 상태 변화 없음', async () => {
    delete process.env.DEMO_ENABLED;
    try {
      const { app, db } = makeTestApp();
      const res = await post(app, '/api/demo/start');
      expect(res.status).toBe(403);
      expect(res.json.error.code).toBe('DEMO_DISABLED');
      expect((await get(app, '/api/demo')).json.running).toBe(false);
      // stop은 가드 없이 허용 (멱등)
      expect((await post(app, '/api/demo/stop')).json.running).toBe(false);
      await sleep(15);
      expect(db.prepare('SELECT COUNT(*) n FROM calls').get().n).toBe(0);
    } finally {
      process.env.DEMO_ENABLED = '1';
    }
  });
});
