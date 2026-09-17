// API 에러코드 현지화 — locale별 errors.<code> 매핑 검증
import { describe, it, expect, vi, afterEach } from 'vitest';
import { api, ApiFail } from '../src/api.js';
import { setLocale } from '../src/i18n.js';

function mockFetch(body, status = 400) {
  vi.stubGlobal('fetch', vi.fn(async () => ({
    ok: false,
    status,
    json: async () => body,
  })));
}

afterEach(() => {
  vi.unstubAllGlobals();
  setLocale('ko');
});

describe('api error localization', () => {
  it('translates known error code to active locale', async () => {
    mockFetch({ error: { code: 'MATCH_NOT_FOUND', message: '사전 매칭 정보가 없습니다.' } });
    setLocale('en');
    await expect(api.post('/x')).rejects.toThrowError('No pre-match info found.');
  });

  it('uses localized UNKNOWN for untranslated code in non-ko locale', async () => {
    mockFetch({ error: { code: 'SOMETHING_NEW', message: '서버 메시지' } });
    setLocale('en');
    await expect(api.post('/x')).rejects.toThrowError('Unknown error.');
  });

  it('keeps server message for untranslated code in ko', async () => {
    mockFetch({ error: { code: 'SOMETHING_NEW', message: '서버 메시지' } });
    await expect(api.post('/x')).rejects.toThrowError('서버 메시지');
  });

  it('falls back to UNKNOWN text without body', async () => {
    mockFetch(null, 500);
    setLocale('ja');
    await expect(api.get('/x')).rejects.toThrowError('不明なエラーです。');
  });

  it('keeps status and code on ApiFail', async () => {
    mockFetch({ error: { code: 'BADGE_NOT_FOUND' } }, 404);
    const e = await api.get('/x').catch((x) => x);
    expect(e).toBeInstanceOf(ApiFail);
    expect(e.status).toBe(404);
    expect(e.code).toBe('BADGE_NOT_FOUND');
  });
});
