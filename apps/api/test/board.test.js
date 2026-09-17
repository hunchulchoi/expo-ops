// EXPOOPSMVP-46/47/49: 사람 단위 보드 — 통역사 예정/도착/지각/퇴근 + 바이어 도착 큐
import { describe, it, expect } from 'vitest';
import { makeTestApp, get, post, checkInMatchedInterpreter } from './helpers.js';

describe('GET /api/board', () => {
  it('lists all interpreters as absent before any scan', async () => {
    const { app, badges } = makeTestApp();
    const res = await get(app, '/api/board');
    expect(res.status).toBe(200);
    const interpreters = res.json.interpreters;
    expect(interpreters).toHaveLength(badges.filter((b) => b.role === 'interpreter').length);
    for (const p of interpreters) {
      expect(p.status).toBe('absent');
      expect(p.badge.displayName).toBeTruthy();
    }
  });

  it('reflects check_in / late / check_out per person', async () => {
    const { app, badges } = makeTestApp();
    const [a, b, c] = badges.filter((x) => x.role === 'interpreter');
    await post(app, '/api/scan/attendance', { publicId: a.public_id, mode: 'check_in' });
    await post(app, '/api/scan/attendance', { publicId: b.public_id, mode: 'check_in', scannedAt: '2999-01-01T00:00:00Z' });
    await post(app, '/api/scan/attendance', { publicId: c.public_id, mode: 'check_in' });
    await post(app, '/api/scan/attendance', { publicId: c.public_id, mode: 'check_out' });
    const res = await get(app, '/api/board');
    const byId = Object.fromEntries(res.json.interpreters.map((p) => [p.badge.id, p]));
    expect(byId[a.id].status).toBe('in');
    expect(byId[b.id].isLate).toBe(true);
    expect(byId[c.id].status).toBe('out');
    expect(byId[a.id].arrivedAt).toBeTruthy();
    expect(byId[a.id].recordId).toBeTruthy();
  });

  it('buyers: expected with match + arrived flag + interpreter name', async () => {
    const { app, badges, matches } = makeTestApp();
    await checkInMatchedInterpreter(app, badges, matches);
    const buyer = badges.find((b) => b.id === matches[0].buyer_badge_id);
    await post(app, '/api/scan/buyer-arrive', { publicId: buyer.public_id });
    const res = await get(app, '/api/board');
    const row = res.json.buyers.find((x) => x.badge.id === buyer.id);
    expect(row.arrived).toBe(true);
    expect(row.arrivedAt).toBeTruthy();
    expect(row.match.interpreter.displayName).toBeTruthy();
    expect(row.match.slotLabel).toBeTruthy();
    // 미도착 바이어
    const other = res.json.buyers.find((x) => x.badge.id !== buyer.id);
    expect(other.arrived).toBe(false);
  });

  it('buyer without match has match=null', async () => {
    const { app, badges, matches } = makeTestApp();
    const matchedIds = new Set(matches.map((m) => m.buyer_badge_id));
    const unmatched = badges.find((b) => b.role === 'buyer' && !matchedIds.has(b.id));
    const res = await get(app, '/api/board');
    const row = res.json.buyers.find((x) => x.badge.id === unmatched.id);
    expect(row).toBeTruthy();
    expect(row.match).toBeNull();
  });
});
