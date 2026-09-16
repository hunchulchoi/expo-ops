<script setup>
import { ref } from 'vue';
import ScanWidget from '../components/ScanWidget.vue';
import { api } from '../api.js';
import { fmtClock } from '../fmt.js';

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
        <div class="rc-title">
          {{ result.type === 'check_in' ? '출근 처리' : '퇴근 처리' }}
          <span v-if="result.isLate" class="chip danger">지각</span>
        </div>
        <div class="rc-row"><small>스캔 시각</small><span class="mono">{{ fmtClock(result.scannedAt) }}</span></div>
      </template>
      <template v-else>
        <div class="rc-title">바이어 도착 — 호출 생성 <span class="chip accent">호출 중</span></div>
        <div class="rc-row"><small>도착 시각</small><span class="mono">{{ fmtClock(result.arrivedAt) }}</span></div>
        <div class="rc-row"><small>담당 통역사</small><b>{{ result.match.interpreter.displayName }}</b></div>
        <div class="rc-row"><small>셀러</small><b>{{ result.match.seller?.displayName ?? '-' }}</b></div>
        <div class="rc-row"><small>슬롯</small><span class="mono">{{ result.match.slotLabel ?? '-' }}</span></div>
      </template>
    </div>
  </main>
</template>
