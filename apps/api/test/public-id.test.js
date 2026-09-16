// EXPOOPSMVP-11: QR용 무작위 명찰 식별자 규칙
// EXPOOPSMVP-3/17: QR 페이로드에 개인정보 금지
import { describe, it, expect } from 'vitest';
import { generatePublicId, buildQrPayload, parseQrPayload } from '../src/public-id.js';

describe('publicId', () => {
  it('generates unique ids of 21+ chars', () => {
    const ids = new Set(Array.from({ length: 500 }, () => generatePublicId()));
    expect(ids.size).toBe(500);
    for (const id of ids) expect(id.length).toBeGreaterThanOrEqual(21);
  });

  it('uses url-safe alphabet', () => {
    for (let i = 0; i < 50; i++) {
      expect(generatePublicId()).toMatch(/^[A-Za-z0-9_-]+$/);
    }
  });
});

describe('qr payload', () => {
  it('contains only badge id + event id, no PII', () => {
    const payload = buildQrPayload({ publicId: 'abc123def456ghi789jkl012', eventId: 'ev1' });
    const parsed = JSON.parse(payload);
    expect(parsed).toEqual({ t: 'badge', id: 'abc123def456ghi789jkl012', e: 'ev1' });
    expect(payload).not.toMatch(/name|phone|org/i);
  });

  it('parses raw publicId as well as json payload', () => {
    expect(parseQrPayload('{"t":"badge","id":"PID","e":"ev1"}')).toEqual({ publicId: 'PID', eventId: 'ev1' });
    expect(parseQrPayload('PID')).toEqual({ publicId: 'PID', eventId: null });
    expect(parseQrPayload('{"t":"other","id":"x"}')).toBeNull();
  });
});
