import { createApp } from '../src/app.js';
import { openDb } from '../src/db.js';
import { seedSampleData } from '../src/seed.js';

export function makeTestApp() {
  const db = openDb(':memory:');
  const { event, badges, matches } = seedSampleData(db);
  const app = createApp(db);
  return { db, app, event, badges, matches };
}

export async function req(app, method, path, body) {
  const server = app.listen(0);
  try {
    const { port } = server.address();
    const res = await fetch(`http://127.0.0.1:${port}${path}`, {
      method,
      headers: { 'content-type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const json = await res.json().catch(() => null);
    return { status: res.status, json };
  } finally {
    server.close();
  }
}

export const get = (app, path) => req(app, 'GET', path);
export const post = (app, path, body) => req(app, 'POST', path, body ?? {});
export const patch = (app, path, body) => req(app, 'PATCH', path, body ?? {});

// 매칭된 통역사를 출근 처리 (buyer-arrive 전제조건)
export async function checkInMatchedInterpreter(app, badges, matches, matchIndex = 0) {
  const interp = badges.find((b) => b.id === matches[matchIndex].interpreter_badge_id);
  return post(app, '/api/scan/attendance', { publicId: interp.public_id, mode: 'check_in' });
}
