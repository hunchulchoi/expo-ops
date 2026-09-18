// EXPOOPSMVP-17: 통역사 명찰·QR 생성 서비스
// EXPOOPSMVP-18: QR 유효성·행사 검증
import { describe, it, expect } from 'vitest';
import { makeTestApp, get, post } from './helpers.js';

describe('badges', () => {
  it('lists badges', async () => {
    const { app } = makeTestApp();
    const res = await get(app, '/api/badges');
    expect(res.status).toBe(200);
    expect(res.json.length).toBeGreaterThanOrEqual(5);
    expect(res.json[0].publicId).toBeTruthy();
  });

  it('creates badge with unique QR payload (no PII)', async () => {
    const { app, event } = makeTestApp();
    const res = await post(app, '/api/badges', {
      role: 'interpreter',
      displayName: '김통역',
      orgName: '통역사',
      nameEn: 'Grace Kim',
    });
    expect(res.status).toBe(201);
    expect(res.json.nameEn).toBe('Grace Kim');
    expect(res.json.publicId.length).toBeGreaterThanOrEqual(21);
    expect(res.json.qrPayload).toBeTruthy();
    const parsed = JSON.parse(res.json.qrPayload);
    expect(parsed.id).toBe(res.json.publicId);
    expect(JSON.stringify(parsed)).not.toContain('김통역');
  });

  it('every badge gets distinct qrPayload', async () => {
    const { app } = makeTestApp();
    const res = await get(app, '/api/badges?withQr=1');
    const payloads = new Set(res.json.map((b) => b.qrPayload));
    expect(payloads.size).toBe(res.json.length);
  });

  it('lookup by publicId returns badge + event validity', async () => {
    const { app, badges } = makeTestApp();
    const target = badges.find((b) => b.role === 'interpreter');
    const res = await get(app, `/api/badges/${target.public_id}`);
    expect(res.status).toBe(200);
    expect(res.json.displayName).toBe(target.display_name);
    expect(res.json.eventValid).toBe(true);
  });

  it('inactive badge → BADGE_INACTIVE', async () => {
    const { app, db, badges } = makeTestApp();
    const target = badges.find((b) => b.role === 'interpreter');
    db.prepare('UPDATE badges SET active=0 WHERE id=?').run(target.id);
    const res = await get(app, `/api/badges/${target.public_id}`);
    expect(res.status).toBe(400);
    expect(res.json.error.code).toBe('BADGE_INACTIVE');
  });
});
