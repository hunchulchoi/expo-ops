// EXPOOPSMVP-13/15/16: 역할 라우팅, 수동 입력, 샘플 고지
// 리뷰 반영: 뷰 동작·에러 표시 테스트 추가
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { mount, flushPromises } from '@vue/test-utils';
import { routes } from '../src/router.js';
import SampleBanner from '../src/components/SampleBanner.vue';
import AppHeader from '../src/components/AppHeader.vue';
import ScanWidget from '../src/components/ScanWidget.vue';
import DeskView from '../src/views/DeskView.vue';
import ConsultView from '../src/views/ConsultView.vue';
import BoardView from '../src/views/BoardView.vue';
import HomeView from '../src/views/HomeView.vue';
import DataTable from '../src/components/DataTable.vue';

vi.mock('../src/useSse.js', async () => {
  const { ref } = await import('vue');
  return { useSse: () => ({ connected: ref(true), mode: ref('sse') }) };
});

vi.mock('../src/api.js', () => ({
  api: {
    get: vi.fn(),
    post: vi.fn(),
    patch: vi.fn(),
  },
  ApiFail: class ApiFail extends Error {
    constructor(status, code, message) { super(message); this.status = status; this.code = code; }
  },
}));
import { api, ApiFail } from '../src/api.js';
import { t, tx, setLocale, locale, MESSAGES, LOCALES } from '../src/i18n.js';

afterEach(() => setLocale('ko'));

describe('routes', () => {
  it('provides all role routes', () => {
    const paths = routes.map((r) => r.path);
    for (const p of ['/', '/desk', '/board', '/ops', '/monitor', '/interpreter', '/consult', '/admin/badges']) {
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

describe('AppHeader', () => {
  it('renders brand, all role nav links and locale select', () => {
    const w = mount(AppHeader, { global: { stubs: { RouterLink: { template: '<a><slot /></a>' } } } });
    for (const label of ['접수 데스크', '사람 보드', '운영 본부', '호출 모니터', '통역사', '상담 운영자', '명찰 관리']) {
      expect(w.text()).toContain(label);
    }
    const sel = w.find('select.locale-select');
    expect(sel.exists()).toBe(true);
    expect(sel.findAll('option')).toHaveLength(4);
  });

  it('nav labels follow locale', async () => {
    const w = mount(AppHeader, { global: { stubs: { RouterLink: { template: '<a><slot /></a>' } } } });
    setLocale('en');
    await w.vm.$nextTick();
    expect(w.text()).toContain('Reception Desk');
  });
});

describe('i18n', () => {
  it('switches ko/en/ja/zh and falls back to ko', () => {
    setLocale('ko');
    expect(t('desk.title')).toBe('접수 데스크');
    setLocale('en');
    expect(t('desk.title')).toBe('Reception Desk');
    setLocale('ja');
    expect(t('desk.title')).toBe('受付デスク');
    setLocale('zh');
    expect(t('desk.title')).toBe('接待台');
    expect(t('nonexistent.key')).toBe('nonexistent.key');
    setLocale('ko');
  });

  it('falls back to ko when active locale misses a key', () => {
    const backup = MESSAGES.en.banner.demo;
    delete MESSAGES.en.banner.demo;
    setLocale('en');
    expect(t('banner.demo')).toBe('데모 — 모든 데이터는 샘플입니다');
    MESSAGES.en.banner.demo = backup;
    setLocale('ko');
  });

  it('rejects unknown locale codes', () => {
    setLocale('xx');
    expect(locale.value).toBe('ko');
  });

  it('banner re-renders in English', async () => {
    setLocale('en');
    const w = mount(SampleBanner, { global: { stubs: { RouterLink: true } } });
    expect(w.text()).toContain('Demo');
    setLocale('ko');
  });

  it('mounted component re-renders on locale switch', async () => {
    const w = mount(SampleBanner, { global: { stubs: { RouterLink: true } } });
    expect(w.text()).toContain('샘플');
    setLocale('ja');
    await w.vm.$nextTick();
    expect(w.text()).toContain('サンプル');
  });

  it('tx returns fallback on missing key', () => {
    expect(tx('badges.role.ghost', 'ghost')).toBe('ghost');
    expect(tx('badges.role.buyer', 'x')).toBe('바이어');
  });

  it('t resolves array index paths', () => {
    expect(t('home.roles.desk[0]')).toBe('접수 데스크');
    setLocale('en');
    expect(t('home.roles.desk[0]')).toBe('Reception Desk');
  });

  it('t tolerates non-string input', () => {
    expect(t(undefined)).toBe('');
    expect(t(null)).toBe('');
  });

  it('all locales have identical key structure', () => {
    const keys = (o, pre = '') =>
      Object.entries(o).flatMap(([k, v]) =>
        v && typeof v === 'object' ? keys(v, `${pre}${k}.`) : [`${pre}${k}`]
      );
    const ko = keys(MESSAGES.ko).sort();
    for (const code of ['en', 'ja', 'zh']) {
      expect(keys(MESSAGES[code]).sort()).toEqual(ko);
    }
  });
});

describe('DataTable (TanStack)', () => {
  it('renders header and rows from columns+data', () => {
    const columns = [
      { accessorKey: 'name', header: () => 'Name' },
      { accessorKey: 'status', header: () => 'Status' },
    ];
    const data = [
      { name: 'Kim', status: 'calling' },
      { name: 'Lee', status: 'done' },
    ];
    const w = mount(DataTable, { props: { columns, data } });
    expect(w.findAll('th')).toHaveLength(2);
    expect(w.findAll('tbody tr')).toHaveLength(2);
    expect(w.text()).toContain('Kim');
    expect(w.text()).toContain('done');
  });

  it('re-renders when data changes', async () => {
    const columns = [{ accessorKey: 'name', header: 'Name' }];
    const w = mount(DataTable, { props: { columns, data: [{ name: 'A' }] } });
    await w.setProps({ data: [{ name: 'A' }, { name: 'B' }] });
    expect(w.findAll('tbody tr')).toHaveLength(2);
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

  it('dedupes identical scan within cooldown', async () => {
    const w = mount(ScanWidget);
    const input = w.find('input');
    await input.setValue('same_id_1234567890123456');
    await w.find('button').trigger('click');
    await input.setValue('same_id_1234567890123456');
    await w.find('button').trigger('click');
    expect(w.emitted('scan').length).toBe(1);
  });
});

describe('DeskView', () => {
  beforeEach(() => vi.clearAllMocks());

  it('buyer mode scans via buyer-arrive and shows match info', async () => {
    api.post.mockResolvedValue({
      arrivedAt: '2026-10-29T09:30:00+09:00',
      buyer: { displayName: 'Buyer Alpha' },
      match: { interpreter: { displayName: '김통역' }, seller: { displayName: '셀러A' } },
      call: { status: 'calling' },
    });
    const w = mount(DeskView, { global: { stubs: { ScanWidget: { template: '<div />' } } } });
    await w.findAll('.mode-tabs button')[2].trigger('click');
    w.findComponent({ name: 'ScanWidget' });
    await w.vm.onScan('buyer_public_id_123456789');
    expect(api.post).toHaveBeenCalledWith('/api/scan/buyer-arrive', { qr: 'buyer_public_id_123456789' });
    expect(w.text()).toContain('김통역');
    expect(w.text()).toContain('Buyer Alpha');
  });

  it('shows mode guide line that follows the selected mode', async () => {
    const w = mount(DeskView, { global: { stubs: { ScanWidget: { template: '<div />' } } } });
    expect(w.find('.guide-line').text()).toContain('출근');
    await w.findAll('.mode-tabs button')[2].trigger('click');
    expect(w.find('.guide-line').text()).toContain('바이어');
  });

  it('shows API error message + next-action hint (e.g. MATCH_NOT_FOUND)', async () => {
    api.post.mockRejectedValue(new ApiFail(400, 'MATCH_NOT_FOUND', '사전 매칭 정보가 없습니다.'));
    const w = mount(DeskView, { global: { stubs: { ScanWidget: { template: '<div />' } } } });
    await w.findAll('.mode-tabs button')[2].trigger('click');
    await w.vm.onScan('x');
    await flushPromises();
    expect(w.text()).toContain('사전 매칭 정보가 없습니다.');
    expect(w.find('.error-hint').text()).toContain('매칭');
  });
});

describe('ConsultView', () => {
  beforeEach(() => vi.clearAllMocks());

  it('autofills draft and restores saved memo', async () => {
    api.post.mockResolvedValue({
      draft: {
        callId: 'c1',
        seller: { displayName: '셀러A' },
        buyer: { displayName: 'Buyer Alpha' },
        interpreter: { displayName: '김통역' },
        callStatus: 'consulting',
        saved: { memo: '이전 메모' },
      },
    });
    const w = mount(ConsultView, { global: { stubs: { ScanWidget: { template: '<div />' } } } });
    await w.vm.onScan('seller_pid_1234567890123');
    await flushPromises();
    expect(w.find('input').element.value).toBe('셀러A');
    expect(w.find('textarea').element.value).toBe('이전 메모');
  });

  it('keeps fields empty on CONSULT_NOT_STARTED', async () => {
    api.post.mockRejectedValue(new ApiFail(400, 'CONSULT_NOT_STARTED', '아직 상담이 시작되지 않았습니다.'));
    const w = mount(ConsultView, { global: { stubs: { ScanWidget: { template: '<div />' } } } });
    await w.vm.onScan('seller_pid_1234567890123');
    await flushPromises();
    expect(w.find('form').exists()).toBe(false);
    expect(w.text()).toContain('아직 상담이 시작되지 않았습니다.');
  });
});

describe('BoardView', () => {
  beforeEach(() => vi.clearAllMocks());

  const BOARD = {
    interpreters: [
      { badge: { id: 'i1', displayName: '김통역' }, status: 'in', arrivedAt: '2026-10-29T09:00:00+09:00', isLate: false },
      { badge: { id: 'i2', displayName: '박통역' }, status: 'in', arrivedAt: '2026-10-29T10:30:00+09:00', isLate: true },
      { badge: { id: 'i3', displayName: '이통역' }, status: 'out', arrivedAt: '2026-10-29T09:00:00+09:00', leftAt: '2026-10-29T18:00:00+09:00' },
      { badge: { id: 'i4', displayName: '최통역' }, status: 'absent' },
    ],
    buyers: [
      { badge: { id: 'b1', displayName: 'Buyer Wait' }, arrived: false, match: { interpreter: { id: 'i4', displayName: '최통역' }, slotLabel: 'SLOT 1' } },
      { badge: { id: 'b2', displayName: 'Buyer None' }, arrived: false, match: null },
      { badge: { id: 'b3', displayName: 'Buyer NoInterp' }, arrived: false, match: { interpreter: null, slotLabel: 'SLOT 3' } },
      { badge: { id: 'b4', displayName: 'Buyer In' }, arrived: true, arrivedAt: '2026-10-29T09:30:00+09:00', match: { interpreter: { id: 'i1', displayName: '김통역' }, slotLabel: 'SLOT 2' }, call: { id: 'c1', status: 'calling' } },
    ],
  };

  function mountBoard() {
    api.get.mockResolvedValue(BOARD);
    return mount(BoardView);
  }

  it('classifies interpreters into expected/arrived/late/out columns', async () => {
    const w = mountBoard();
    await flushPromises();
    const col = (k) => w.find(`[data-col="${k}"]`).text();
    expect(col('expected')).toContain('최통역');
    expect(col('arrived')).toContain('김통역');
    expect(col('late')).toContain('박통역');
    expect(col('out')).toContain('이통역');
    expect(col('arrived')).not.toContain('박통역');
  });

  it('buyer queue shows per-state hints and call status', async () => {
    const w = mountBoard();
    await flushPromises();
    const text = w.find('.queue-grid').text();
    expect(text).toContain('Buyer Wait');
    expect(text).toContain('미출근·퇴근'); // interpOut hint
    expect(text).toContain('매칭 없음'); // noMatch hint
    expect(text).toContain('미지정'); // noInterp hint
    expect(text).toContain('Buyer In');
    expect(text).toContain('호출 중'); // call status chip
  });
});

describe('HomeView', () => {
  it('shows 3-step demo guide, start CTA and board role card', () => {
    const w = mount(HomeView, { global: { stubs: { RouterLink: { template: '<a><slot /></a>' } } } });
    expect(w.findAll('.demo-steps li')).toHaveLength(3);
    expect(w.find('.cta').exists()).toBe(true);
    expect(w.text()).toContain('사람 보드');
  });
});
