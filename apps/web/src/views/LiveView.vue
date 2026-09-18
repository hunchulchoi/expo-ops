<script setup>
// EXPOOPSMVP-51: 사람 보드 + 운영 본부 + 호출 모니터 통합 현장 화면
// 상단 숫자 스트립 + 도착→호출→응답→상담→완료 타임라인 + 명단/큐/호출 관리
import { ref, computed, h, onMounted, watch } from 'vue';
import { useRoute } from 'vue-router';
import { api } from '../api.js';
import { useSse } from '../useSse.js';
import { fmtClock } from '../fmt.js';
import { t, tx } from '../i18n.js';
import { avatarImg, personCell } from '../person.js';
import DataTable from '../components/DataTable.vue';

const summary = ref(null);
const board = ref(null);
const calls = ref([]);
const editing = ref(null);
const tab = ref('timeline');
const TABS = [
  ['timeline', 'live.timeline'],
  ['interpreters', 'board.interpreters'],
  ['buyers', 'board.buyers'],
  ['calls', 'ops.callsTitle'],
];
const editForm = ref({});
const message = ref('');

// EXPOOPSMVP-54: ?demo=1 접속 시 서버 자동 시연 플레이어 시작 — 배너 + 일시정지/재개
const route = useRoute();
const demoActive = ref(route.query.demo === '1');
const demoRunning = ref(false);
const demoPending = ref(false);
async function postDemo(path) {
  demoPending.value = true;
  try {
    const r = await api.post(path);
    demoRunning.value = !!r?.running;
  } catch {
    demoRunning.value = false; // DEMO_ENABLED 꺼진 환경 등 — 배너는 paused로 표시
  } finally {
    demoPending.value = false;
  }
}
const toggleDemo = () => !demoPending.value && postDemo(demoRunning.value ? '/api/demo/stop' : '/api/demo/start');
// /live → /live?demo=1 같은 쿼리-only 이동도 트리거 (컴포넌트 재사용 시 mount 재실행 안 됨)
watch(() => route.query.demo, (v) => {
  demoActive.value = v === '1';
  if (demoActive.value && !demoRunning.value && !demoPending.value) postDemo('/api/demo/start');
});

async function load() {
  [summary.value, board.value, calls.value] = await Promise.all([
    api.get('/api/attendance/summary'),
    api.get('/api/board'),
    api.get('/api/calls'),
  ]);
}
onMounted(async () => {
  if (demoActive.value) {
    await postDemo('/api/demo/start');
  } else {
    // 다른 뷰어/DEMO_AUTO로 이미 돌고 있으면 배너·상태 동기화
    try {
      const s = await api.get('/api/demo');
      if (s?.running) {
        demoActive.value = true;
        demoRunning.value = true;
      }
    } catch { /* demo API 없는 구버전 서버 — 무시 */ }
  }
  await load();
});
const { connected, mode: sseMode } = useSse({ 'attendance.updated': load, 'call.updated': load }, load);

// --- 타임라인: 출결 + 바이어 도착 + 호출 전이를 시간순으로 ---
const timeline = computed(() => {
  const ev = [];
  let seq = 0;
  const push = (at, kind, label, late = false, badge = null) => ev.push({ at, kind, label, late, badge, seq: seq++ });
  for (const p of board.value?.interpreters ?? []) {
    if (p.arrivedAt) push(p.arrivedAt, 'arrive', `${nm(p.badge)} ${t('live.ev.arrived')}`, p.isLate, p.badge);
    if (p.leftAt) push(p.leftAt, 'out', `${nm(p.badge)} ${t('live.ev.out')}`, false, p.badge);
  }
  for (const b of board.value?.buyers ?? []) {
    const name = nm(b.badge);
    const interp = b.match?.interpreter ? nm(b.match.interpreter) : '-';
    if (b.arrivedAt) push(b.arrivedAt, 'arrive', `${name} ${t('live.ev.arrived')}`, false, b.badge);
    const c = b.call;
    if (!c) continue;
    const statusLabel = tx(`ops.callStatus.${c.status}`, c.status);
    if (c.status === 'waiting') push(c.createdAt, 'waiting', `${name} ${statusLabel}`, false, b.badge);
    else push(c.createdAt, 'call', `${name} → ${interp} ${t('live.ev.called')}`, false, b.badge);
    if (c.answeredAt) push(c.answeredAt, 'answered', `${name} · ${interp} ${t('live.ev.answered')}`, false, b.badge);
    if (!['waiting', 'calling', 'answered'].includes(c.status)) push(c.updatedAt, c.status, `${name} ${statusLabel}`, false, b.badge);
  }
  // 혼합 타임존(+09:00 seed / Z runtime) 대비 epoch 비교 + 동시각 seq 타이브레이크
  const ts = (e) => Date.parse(e.at) || 0;
  return ev.filter((e) => e.at).sort((a, b) => (ts(a) === ts(b) ? b.seq - a.seq : ts(b) - ts(a)));
});

// --- 바이어 도착 큐 ---
const interpStatus = computed(() => Object.fromEntries((board.value?.interpreters ?? []).map((p) => [p.badge.id, p.status])));
const buyers = computed(() => board.value?.buyers ?? []);
const arrived = computed(() => buyers.value.filter((b) => b.arrived));
const nm = (b) => (b ? `${b.displayName}${b.nameEn ? ` ${b.nameEn}` : ''}` : '');
const matchLine = (b) => (b.match ? [nm(b.match.interpreter), b.match.slotLabel].filter(Boolean).join(' · ') : '');

function buyerHint(b) {
  if (b.arrived) return '';
  if (!b.match) return t('board.noMatch');
  if (!b.match.interpreter) return t('board.noInterp');
  if (interpStatus.value[b.match.interpreter.id] !== 'in') return t('board.interpOut');
  return '';
}

// --- 테이블 ---
const STATUS_CHIP = { waiting: '', calling: 'accent', answered: 'ok', consulting: 'ok', cancelled: 'danger', done: '' };
const chip = (cls, label) => h('span', { class: `chip ${cls}` }, label);
const btn = (label, onClick, cls = '') => h('button', { class: cls, onClick }, label);

const PERSON_STATUS = {
  absent: () => chip('', t('ops.stats.absent')),
  in: () => chip('ok', t('ops.checkin')),
  out: () => chip('', t('ops.checkout')),
};

const attendanceCols = [
  {
    id: 'name',
    accessorFn: (p) => p.badge?.displayName,
    header: () => t('ops.cols.name'),
    meta: { labelKey: 'ops.cols.name' },
    enableHiding: false,
    cell: ({ row }) => personCell(row.original.badge),
  },
  {
    id: 'time', accessorFn: (p) => p.arrivedAt ?? '', header: () => t('ops.cols.time'), meta: { tdClass: 'mono', labelKey: 'ops.cols.time' },
    cell: ({ row }) => {
      const p = row.original;
      const inT = p.arrivedAt ? fmtClock(p.arrivedAt) : '-';
      return p.leftAt ? `${inT} → ${fmtClock(p.leftAt)}` : inT;
    },
  },
  { id: 'late', accessorFn: (p) => (p.isLate ? 1 : 0), header: () => t('ops.late'), meta: { labelKey: 'ops.late' }, cell: ({ row }) => (row.original.isLate ? chip('danger', t('ops.late')) : '') },
  { id: 'status', accessorKey: 'status', header: () => t('ops.cols.status'), meta: { labelKey: 'ops.cols.status' }, cell: ({ row }) => PERSON_STATUS[row.original.status]?.(row.original) },
  {
    id: 'actions', header: () => t('ops.cols.corrected'), enableSorting: false, enableHiding: false, enableGlobalFilter: false, meta: { labelKey: 'ops.cols.corrected' },
    cell: ({ row }) => [
      row.original.corrected ? chip('', t('ops.corrected')) : null,
      row.original.recordId ? btn(t('ops.edit'), () => openEdit(row.original)) : null,
    ].filter(Boolean),
  },
];

const callCols = [
  {
    id: 'buyer', accessorFn: (c) => c.buyer?.displayName, header: () => t('ops.callCols.buyer'), meta: { labelKey: 'ops.callCols.buyer' },
    cell: ({ row }) => personCell(row.original.buyer),
  },
  {
    id: 'interpreter', accessorFn: (c) => c.interpreter?.displayName, header: () => t('ops.callCols.interpreter'), meta: { labelKey: 'ops.callCols.interpreter' },
    cell: ({ row }) => personCell(row.original.interpreter),
  },
  { accessorKey: 'slotLabel', header: () => t('ops.callCols.slot'), meta: { tdClass: 'mono', labelKey: 'ops.callCols.slot' }, cell: ({ getValue }) => getValue() ?? '-' },
  {
    accessorKey: 'status', header: () => t('ops.callCols.status'), meta: { labelKey: 'ops.callCols.status' },
    cell: ({ getValue }) => chip(STATUS_CHIP[getValue()] ?? '', tx(`ops.callStatus.${getValue()}`, getValue())),
  },
  {
    id: 'actions', header: '', enableSorting: false, enableHiding: false, enableGlobalFilter: false,
    cell: ({ row }) =>
      ['waiting', 'calling', 'answered'].includes(row.original.status)
        ? btn(t('ops.cancel'), () => cancelCall(row.original), 'danger')
        : '',
  },
];

// EXPOOPSMVP-52: 바이어 도착 큐도 표로 — 도착/매칭/상태 정렬·필터 가능
const queueCols = [
  { id: 'buyer', accessorFn: (b) => b.badge?.displayName, header: () => t('ops.callCols.buyer'), meta: { labelKey: 'ops.callCols.buyer' }, enableHiding: false, cell: ({ row }) => personCell(row.original.badge) },
  {
    id: 'match', accessorFn: (b) => matchLine(b), header: () => t('desk.interpreter'), meta: { labelKey: 'desk.interpreter' },
    cell: ({ row }) =>
      h('div', { class: 'table-person' }, [
        avatarImg(row.original.match?.interpreter),
        h('span', matchLine(row.original) || '—'),
      ]),
  },
  {
    // 필터가 표시 문자열에 맞게 동작하도록 accessor에 힌트 텍스트도 포함
    id: 'qstatus', accessorFn: (b) => (b.arrived ? (b.call?.status ?? 'arrived') : (buyerHint(b) || 'waiting')), header: () => t('ops.callCols.status'), meta: { labelKey: 'ops.callCols.status' },
    cell: ({ row }) => {
      const b = row.original;
      if (!b.arrived) {
        const hint = buyerHint(b);
        return hint ? chip('danger', hint) : chip('', t('board.waiting'));
      }
      return b.call
        ? chip(STATUS_CHIP[b.call.status] ?? '', tx(`ops.callStatus.${b.call.status}`, b.call.status))
        : chip('ok', t('board.arrivedMark'));
    },
  },
];

async function cancelCall(c) {
  try {
    await api.post(`/api/calls/${c.id}/transition`, { to: 'cancelled' });
    message.value = 'ops.callCancelled';
    await load();
  } catch (e) {
    message.value = e.message;
  }
}

function openEdit(person) {
  const rec = summary.value.records.find((r) => r.id === person.recordId);
  if (!rec) {
    message.value = 'errors.NOT_FOUND';
    return;
  }
  editing.value = rec;
  editForm.value = { scannedAt: rec.scannedAt, isLate: rec.isLate, note: rec.note ?? '' };
}

async function saveEdit() {
  await api.patch(`/api/attendance/${editing.value.id}`, {
    scannedAt: editForm.value.scannedAt,
    isLate: editForm.value.isLate,
    note: editForm.value.note,
  });
  message.value = 'ops.recordFixed';
  editing.value = null;
  await load();
}
</script>

<template>
  <main class="page">
    <h1>
      {{ t('live.title') }}
      <span class="live-dot" :class="{ on: connected, poll: sseMode === 'polling' }">
        {{ connected ? t('ops.live') : sseMode === 'polling' ? t('ops.polling') : t('ops.connecting') }}
      </span>
    </h1>

    <div v-if="summary" class="stat-row">
      <div class="stat ok"><b>{{ summary.checkedIn }}</b><span>{{ t('ops.stats.checkedIn') }}</span></div>
      <div class="stat warn"><b>{{ summary.late }}</b><span>{{ t('ops.stats.late') }}</span></div>
      <div class="stat"><b>{{ summary.checkedOut }}</b><span>{{ t('ops.stats.checkedOut') }}</span></div>
      <div class="stat amber"><b>{{ summary.absent }}</b><span>{{ t('ops.stats.absent') }}</span></div>
      <div class="stat accent"><b>{{ arrived.length }}/{{ buyers.length }}</b><span>{{ t('live.buyerArrivals') }}</span></div>
    </div>
    <p v-if="message" class="ok">{{ tx(message, message) }}</p>

    <div v-if="demoActive" class="demo-live-banner">
      <span>{{ demoRunning ? t('live.demo.playing') : t('live.demo.paused') }}</span>
      <button :disabled="demoPending" @click="toggleDemo">{{ demoRunning ? t('live.demo.pause') : t('live.demo.resume') }}</button>
    </div>

    <div class="mode-tabs live-tabs">
      <button v-for="[k, label] in TABS" :key="k" :class="{ active: tab === k }" @click="tab = k">{{ t(label) }}</button>
    </div>

    <template v-if="tab === 'timeline'">
      <ol class="timeline">
        <li v-for="(e, i) in timeline" :key="i" :data-kind="e.kind">
          <span class="tl-time mono">{{ fmtClock(e.at) }}</span>
          <span class="tl-dot"></span>
          <span class="tl-label"><img v-if="e.badge?.avatarUrl" :src="e.badge.avatarUrl" :alt="e.badge.displayName" class="avatar-xs" />{{ e.label }}<em v-if="e.late" class="chip danger">{{ t('ops.late') }}</em></span>
        </li>
        <li v-if="board && !timeline.length" class="muted">{{ t('board.empty') }}</li>
      </ol>
    </template>

    <DataTable v-else-if="tab === 'interpreters' && board" :data="board.interpreters" :columns="attendanceCols" />
    <DataTable v-else-if="tab === 'buyers' && board" :data="buyers" :columns="queueCols" :empty-text="t('board.empty')" />
    <template v-else-if="tab === 'calls'">
      <DataTable v-if="calls.length" :data="calls" :columns="callCols" />
      <p v-else class="muted">{{ t('ops.noCalls') }}</p>
    </template>

    <div v-if="editing" class="modal" @click.self="editing = null">
      <div class="modal-box">
        <h3 class="table-person"><img v-if="editing.badge?.avatarUrl" :src="editing.badge.avatarUrl" :alt="editing.badge.displayName" class="avatar-sm" />{{ t('ops.editTitle') }} — {{ editing.badge?.displayName }}<span v-if="editing.badge?.nameEn" class="person-en"> {{ editing.badge.nameEn }}</span></h3>
        <label>{{ t('ops.scanTime') }} <input v-model="editForm.scannedAt" /></label>
        <label><input type="checkbox" v-model="editForm.isLate" /> {{ t('ops.late') }}</label>
        <label>{{ t('ops.memo') }} <input v-model="editForm.note" /></label>
        <div class="modal-actions">
          <button class="primary" @click="saveEdit">{{ t('ops.save') }}</button>
          <button @click="editing = null">{{ t('ops.cancel') }}</button>
        </div>
      </div>
    </div>
  </main>
</template>
