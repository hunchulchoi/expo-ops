// EXPOOPSMVP-13/15/16: 역할 라우팅, 수동 입력, 샘플 고지
import { describe, it, expect } from 'vitest';
import { mount } from '@vue/test-utils';
import { routes } from '../src/router.js';
import SampleBanner from '../src/components/SampleBanner.vue';
import ScanWidget from '../src/components/ScanWidget.vue';

describe('routes', () => {
  it('provides all role routes', () => {
    const paths = routes.map((r) => r.path);
    for (const p of ['/', '/desk', '/ops', '/monitor', '/interpreter', '/consult', '/admin/badges']) {
      expect(paths).toContain(p);
    }
  });
});

describe('SampleBanner', () => {
  it('shows sample-data notice', () => {
    const w = mount(SampleBanner, { global: { stubs: { RouterLink: true } } });
    expect(w.text()).toContain('샘플');
  });
});

describe('ScanWidget manual input', () => {
  it('emits scanned text and clears field', async () => {
    const w = mount(ScanWidget);
    const input = w.find('input');
    await input.setValue('test_public_id_12345678901');
    await w.find('button').trigger('click');
    expect(w.emitted('scan')[0]).toEqual(['test_public_id_12345678901']);
    expect(input.element.value).toBe('');
  });
});
