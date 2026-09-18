// EXPOOPSMVP-41 후속: 프록시가 SSE를 hang시킬 때 폴링 폴백
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { mount } from '@vue/test-utils';
import { defineComponent } from 'vue';
import { useSse } from '../src/useSse.js';

class HungEventSource {
  static CONNECTING = 0;
  static OPEN = 1;
  readyState = 0; // CONNECTING — 헤더도 에러도 없는 상태로 멈춤
  close() { this.readyState = 2; }
  addEventListener() {}
}

const Comp = defineComponent({
  setup() {
    const { connected, mode } = useSse({}, vi.fn());
    return { connected, mode };
  },
  template: '<div>{{ mode }}</div>',
});

describe('useSse', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal('EventSource', HungEventSource);
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('hanging connect (no open/error) → retries → polling fallback', async () => {
    const w = mount(Comp);
    // 5s connect timeout ×4 attempts + 2s retry gaps → polling
    await vi.advanceTimersByTimeAsync(40000);
    expect(w.vm.mode).toBe('polling');
  });
});
