// EXPOOPSMVP-23/31: SSE로 출결·호출 변경 브로드캐스트
import { describe, it, expect } from 'vitest';
import { makeTestApp, post, checkInMatchedInterpreter } from './helpers.js';

describe('SSE', () => {
  it('attendance.updated + call.updated broadcast on changes', async () => {
    const { app, badges, matches } = makeTestApp();
    const server = app.listen(0);
    const { port } = server.address();
    try {
      const ac = new AbortController();
      const res = await fetch(`http://127.0.0.1:${port}/api/sse`, { signal: ac.signal });
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buf = '';
      const events = [];
      const pump = (async () => {
        try {
          while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            buf += decoder.decode(value, { stream: true });
            const chunks = buf.split('\n\n');
            buf = chunks.pop();
            for (const c of chunks) {
              const ev = c.match(/^event: (.+)$/m)?.[1];
              if (ev && ev !== 'ping') events.push(ev);
            }
          }
        } catch { /* aborted */ }
      })();

      const interp = badges.find((b) => b.id === matches[0].interpreter_badge_id);
      await post(app, '/api/scan/attendance', { publicId: interp.public_id, mode: 'check_in' });
      const buyer = badges.find((b) => b.id === matches[0].buyer_badge_id);
      const arr = await post(app, '/api/scan/buyer-arrive', { publicId: buyer.public_id });
      await post(app, `/api/calls/${arr.json.call.id}/answer`);

      await new Promise((r) => setTimeout(r, 500));
      ac.abort();
      await pump;
      expect(events).toContain('attendance.updated');
      expect(events.filter((e) => e === 'call.updated').length).toBeGreaterThanOrEqual(2);
    } finally {
      server.close();
    }
  });
});
