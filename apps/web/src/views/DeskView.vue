<script setup>
import { ref } from 'vue';
import ScanWidget from '../components/ScanWidget.vue';
import { api } from '../api.js';

const MODES = [
  { key: 'check_in', label: '통역사 출근' },
  { key: 'check_out', label: '통역사 퇴근' },
  { key: 'buyer', label: '바이어 도착' },
];
const mode = ref('check_in');
const result = ref(null);
const error = ref('');

async function onScan(text) {
  error.value = '';
  result.value = null;
  try {
    if (mode.value === 'buyer') {
      result.value = { kind: 'buyer', ...(await api.post('/api/scan/buyer-arrive', { qr: text })) };
    } else {
      result.value = { kind: 'attendance', ...(await api.post('/api/scan/attendance', { qr: text, mode: mode.value })) };
    }
  } catch (e) {
    error.value = e.message;
  }
}
</script>

<template>
  <main class="page">
    <h1>접수 데스크</h1>
    <div class="mode-tabs">
      <button
        v-for="m in MODES"
        :key="m.key"
        :class="{ active: mode === m.key }"
        @click="mode = m.key; result = null; error = ''"
      >{{ m.label }}</button>
    </div>
    <ScanWidget @scan="onScan" />
    <p v-if="error" class="error">{{ error }}</p>
    <div v-if="result" class="result-card">
      <template v-if="result.kind === 'attendance'">
        <strong>{{ result.type === 'check_in' ? '출근 처리됨' : '퇴근 처리됨' }}</strong>
        <span>시각: {{ result.scannedAt }}</span>
        <span v-if="result.isLate" class="badge-late">지각</span>
      </template>
      <template v-else>
        <strong>바이어 도착 + 호출 생성</strong>
        <span>도착: {{ result.arrivedAt }}</span>
        <span>담당 통역사: {{ result.match.interpreter.displayName }}</span>
        <span>셀러: {{ result.match.seller?.displayName ?? '-' }}</span>
        <span>호출 상태: {{ result.call.status }}</span>
      </template>
    </div>
  </main>
</template>
