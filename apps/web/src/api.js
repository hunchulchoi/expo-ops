import { t, tx, locale } from './i18n.js';

export class ApiFail extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

async function call(method, path, body) {
  const res = await fetch(path, {
    method,
    headers: { 'content-type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const json = await res.json().catch(() => null);
  if (!res.ok) {
    const e = json?.error ?? {};
    const code = e.code ?? 'UNKNOWN';
    const serverMsg = locale.value === 'ko' ? e.message : undefined;
    throw new ApiFail(res.status, code, tx(`errors.${code}`, serverMsg ?? t('errors.UNKNOWN')));
  }
  return json;
}

export const api = {
  get: (p) => call('GET', p),
  post: (p, b) => call('POST', p, b ?? {}),
  patch: (p, b) => call('PATCH', p, b ?? {}),
};
