<script setup>
import { ref, h, onMounted } from 'vue';
import { api } from '../api.js';
import { useSse } from '../useSse.js';
import { fmtClock } from '../fmt.js';
import { t, tx } from '../i18n.js';
import DataTable from '../components/DataTable.vue';

const summary = ref(null);
const board = ref(null);
const calls = ref([]);
const editing = ref(null);
const editForm = ref({});
const message = ref('');

async function load() {
  [summary.value, board.value, calls.value] = await Promise.all([
    api.get('/api/attendance/summary'),
    api.get('/api/board'),
    api.get('/api/calls'),
  ]);
}
onMounted(load);
const { connected, mode: sseMode } = useSse({ 'attendance.updated': load, 'call.updated': load }, load);

const STATUS_CHIP = { waiting: '', calling: 'accent', answered: 'ok', consulting: 'ok', cancelled: 'danger', done: '' };
const chip = (cls, label) => h('span', { class: `chip ${cls}` }, label);
const btn = (label, onClick, cls = '') => h('button', { class: cls, onClick }, label);

const PERSON_STATUS = {
  absent: () => chip('', t('ops.stats.absent')),
  in: () => chip('ok', t('ops.checkin')),
  out: () => chip('', t('ops.checkout')),
};

const attendanceCols = [
  { accessorFn: (p) => p.badge?.displayName, header: () => t('ops.cols.name') },
  {
    id: 'time', header: () => t('ops.cols.time'), meta: { tdClass: 'mono' },
    cell: ({ row }) => {
      const p = row.original;
      const inT = p.arrivedAt ? fmtClock(p.arrivedAt) : '-';
      return p.leftAt ? `${inT} → ${fmtClock(p.leftAt)}` : inT;
    },
  },
  { id: 'late', header: () => t('ops.late'), cell: ({ row }) => (row.original.isLate ? chip('danger', t('ops.late')) : '') },
  { id: 'status', header: () => t('ops.cols.status'), cell: ({ row }) => PERSON_STATUS[row.original.status]?.(row.original) },
  {
    id: 'actions', header: () => t('ops.cols.corrected'),
    cell: ({ row }) => [
      row.original.corrected ? chip('', t('ops.corrected')) : '',
      row.original.recordId ? btn(t('ops.edit'), () => openEdit(row.original)) : '',
    ],
  },
];

const callCols = [
  { accessorFn: (c) => c.buyer?.displayName, header: () => t('ops.callCols.buyer') },
  { accessorFn: (c) => c.interpreter?.displayName, header: () => t('ops.callCols.interpreter') },
  { accessorKey: 'slotLabel', header: () => t('ops.callCols.slot'), meta: { tdClass: 'mono' }, cell: ({ getValue }) => getValue() ?? '-' },
  {
    accessorKey: 'status', header: () => t('ops.callCols.status'),
    cell: ({ getValue }) => chip(STATUS_CHIP[getValue()] ?? '', tx(`ops.callStatus.${getValue()}`, getValue())),
  },
  {
    id: 'actions', header: '',
    cell: ({ row }) =>
      ['waiting', 'calling', 'answered'].includes(row.original.status)
        ? btn(t('ops.cancel'), () => cancelCall(row.original), 'danger')
        : '',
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
      {{ t('ops.title') }}
      <span class="live-dot" :class="{ on: connected, poll: sseMode === 'polling' }">
        {{ connected ? t('ops.live') : sseMode === 'polling' ? t('ops.polling') : t('ops.connecting') }}
      </span>
    </h1>
    <div v-if="summary" class="stat-row">
      <div class="stat ok"><b>{{ summary.checkedIn }}</b><span>{{ t('ops.stats.checkedIn') }}</span></div>
      <div class="stat warn"><b>{{ summary.late }}</b><span>{{ t('ops.stats.late') }}</span></div>
      <div class="stat"><b>{{ summary.checkedOut }}</b><span>{{ t('ops.stats.checkedOut') }}</span></div>
      <div class="stat amber"><b>{{ summary.absent }}</b><span>{{ t('ops.stats.absent') }}</span></div>
      <div class="stat"><b>{{ summary.total }}</b><span>{{ t('ops.stats.total') }}</span></div>
    </div>
    <p v-if="message" class="ok">{{ tx(message, message) }}</p>
    <DataTable v-if="board" :data="board.interpreters" :columns="attendanceCols" />

    <h2>{{ t('ops.callsTitle') }}</h2>
    <DataTable v-if="calls.length" :data="calls" :columns="callCols" />
    <p v-else class="muted">{{ t('ops.noCalls') }}</p>

    <div v-if="editing" class="modal" @click.self="editing = null">
      <div class="modal-box">
        <h3>{{ t('ops.editTitle') }} — {{ editing.badge?.displayName }}</h3>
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
