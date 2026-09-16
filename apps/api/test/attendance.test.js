// EXPOOPSMVP-20/21/22/23: 출퇴근 스캔, 반복 차단, 지각·정정, 현황 요약
import { describe, it, expect } from 'vitest';
import { makeTestApp, get, post, patch } from './helpers.js';

const interpreterOf = (badges) => badges.find((b) => b.role === 'interpreter');

describe('attendance scan', () => {
  it('check_in then check_out recorded in order', async () => {
    const { app, badges } = makeTestApp();
    const pid = interpreterOf(badges).public_id;
    const r1 = await post(app, '/api/scan/attendance', { publicId: pid, mode: 'check_in' });
    expect(r1.status).toBe(201);
    expect(r1.json.type).toBe('check_in');
    const r2 = await post(app, '/api/scan/attendance', { publicId: pid, mode: 'check_out' });
    expect(r2.status).toBe(201);
    expect(r2.json.type).toBe('check_out');
  });

  it('check_out before check_in → INVALID_SEQUENCE', async () => {
    const { app, badges } = makeTestApp();
    const pid = interpreterOf(badges).public_id;
    const res = await post(app, '/api/scan/attendance', { publicId: pid, mode: 'check_out' });
    expect(res.status).toBe(400);
    expect(res.json.error.code).toBe('INVALID_SEQUENCE');
  });

  it('repeat scan within window → DUPLICATE_SCAN', async () => {
    const { app, badges } = makeTestApp();
    const pid = interpreterOf(badges).public_id;
    await post(app, '/api/scan/attendance', { publicId: pid, mode: 'check_in' });
    const res = await post(app, '/api/scan/attendance', { publicId: pid, mode: 'check_in' });
    expect(res.status).toBe(400);
    expect(['DUPLICATE_SCAN', 'INVALID_SEQUENCE']).toContain(res.json.error.code);
  });

  it('wrong role badge (buyer) on attendance → WRONG_ROLE', async () => {
    const { app, badges } = makeTestApp();
    const pid = badges.find((b) => b.role === 'buyer').public_id;
    const res = await post(app, '/api/scan/attendance', { publicId: pid, mode: 'check_in' });
    expect(res.status).toBe(400);
    expect(res.json.error.code).toBe('WRONG_ROLE');
  });

  it('unknown badge → BADGE_NOT_FOUND', async () => {
    const { app } = makeTestApp();
    const res = await post(app, '/api/scan/attendance', { publicId: 'nope_nope_nope_nope_nope', mode: 'check_in' });
    expect(res.status).toBe(404);
    expect(res.json.error.code).toBe('BADGE_NOT_FOUND');
  });

  it('invalid mode → INVALID_MODE', async () => {
    const { app, badges } = makeTestApp();
    const pid = interpreterOf(badges).public_id;
    const res = await post(app, '/api/scan/attendance', { publicId: pid, mode: 'lunch' });
    expect(res.status).toBe(400);
    expect(res.json.error.code).toBe('INVALID_MODE');
  });
});

describe('late + correction', () => {
  it('mixed timezone formats still judge late correctly (Z vs +09:00)', async () => {
    const { app, badges, event } = makeTestApp();
    // deadline = 2026-10-29T10:00:00+09:00 → 01:00Z. 01:30Z는 지각.
    const pid = interpreterOf(badges).public_id;
    const res = await post(app, '/api/scan/attendance', {
      publicId: pid,
      mode: 'check_in',
      scannedAt: '2026-10-29T01:30:00.000Z',
    });
    expect(res.status).toBe(201);
    expect(res.json.isLate).toBe(true);
    expect(event.check_in_deadline_at).toBe('2026-10-29T10:00:00+09:00');
  });

  it('check_in after deadline → isLate true', async () => {
    const { app, db, badges, event } = makeTestApp();
    db.prepare('UPDATE events SET check_in_deadline_at=? WHERE id=?').run('2000-01-01T00:00:00+09:00', event.id);
    const pid = interpreterOf(badges).public_id;
    const res = await post(app, '/api/scan/attendance', { publicId: pid, mode: 'check_in' });
    expect(res.status).toBe(201);
    expect(res.json.isLate).toBe(true);
  });

  it('operator PATCH corrects record', async () => {
    const { app, badges } = makeTestApp();
    const pid = interpreterOf(badges).public_id;
    const created = await post(app, '/api/scan/attendance', { publicId: pid, mode: 'check_in' });
    const res = await patch(app, `/api/attendance/${created.json.id}`, {
      scannedAt: '2026-10-29T09:00:00+09:00',
      isLate: false,
      note: '현장 지연 확인',
    });
    expect(res.status).toBe(200);
    expect(res.json.isLate).toBe(false);
    expect(res.json.correctedAt).toBeTruthy();
    const summary = await get(app, '/api/attendance/summary');
    const row = summary.json.records.find((r) => r.id === created.json.id);
    expect(row.isLate).toBe(false);
  });
});

describe('summary', () => {
  it('reflects checked-in / late / absent counts', async () => {
    const { app, badges } = makeTestApp();
    const interpreters = badges.filter((b) => b.role === 'interpreter');
    const res0 = await get(app, '/api/attendance/summary');
    expect(res0.json.total).toBe(interpreters.length);
    expect(res0.json.absent).toBe(interpreters.length);
    await post(app, '/api/scan/attendance', { publicId: interpreters[0].public_id, mode: 'check_in' });
    const res1 = await get(app, '/api/attendance/summary');
    expect(res1.json.checkedIn).toBe(1);
    expect(res1.json.absent).toBe(interpreters.length - 1);
  });
});
