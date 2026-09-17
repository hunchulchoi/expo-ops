<script setup>
import { ref, onMounted } from 'vue';
import { api } from '../api.js';
import { useSse } from '../useSse.js';
import { fmtClock } from '../fmt.js';
import { t, tx } from '../i18n.js';

const summary = ref(null);
const calls = ref([]);
const editing = ref(null);
const editForm = ref({});
const message = ref('');

async function load() {
  summary.value = await api.get('/api/attendance/summary');
  calls.value = await api.get('/api/calls');
}
onMounted(load);
const { connected, mode: sseMode } = useSse({ 'attendance.updated': load, 'call.updated': load }, load);

const STATUS_CHIP = { waiting: '', calling: 'accent', answered: 'ok', consulting: 'ok', cancelled: 'danger', done: '' };

async function cancelCall(c) {
  try {
    await api.post(`/api/calls/${c.id}/transition`, { to: 'cancelled' });
    message.value = 'ops.callCancelled';
    await load();
  } catch (e) {
    message.value = e.message;
  }
}

function openEdit(rec) {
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
    <table v-if="summary" class="data-table">
      <thead>
        <tr><th>{{ t('ops.cols.name') }}</th><th>{{ t('ops.cols.kind') }}</th><th>{{ t('ops.cols.time') }}</th><th>{{ t('ops.cols.status') }}</th><th>{{ t('ops.cols.corrected') }}</th><th></th></tr>
      </thead>
      <tbody>
        <tr v-for="r in summary.records" :key="r.id">
          <td>{{ r.badge?.displayName }}</td>
          <td>{{ r.type === 'check_in' ? t('ops.checkin') : t('ops.checkout') }}</td>
          <td class="mono">{{ fmtClock(r.scannedAt) }}</td>
          <td><span class="chip" :class="r.isLate ? 'danger' : 'ok'">{{ r.isLate ? t('ops.late') : t('ops.ok') }}</span></td>
          <td>{{ r.correctedAt ? t('ops.corrected') : '' }}</td>
          <td><button @click="openEdit(r)">{{ t('ops.edit') }}</button></td>
        </tr>
      </tbody>
    </table>

    <h2>{{ t('ops.callsTitle') }}</h2>
    <table v-if="calls.length" class="data-table">
      <thead>
        <tr><th>{{ t('ops.callCols.buyer') }}</th><th>{{ t('ops.callCols.interpreter') }}</th><th>{{ t('ops.callCols.slot') }}</th><th>{{ t('ops.callCols.status') }}</th><th></th></tr>
      </thead>
      <tbody>
        <tr v-for="c in calls" :key="c.id">
          <td>{{ c.buyer?.displayName }}</td>
          <td>{{ c.interpreter?.displayName }}</td>
          <td class="mono">{{ c.slotLabel ?? '-' }}</td>
          <td><span class="chip" :class="STATUS_CHIP[c.status]">{{ tx(`ops.callStatus.${c.status}`, c.status) }}</span></td>
          <td>
            <button v-if="['waiting','calling','answered'].includes(c.status)" class="danger" @click="cancelCall(c)">{{ t('ops.cancel') }}</button>
          </td>
        </tr>
      </tbody>
    </table>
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
