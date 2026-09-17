import { t } from './i18n.js';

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
    const localized = t(`errors.${code}`);
    throw new ApiFail(res.status, code, localized === `errors.${code}` ? (e.message ?? t('errors.UNKNOWN')) : localized);
  }
  return json;
}

export const api = {
  get: (p) => call('GET', p),
  post: (p, b) => call('POST', p, b ?? {}),
  patch: (p, b) => call('PATCH', p, b ?? {}),
};
