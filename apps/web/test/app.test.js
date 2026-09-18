// EXPOOPSMVP-13/15/16: 역할 라우팅, 수동 입력, 샘플 고지
// 리뷰 반영: 뷰 동작·에러 표시 테스트 추가
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { mount, flushPromises } from '@vue/test-utils';
import { routes } from '../src/router.js';
import SampleBanner from '../src/components/SampleBanner.vue';
import AppHeader from '../src/components/AppHeader.vue';
import ScanWidget from '../src/components/ScanWidget.vue';
import ScanView from '../src/views/ScanView.vue';
import LiveView from '../src/views/LiveView.vue';
import HomeView from '../src/views/HomeView.vue';
import AdminBadgesView from '../src/views/AdminBadgesView.vue';
import InterpreterView from '../src/views/InterpreterView.vue';
import DataTable from '../src/components/DataTable.vue';

const { mockRouteQuery } = vi.hoisted(() => ({ mockRouteQuery: { value: {} } }));
vi.mock('vue-router', async (orig) => ({
  ...(await orig()),
  useRoute: () => ({ query: mockRouteQuery.value }),
}));

vi.mock('qrcode', () => ({ default: { toDataURL: vi.fn().mockResolvedValue('data:image/mock') } }));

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
    for (const p of ['/', '/scan', '/live', '/interpreter', '/admin/badges']) {
      expect(paths).toContain(p);
    }
  });

  it('redirects pre-merge routes to merged views', () => {
    const redir = Object.fromEntries(routes.filter((r) => r.redirect).map((r) => [r.path, r.redirect]));
    expect(redir['/desk']).toBe('/scan');
    expect(redir['/consult'].path).toBe('/scan');
    expect(redir['/consult'].query.mode).toBe('seller');
    expect(redir['/board']).toBe('/live');
    expect(redir['/ops']).toBe('/live');
    expect(redir['/monitor']).toBe('/live');
  });

  it('resolves /consult to /scan with seller mode via real router', async () => {
    const { createRouter, createMemoryHistory } = await import('vue-router');
    const r = createRouter({ history: createMemoryHistory(), routes });
    await r.push('/consult');
    expect(r.currentRoute.value.path).toBe('/scan');
    expect(r.currentRoute.value.query.mode).toBe('seller');
    await r.push('/ops');
    expect(r.currentRoute.value.path).toBe('/live');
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
    for (const label of ['스캔', '현장 화면', '통역사', '명찰 관리']) {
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
    expect(w.text()).toContain('Live Floor');
  });
});

describe('i18n', () => {
  it('switches ko/en/ja/zh and falls back to ko', () => {
    setLocale('ko');
    expect(t('live.title')).toBe('현장 화면');
    setLocale('en');
    expect(t('live.title')).toBe('Live Floor');
    setLocale('ja');
    expect(t('live.title')).toBe('現場画面');
    setLocale('zh');
    expect(t('live.title')).toBe('现场画面');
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
    expect(t('home.roles.scan[0]')).toBe('스캔');
    setLocale('en');
    expect(t('home.roles.scan[0]')).toBe('Scan');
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

  const COLS2 = [
    { accessorKey: 'name', header: 'Name' },
    { accessorKey: 'status', header: 'Status' },
  ];
  const ROWS = [
    { name: 'Beta', status: 'calling' },
    { name: 'Alpha', status: 'done' },
    { name: 'Gamma', status: 'waiting' },
  ];

  it('sorts asc/desc on header click', async () => {
    const w = mount(DataTable, { props: { columns: COLS2, data: ROWS } });
    const th = w.find('th');
    await th.trigger('click');
    expect(w.findAll('tbody td')[0].text()).toBe('Alpha');
    await th.trigger('click');
    expect(w.findAll('tbody td')[0].text()).toBe('Gamma');
    expect(w.find('.dt-sort').exists()).toBe(true);
    // 3회차 클릭은 정렬 해제 → 원래 순서
    await th.trigger('click');
    expect(w.findAll('tbody td')[0].text()).toBe('Beta');
  });

  it('filters via accessorFn columns (첫 행 undefined도 검색됨)', async () => {
    const columns = [
      { id: 'name', accessorFn: (r) => r.name, header: 'Name' },
      { id: 'extra', accessorFn: (r) => r.extra, header: 'Extra' },
      { id: 'actions', header: '', enableGlobalFilter: false, cell: () => '' },
    ];
    const data = [
      { name: 'Beta', extra: undefined },
      { name: 'Alpha', extra: 'needle' },
    ];
    const w = mount(DataTable, { props: { columns, data } });
    await w.find('input.dt-filter').setValue('needle');
    expect(w.findAll('tbody tr')).toHaveLength(1);
    expect(w.text()).toContain('Alpha');
  });

  it('filter=false hides the filter input', () => {
    const w = mount(DataTable, { props: { columns: COLS2, data: ROWS, filter: false } });
    expect(w.find('input.dt-filter').exists()).toBe(false);
  });

  it('global filter narrows rows', async () => {
    const w = mount(DataTable, { props: { columns: COLS2, data: ROWS } });
    await w.find('input.dt-filter').setValue('alp');
    expect(w.findAll('tbody tr')).toHaveLength(1);
    expect(w.text()).toContain('Alpha');
    await w.find('input.dt-filter').setValue('zzz');
    expect(w.find('.dt-empty').exists()).toBe(true);
  });

  it('column visibility toggle hides/shows a column', async () => {
    const w = mount(DataTable, { props: { columns: COLS2, data: ROWS } });
    await w.find('.dt-colvis > button').trigger('click');
    const boxes = w.findAll('.dt-colmenu input[type="checkbox"]');
    expect(boxes).toHaveLength(2);
    await boxes[1].setValue(false); // Status 숨김
    expect(w.findAll('th')).toHaveLength(1);
    expect(w.findAll('tbody tr')[0].findAll('td')).toHaveLength(1);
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

describe('ScanView', () => {
  beforeEach(() => vi.clearAllMocks());
  const mountScan = () => mount(ScanView, { global: { stubs: { ScanWidget: { template: '<div />' } } } });

  it('buyer mode scans via buyer-arrive and shows match info', async () => {
    api.post.mockResolvedValue({
      arrivedAt: '2026-10-29T09:30:00+09:00',
      buyer: { displayName: 'Buyer Alpha' },
      match: { interpreter: { displayName: '김통역' }, seller: { displayName: '셀러A' } },
      call: { status: 'calling' },
    });
    const w = mountScan();
    await w.findAll('.mode-tabs button')[2].trigger('click');
    w.findComponent({ name: 'ScanWidget' });
    await w.vm.onScan('buyer_public_id_123456789');
    expect(api.post).toHaveBeenCalledWith('/api/scan/buyer-arrive', { qr: 'buyer_public_id_123456789' });
    expect(w.text()).toContain('김통역');
    expect(w.text()).toContain('Buyer Alpha');
  });

  it('initial mode follows ?mode= query (legacy /consult link)', async () => {
    mockRouteQuery.value = { mode: 'seller' };
    const w = mountScan();
    expect(w.find('.mode-tabs .active').text()).toContain('셀러');
    mockRouteQuery.value = { mode: 'bogus' };
    const w2 = mountScan();
    expect(w2.find('.mode-tabs .active').text()).toContain('출근');
    mockRouteQuery.value = {};
  });

  it('shows mode guide line that follows the selected mode', async () => {
    const w = mountScan();
    expect(w.find('.guide-line').text()).toContain('출근');
    await w.findAll('.mode-tabs button')[2].trigger('click');
    expect(w.find('.guide-line').text()).toContain('바이어');
    await w.findAll('.mode-tabs button')[3].trigger('click');
    expect(w.find('.guide-line').text()).toContain('셀러');
  });

  it('shows API error message + next-action hint (e.g. MATCH_NOT_FOUND)', async () => {
    api.post.mockRejectedValue(new ApiFail(400, 'MATCH_NOT_FOUND', '사전 매칭 정보가 없습니다.'));
    const w = mountScan();
    await w.findAll('.mode-tabs button')[2].trigger('click');
    await w.vm.onScan('x');
    await flushPromises();
    expect(w.text()).toContain('사전 매칭 정보가 없습니다.');
    expect(w.find('.error-hint').text()).toContain('매칭');
  });

  it('seller mode autofills draft and restores saved memo', async () => {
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
    const w = mountScan();
    await w.findAll('.mode-tabs button')[3].trigger('click');
    await w.vm.onScan('seller_pid_1234567890123');
    await flushPromises();
    expect(api.post).toHaveBeenCalledWith('/api/scan/seller', { qr: 'seller_pid_1234567890123' });
    expect(w.find('input').element.value).toBe('셀러A');
    expect(w.find('textarea').element.value).toBe('이전 메모');
  });

  it('seller mode keeps fields empty on CONSULT_NOT_STARTED', async () => {
    api.post.mockRejectedValue(new ApiFail(400, 'CONSULT_NOT_STARTED', '아직 상담이 시작되지 않았습니다.'));
    const w = mountScan();
    await w.findAll('.mode-tabs button')[3].trigger('click');
    await w.vm.onScan('seller_pid_1234567890123');
    await flushPromises();
    expect(w.find('form').exists()).toBe(false);
    expect(w.text()).toContain('아직 상담이 시작되지 않았습니다.');
  });
});

describe('LiveView', () => {
  beforeEach(() => vi.clearAllMocks());

  const SUMMARY = {
    checkedIn: 3, late: 1, checkedOut: 1, absent: 1, total: 5,
    records: [{ id: 'r1', badge: { id: 'i1', displayName: '김통역' }, scannedAt: '2026-10-29T09:00:00+09:00', isLate: false, note: '' }],
  };
  const BOARD = {
    interpreters: [
      { badge: { id: 'i1', displayName: '김통역', nameEn: 'Grace Kim', avatarUrl: '/avatars/interp-0.jpg' }, status: 'in', arrivedAt: '2026-10-29T09:00:00+09:00', isLate: false, recordId: 'r1' },
      { badge: { id: 'i2', displayName: '박통역' }, status: 'in', arrivedAt: '2026-10-29T10:30:00+09:00', isLate: true },
      { badge: { id: 'i3', displayName: '이통역' }, status: 'out', arrivedAt: '2026-10-29T09:00:00+09:00', leftAt: '2026-10-29T18:00:00+09:00' },
      { badge: { id: 'i4', displayName: '최통역' }, status: 'absent' },
      // Z 타임존 = 09:40 KST — Buyer Fast 콜 이벤트들과 동일 시각
      { badge: { id: 'i5', displayName: '한통역' }, status: 'in', arrivedAt: '2026-10-29T00:40:00.000Z', isLate: false },
    ],
    buyers: [
      { badge: { id: 'b1', displayName: 'Buyer Wait' }, arrived: false, match: { interpreter: { id: 'i4', displayName: '최통역' }, slotLabel: 'SLOT 1' } },
      { badge: { id: 'b2', displayName: 'Buyer None' }, arrived: false, match: null },
      { badge: { id: 'b3', displayName: 'Buyer NoInterp' }, arrived: false, match: { interpreter: null, slotLabel: 'SLOT 3' } },
      { badge: { id: 'b4', displayName: 'Buyer In' }, arrived: true, arrivedAt: '2026-10-29T09:30:00+09:00', match: { interpreter: { id: 'i1', displayName: '김통역' }, slotLabel: 'SLOT 2' }, call: { id: 'c1', status: 'calling', createdAt: '2026-10-29T09:30:00+09:00', updatedAt: '2026-10-29T09:30:00+09:00' } },
      { badge: { id: 'b5', displayName: 'Buyer Done' }, arrived: true, arrivedAt: '2026-10-29T09:10:00+09:00', match: { interpreter: { id: 'i1', displayName: '김통역' }, slotLabel: 'SLOT 4' }, call: { id: 'c2', status: 'consulting', createdAt: '2026-10-29T09:10:00+09:00', answeredAt: '2026-10-29T09:15:00+09:00', updatedAt: '2026-10-29T09:20:00+09:00' } },
      { badge: { id: 'b6', displayName: 'Buyer Hold' }, arrived: true, arrivedAt: '2026-10-29T09:25:00+09:00', match: { interpreter: { id: 'i4', displayName: '최통역' }, slotLabel: 'SLOT 5' }, call: { id: 'c3', status: 'waiting', createdAt: '2026-10-29T09:25:00+09:00', updatedAt: '2026-10-29T09:25:00+09:00' } },
      { badge: { id: 'b7', displayName: 'Buyer Fast' }, arrived: true, arrivedAt: '2026-10-29T09:05:00+09:00', match: { interpreter: { id: 'i1', displayName: '김통역' }, slotLabel: 'SLOT 6' }, call: { id: 'c4', status: 'consulting', createdAt: '2026-10-29T09:40:00+09:00', answeredAt: '2026-10-29T09:40:00+09:00', updatedAt: '2026-10-29T09:40:00+09:00' } },
      { badge: { id: 'b8', displayName: 'Buyer Cancel' }, arrived: true, arrivedAt: '2026-10-29T09:00:00+09:00', match: { interpreter: { id: 'i2', displayName: '박통역' }, slotLabel: 'SLOT 7' }, call: { id: 'c5', status: 'cancelled', createdAt: '2026-10-29T09:12:00+09:00', updatedAt: '2026-10-29T09:45:00+09:00' } },
      { badge: { id: 'b9', displayName: 'Buyer Closed' }, arrived: true, arrivedAt: '2026-10-29T09:00:00+09:00', match: { interpreter: { id: 'i1', displayName: '김통역' }, slotLabel: 'SLOT 8' }, call: { id: 'c6', status: 'done', createdAt: '2026-10-29T09:00:00+09:00', answeredAt: '2026-10-29T09:05:00+09:00', updatedAt: '2026-10-29T10:00:00+09:00' } },
    ],
  };
  const CALLS = [
    { id: 'c1', buyer: { displayName: 'Buyer In' }, interpreter: { displayName: '김통역' }, slotLabel: 'SLOT 2', status: 'calling' },
    { id: 'c2', buyer: { displayName: 'Buyer Done' }, interpreter: { displayName: '김통역' }, slotLabel: 'SLOT 4', status: 'consulting' },
  ];

  function mountLive() {
    api.get.mockImplementation((url) =>
      Promise.resolve({ '/api/attendance/summary': SUMMARY, '/api/board': BOARD, '/api/calls': CALLS }[url])
    );
    return mount(LiveView);
  }

  it('renders stat strip, timeline and interpreter name table', async () => {
    const w = mountLive();
    await flushPromises();
    expect(w.find('.stat-row').text()).toContain('3');
    const tl = w.find('.timeline').text();
    expect(tl).toContain('김통역 Grace Kim 도착');
    expect(tl).toContain('이통역 퇴근');
    expect(tl).toContain('Buyer In → 김통역 호출');
    expect(tl).toContain('상담 중');
    // 중간 상태: 응답 이벤트도 노출
    expect(tl).toContain('Buyer Done · 김통역 응답');
    // waiting 호출은 '호출'이 아니라 상태 이벤트만
    expect(tl).toContain('Buyer Hold 대기');
    expect(tl).not.toContain('Buyer Hold → 최통역 호출');
    // updatedAt === createdAt 인 진행중 콜도 상태 이벤트를 누락하지 않음
    expect(tl).toContain('Buyer Fast 상담 중');
    // 종결 상태 라벨
    expect(tl).toContain('Buyer Cancel 취소');
    expect(tl).toContain('Buyer Closed 완료');
    expect(tl).toContain('Buyer Closed · 김통역 응답');
    // 최신 이벤트가 위로
    const items = w.findAll('.timeline li .tl-label').map((x) => x.text());
    expect(items[0]).toContain('이통역 퇴근');
    // 같은 시각 이벤트는 늦게 발생한 것(상태 전이)이 위로
    const fastIdx = items.findIndex((x) => x.includes('Buyer Fast'));
    expect(items[fastIdx]).toContain('상담 중');
    expect(items[fastIdx + 1]).toContain('응답');
    expect(items[fastIdx + 2]).toContain('호출');
    // Z vs +09:00 혼합도 epoch 순 정렬 — 같은 순간이면 먼저 push된 도착이 상태 전이 뒤
    expect(items[fastIdx + 3]).toContain('한통역 도착');
    // 타임라인 사람 이벤트에 아바타
    expect(w.find('.timeline .tl-label img.avatar-xs').exists()).toBe(true);
    // 기본 탭은 타임라인 — 명단은 탭 전환 후
    expect(w.find('table').exists()).toBe(false);
    await w.findAll('.live-tabs button')[1].trigger('click');
    const tbl = w.find('table');
    expect(tbl.text()).toContain('최통역');
    // avatarUrl 있는 사람은 이름 옆에 아바타, 없으면 텍스트만
    const cells = tbl.findAll('.table-person');
    expect(cells[0].find('img.avatar-xs').exists()).toBe(true);
    expect(cells[1].find('img.avatar-xs').exists()).toBe(false);
    // nameEn 있으면 한글 이름 옆에 영문명
    expect(cells[0].find('.person-en').text()).toBe('Grace Kim');
    expect(cells[1].find('.person-en').exists()).toBe(false);
  });

  it('tabs switch sections — default timeline, tables hidden until tab picked', async () => {
    const w = mountLive();
    await flushPromises();
    const btns = w.findAll('.live-tabs button');
    expect(btns).toHaveLength(4);
    expect(btns[0].classes()).toContain('active');
    await btns[2].trigger('click');
    expect(w.find('table.data-table').exists()).toBe(true);
    expect(w.find('.timeline').exists()).toBe(false);
    expect(btns[2].classes()).toContain('active');
  });

  it('buyer queue table shows per-state hints and call status', async () => {
    const w = mountLive();
    await flushPromises();
    await w.findAll('.live-tabs button')[2].trigger('click');
    const queue = w.find('table.data-table');
    const text = queue.text();
    expect(text).toContain('Buyer Wait');
    expect(text).toContain('미출근·퇴근'); // interpOut hint
    expect(text).toContain('매칭 없음'); // noMatch hint
    expect(text).toContain('미지정'); // noInterp hint
    expect(text).toContain('Buyer In');
    expect(text).toContain('호출 중'); // call status chip
    // 9 buyers 전부 행으로
    expect(queue.findAll('tbody tr')).toHaveLength(9);
  });

  it('call cancel action posts transition', async () => {
    const w = mountLive();
    await flushPromises();
    await w.findAll('.live-tabs button')[3].trigger('click');
    api.post.mockResolvedValue({});
    const callsTbl = w.find('table.data-table');
    await callsTbl.find('button.danger').trigger('click');
    await flushPromises();
    expect(api.post).toHaveBeenCalledWith('/api/calls/c1/transition', { to: 'cancelled' });
  });

  it('?demo=1 starts server demo player and shows pause banner', async () => {
    mockRouteQuery.value = { demo: '1' };
    try {
      api.post.mockResolvedValue({ running: true });
      const w = mountLive();
      await flushPromises();
      expect(api.post).toHaveBeenCalledWith('/api/demo/start');
      const banner = w.find('.demo-live-banner');
      expect(banner.exists()).toBe(true);
      expect(banner.text()).toContain('자동 시연 중');
      api.post.mockResolvedValue({ running: false });
      await banner.find('button').trigger('click');
      await flushPromises();
      expect(api.post).toHaveBeenCalledWith('/api/demo/stop');
      expect(banner.text()).toContain('일시정지');
    } finally {
      mockRouteQuery.value = {};
    }
  });

  it('demo start fails (DEMO_DISABLED) → banner shows paused, no crash', async () => {
    mockRouteQuery.value = { demo: '1' };
    try {
      api.post.mockRejectedValue(new ApiFail(403, 'DEMO_DISABLED', 'disabled'));
      const w = mountLive();
      await flushPromises();
      const banner = w.find('.demo-live-banner');
      expect(banner.exists()).toBe(true);
      expect(banner.text()).toContain('일시정지');
    } finally {
      mockRouteQuery.value = {};
    }
  });

  it('no demo flag → no autoplay call, no banner', async () => {
    const w = mountLive();
    await flushPromises();
    expect(api.post).not.toHaveBeenCalledWith('/api/demo/start');
    expect(w.find('.demo-live-banner').exists()).toBe(false);
  });

  it('no flag but server already running (DEMO_AUTO/other viewer) → banner synced to playing', async () => {
    api.get.mockImplementation((url) =>
      Promise.resolve(
        { '/api/attendance/summary': SUMMARY, '/api/board': BOARD, '/api/calls': CALLS, '/api/demo': { running: true } }[url]
      )
    );
    const w = mount(LiveView);
    await flushPromises();
    expect(api.post).not.toHaveBeenCalledWith('/api/demo/start'); // 플래그 없으면 시작 요청 안 함
    expect(w.find('.demo-live-banner').text()).toContain('자동 시연 중');
  });

  it('interpreter edit opens modal and patches the record', async () => {
    const w = mountLive();
    await flushPromises();
    await w.findAll('.live-tabs button')[1].trigger('click'); // 통역사 명단 탭
    const tbl = w.find('table.data-table');
    await tbl.find('tbody button').trigger('click'); // 정정
    expect(w.find('.modal').exists()).toBe(true);
    expect(w.find('.modal').text()).toContain('김통역');
    api.patch.mockResolvedValue({});
    await w.find('.modal .primary').trigger('click');
    await flushPromises();
    expect(api.patch).toHaveBeenCalledWith('/api/attendance/r1', expect.objectContaining({ scannedAt: '2026-10-29T09:00:00+09:00' }));
  });
});

describe('HomeView', () => {
  it('shows 3-step demo guide, start CTA and merged role cards', () => {
    const w = mount(HomeView, { global: { stubs: { RouterLink: { template: '<a><slot /></a>' } } } });
    expect(w.findAll('.demo-steps li')).toHaveLength(3);
    expect(w.find('.cta').exists()).toBe(true);
    expect(w.text()).toContain('현장 화면');
    expect(w.findAll('.role-card')).toHaveLength(4);
  });
});

describe('InterpreterView', () => {
  beforeEach(() => vi.clearAllMocks());

  it('person picker buttons select interpreter and show guide + calls', async () => {
    api.get.mockImplementation((url) =>
      Promise.resolve(
        url.startsWith('/api/badges')
          ? [
              { id: 'i1', role: 'interpreter', displayName: '김통역', nameEn: 'Grace Kim', orgName: '통역팀', avatarUrl: '/avatars/interp-0.jpg' },
              { id: 'i2', role: 'interpreter', displayName: '박통역' },
            ]
          : [
              { id: 'c1', buyer: { displayName: 'Buyer In' }, interpreter: { id: 'i1', displayName: '김통역' }, slotLabel: 'SLOT 2', status: 'calling' },
              { id: 'c2', buyer: { displayName: 'Buyer X' }, interpreter: { id: 'i2', displayName: '박통역' }, status: 'consulting' },
            ]
      )
    );
    const w = mount(InterpreterView);
    await flushPromises();
    // 가이드 문구 + 버튼 피커 (셀렉트 아님)
    expect(w.text()).toContain('본인 이름을 누르세요');
    expect(w.find('select').exists()).toBe(false);
    const picks = w.findAll('.interp-pick');
    expect(picks).toHaveLength(2);
    expect(picks[0].find('img.avatar-md').exists()).toBe(true);
    expect(picks[0].text()).toContain('Grace Kim');
    // 선택 전에는 카드 없음, 클릭 후 본인 호출만
    expect(w.findAll('.result-card')).toHaveLength(0);
    await picks[0].trigger('click');
    expect(picks[0].classes()).toContain('active');
    const cards = w.findAll('.result-card');
    expect(cards).toHaveLength(1);
    expect(cards[0].text()).toContain('Buyer In');
    // 응답 버튼 → answer API
    api.post.mockResolvedValue({});
    await cards[0].find('button.primary').trigger('click');
    await flushPromises();
    expect(api.post).toHaveBeenCalledWith('/api/calls/c1/answer');
  });
});

describe('AdminBadgesView', () => {
  beforeEach(() => vi.clearAllMocks());

  it('renders management table + print badge grid', async () => {
    api.get.mockResolvedValue([
      { id: 'x1', publicId: 'pub_1', role: 'interpreter', displayName: '김통역', orgName: '통역팀', active: true, qrPayload: 'a' },
      { id: 'x2', publicId: 'pub_2', role: 'seller', displayName: '셀러A', orgName: null, active: false, qrPayload: 'b' },
    ]);
    const w = mount(AdminBadgesView);
    await flushPromises();
    const tbl = w.find('table.data-table');
    expect(tbl.text()).toContain('김통역');
    expect(tbl.text()).toContain('통역사');
    expect(tbl.text()).toContain('pub_1');
    expect(tbl.findAll('tbody tr')).toHaveLength(2);
    expect(w.findAll('.badge-card')).toHaveLength(2);
  });
});
