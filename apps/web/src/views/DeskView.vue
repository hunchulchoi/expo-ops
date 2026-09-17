<script setup>
import { ref, computed } from 'vue';
import ScanWidget from '../components/ScanWidget.vue';
import { api } from '../api.js';
import { fmtClock } from '../fmt.js';
import { t, tx } from '../i18n.js';

const MODES = ['check_in', 'check_out', 'buyer'];
const mode = ref('check_in');
const result = ref(null);
const error = ref(null);
const errorHint = computed(() => {
  if (!error.value?.code) return '';
  const v = t(`desk.hints.${error.value.code}`);
  return v === `desk.hints.${error.value.code}` ? '' : v;
});

async function onScan(text) {
  error.value = null;
  result.value = null;
  try {
    if (mode.value === 'buyer') {
      result.value = { kind: 'buyer', ...(await api.post('/api/scan/buyer-arrive', { qr: text })) };
    } else {
      result.value = { kind: 'attendance', ...(await api.post('/api/scan/attendance', { qr: text, mode: mode.value })) };
    }
  } catch (e) {
    error.value = e;
  }
}
</script>

<template>
  <main class="page">
    <h1>{{ t('desk.title') }}</h1>
    <div class="mode-tabs">
      <button
        v-for="m in MODES"
        :key="m"
        :class="{ active: mode === m }"
        @click="mode = m; result = null; error = null"
      >{{ t(`desk.modes.${m}`) }}</button>
    </div>
    <p class="guide-line">{{ t(`desk.guide.${mode}`) }}</p>
    <ScanWidget @scan="onScan" />
    <div v-if="error" class="error">
      {{ tx(`errors.${error.code}`, error.message) }}
      <span v-if="errorHint" class="error-hint">{{ errorHint }}</span>
    </div>
    <div v-if="result" class="result-card">
      <template v-if="result.kind === 'attendance'">
        <div class="rc-title">
          <b>{{ result.badge?.displayName }}</b>
          {{ result.type === 'check_in' ? t('desk.checkin') : t('desk.checkout') }}
          <span v-if="result.isLate" class="chip danger">{{ t('desk.late') }}</span>
        </div>
        <div class="rc-row"><small>{{ t('desk.scannedAt') }}</small><span class="mono">{{ fmtClock(result.scannedAt) }}</span></div>
      </template>
      <template v-else>
        <div class="rc-title"><b>{{ result.buyer?.displayName }}</b> {{ t('desk.buyerDone') }} <span class="chip accent">{{ t('desk.calling') }}</span></div>
        <div class="rc-row"><small>{{ t('desk.arrivedAt') }}</small><span class="mono">{{ fmtClock(result.arrivedAt) }}</span></div>
        <div class="rc-row"><small>{{ t('desk.interpreter') }}</small><b>{{ result.match.interpreter?.displayName ?? '-' }}</b></div>
        <div class="rc-row"><small>{{ t('desk.seller') }}</small><b>{{ result.match.seller?.displayName ?? '-' }}</b></div>
        <div class="rc-row"><small>{{ t('desk.slot') }}</small><span class="mono">{{ result.match.slotLabel ?? '-' }}</span></div>
      </template>
    </div>
  </main>
</template>
