<script setup>
// EXPOOPSMVP-51: 접수 데스크 + 상담 운영자 통합 스캔 화면
import { ref, computed, watch } from 'vue';
import { useRoute } from 'vue-router';
import ScanWidget from '../components/ScanWidget.vue';
import { api } from '../api.js';
import { fmtClock } from '../fmt.js';
import { t, tx } from '../i18n.js';

const MODES = ['check_in', 'check_out', 'buyer', 'seller'];
const route = useRoute();
const mode = ref(MODES.includes(route.query.mode) ? route.query.mode : 'check_in');
watch(() => route.query.mode, (m) => {
  if (MODES.includes(m)) mode.value = m;
});
const result = ref(null);
const draft = ref(null);
const error = ref(null);
const saved = ref(false);

const errorHint = computed(() => {
  if (!error.value?.code) return '';
  const v = t(`desk.hints.${error.value.code}`);
  return v === `desk.hints.${error.value.code}` ? '' : v;
});

function switchMode(m) {
  mode.value = m;
  result.value = null;
  draft.value = null;
  error.value = null;
  saved.value = false;
}

async function onScan(text) {
  error.value = null;
  result.value = null;
  draft.value = null;
  saved.value = false;
  try {
    if (mode.value === 'seller') {
      const res = await api.post('/api/scan/seller', { qr: text });
      draft.value = {
        callId: res.draft.callId,
        slotLabel: res.draft.slotLabel,
        sellerName: res.draft.saved?.sellerName ?? res.draft.seller.displayName,
        buyerName: res.draft.saved?.buyerName ?? res.draft.buyer?.displayName ?? '',
        interpreterName: res.draft.saved?.interpreterName ?? res.draft.interpreter?.displayName ?? '',
        callStatus: res.draft.callStatus,
        memo: res.draft.saved?.memo ?? '',
      };
    } else if (mode.value === 'buyer') {
      result.value = { kind: 'buyer', ...(await api.post('/api/scan/buyer-arrive', { qr: text })) };
    } else {
      result.value = { kind: 'attendance', ...(await api.post('/api/scan/attendance', { qr: text, mode: mode.value })) };
    }
  } catch (e) {
    error.value = e;
  }
}

async function save() {
  error.value = null;
  saved.value = false;
  try {
    await api.patch(`/api/calls/${draft.value.callId}/draft`, {
      draft: {
        sellerName: draft.value.sellerName,
        buyerName: draft.value.buyerName,
        interpreterName: draft.value.interpreterName,
        memo: draft.value.memo,
      },
    });
    saved.value = true;
  } catch (e) {
    error.value = e;
  }
}
</script>

<template>
  <main class="page">
    <h1>{{ t('scan.title') }}</h1>
    <div class="mode-tabs">
      <button
        v-for="m in MODES"
        :key="m"
        :class="{ active: mode === m }"
        @click="switchMode(m)"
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
        <div class="rc-profile-row">
          <img v-if="result.badge?.avatarUrl" :src="result.badge.avatarUrl" :alt="result.badge.displayName" class="avatar-md" />
          <div>
            <div class="rc-title">
              <b>{{ result.badge?.displayName }}</b>
              <span v-if="result.badge?.nameEn" class="person-en">{{ result.badge.nameEn }}</span>
              {{ result.type === 'check_in' ? t('desk.checkin') : t('desk.checkout') }}
              <span v-if="result.isLate" class="chip danger">{{ t('desk.late') }}</span>
            </div>
            <span v-if="result.badge?.orgName" class="muted small-org">{{ result.badge.orgName }}</span>
          </div>
        </div>
        <div class="rc-row"><small>{{ t('desk.scannedAt') }}</small><span class="mono">{{ fmtClock(result.scannedAt) }}</span></div>
      </template>
      <template v-else>
        <div class="rc-profile-row">
          <img v-if="result.buyer?.avatarUrl" :src="result.buyer.avatarUrl" :alt="result.buyer.displayName" class="avatar-md" />
          <div>
            <div class="rc-title"><b>{{ result.buyer?.displayName }}</b> <span v-if="result.buyer?.nameEn" class="person-en">{{ result.buyer.nameEn }}</span> {{ t('desk.buyerDone') }} <span class="chip accent">{{ t('desk.calling') }}</span></div>
            <span v-if="result.buyer?.orgName" class="muted small-org">{{ result.buyer.orgName }}</span>
          </div>
        </div>
        <div class="rc-row"><small>{{ t('desk.arrivedAt') }}</small><span class="mono">{{ fmtClock(result.arrivedAt) }}</span></div>
        <div class="rc-row">
          <small>{{ t('desk.interpreter') }}</small>
          <div class="table-person">
            <img v-if="result.match.interpreter?.avatarUrl" :src="result.match.interpreter.avatarUrl" class="avatar-xs" />
            <b>{{ result.match.interpreter?.displayName ?? '-' }}</b>
            <span v-if="result.match.interpreter?.nameEn" class="person-en">{{ result.match.interpreter.nameEn }}</span>
          </div>
        </div>
        <div class="rc-row">
          <small>{{ t('desk.seller') }}</small>
          <div class="table-person">
            <img v-if="result.match.seller?.avatarUrl" :src="result.match.seller.avatarUrl" class="avatar-xs" />
            <b>{{ result.match.seller?.displayName ?? '-' }}</b>
            <span v-if="result.match.seller?.nameEn" class="person-en">{{ result.match.seller.nameEn }}</span>
          </div>
        </div>
        <div class="rc-row"><small>{{ t('desk.slot') }}</small><span class="mono">{{ result.match.slotLabel ?? '-' }}</span></div>
      </template>
    </div>

    <p v-if="saved" class="ok">{{ t('consult.saved') }}</p>
    <form v-if="draft" class="draft-form" @submit.prevent="save">
      <label>{{ t('consult.seller') }} <input v-model="draft.sellerName" /></label>
      <label>{{ t('consult.buyer') }} <input v-model="draft.buyerName" /></label>
      <label>{{ t('consult.interpreter') }} <input v-model="draft.interpreterName" /></label>
      <label>{{ t('consult.callStatus') }} <input :value="tx(`ops.callStatus.${draft.callStatus}`, draft.callStatus)" readonly /></label>
      <label>{{ t('consult.memo') }} <textarea v-model="draft.memo"></textarea></label>
      <button type="submit">{{ t('consult.save') }}</button>
    </form>
  </main>
</template>
