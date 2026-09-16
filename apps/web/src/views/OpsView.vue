<script setup>
import { ref, onMounted } from 'vue';
import { api } from '../api.js';
import { useSse } from '../useSse.js';
import { fmtClock } from '../fmt.js';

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

const STATUS_LABEL = { waiting: '대기', calling: '호출 중', answered: '응답함', consulting: '상담 중', cancelled: '취소', done: '완료' };
const STATUS_CHIP = { waiting: '', calling: 'accent', answered: 'ok', consulting: 'ok', cancelled: 'danger', done: '' };

async function cancelCall(c) {
  try {
    await api.post(`/api/calls/${c.id}/transition`, { to: 'cancelled' });
    message.value = '호출이 취소되었습니다.';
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
  message.value = '기록이 정정되었습니다.';
  editing.value = null;
  await load();
}
</script>

<template>
  <main class="page">
    <h1>
      운영 본부 — 출결 현황
      <span class="live-dot" :class="{ on: connected, poll: sseMode === 'polling' }">
        {{ connected ? 'LIVE' : sseMode === 'polling' ? '폴링' : '연결 중' }}
      </span>
    </h1>
    <div v-if="summary" class="stat-row">
      <div class="stat ok"><b>{{ summary.checkedIn }}</b><span>출근</span></div>
      <div class="stat warn"><b>{{ summary.late }}</b><span>지각</span></div>
      <div class="stat"><b>{{ summary.checkedOut }}</b><span>퇴근</span></div>
      <div class="stat amber"><b>{{ summary.absent }}</b><span>미출근</span></div>
      <div class="stat"><b>{{ summary.total }}</b><span>통역사 전체</span></div>
    </div>
    <p v-if="message" class="ok">{{ message }}</p>
    <table v-if="summary" class="data-table">
      <thead>
        <tr><th>이름</th><th>구분</th><th>스캔 시각</th><th>상태</th><th>정정</th><th></th></tr>
      </thead>
      <tbody>
        <tr v-for="r in summary.records" :key="r.id">
          <td>{{ r.badge?.displayName }}</td>
          <td>{{ r.type === 'check_in' ? '출근' : '퇴근' }}</td>
          <td class="mono">{{ fmtClock(r.scannedAt) }}</td>
          <td><span v-if="r.isLate" class="chip danger">지각</span><span v-else class="chip ok">정상</span></td>
          <td>{{ r.correctedAt ? '정정됨' : '' }}</td>
          <td><button @click="openEdit(r)">정정</button></td>
        </tr>
      </tbody>
    </table>

    <h2>호출 관리</h2>
    <table v-if="calls.length" class="data-table">
      <thead>
        <tr><th>바이어</th><th>통역사</th><th>슬롯</th><th>상태</th><th></th></tr>
      </thead>
      <tbody>
        <tr v-for="c in calls" :key="c.id">
          <td>{{ c.buyer?.displayName }}</td>
          <td>{{ c.interpreter?.displayName }}</td>
          <td class="mono">{{ c.slotLabel ?? '-' }}</td>
          <td><span class="chip" :class="STATUS_CHIP[c.status]">{{ STATUS_LABEL[c.status] ?? c.status }}</span></td>
          <td>
            <button v-if="['waiting','calling','answered'].includes(c.status)" class="danger" @click="cancelCall(c)">취소</button>
          </td>
        </tr>
      </tbody>
    </table>
    <p v-else class="muted">호출이 없습니다.</p>

    <div v-if="editing" class="modal" @click.self="editing = null">
      <div class="modal-box">
        <h3>기록 정정 — {{ editing.badge?.displayName }}</h3>
        <label>스캔 시각 <input v-model="editForm.scannedAt" /></label>
        <label><input type="checkbox" v-model="editForm.isLate" /> 지각</label>
        <label>메모 <input v-model="editForm.note" /></label>
        <div class="modal-actions">
          <button class="primary" @click="saveEdit">저장</button>
          <button @click="editing = null">취소</button>
        </div>
      </div>
    </div>
  </main>
</template>
