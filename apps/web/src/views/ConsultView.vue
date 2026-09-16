<script setup>
import { ref } from 'vue';
import ScanWidget from '../components/ScanWidget.vue';
import { api } from '../api.js';

const draft = ref(null);
const error = ref('');
const saved = ref('');

async function onScan(text) {
  error.value = '';
  saved.value = '';
  draft.value = null;
  try {
    const res = await api.post('/api/scan/seller', { qr: text });
    draft.value = {
      callId: res.draft.callId,
      sellerName: res.draft.saved?.sellerName ?? res.draft.seller.displayName,
      buyerName: res.draft.saved?.buyerName ?? res.draft.buyer?.displayName ?? '',
      interpreterName: res.draft.saved?.interpreterName ?? res.draft.interpreter?.displayName ?? '',
      callStatus: res.draft.callStatus,
      memo: res.draft.saved?.memo ?? '',
    };
  } catch (e) {
    error.value = e.message;
  }
}

async function save() {
  error.value = '';
  saved.value = '';
  try {
    await api.patch(`/api/calls/${draft.value.callId}/draft`, {
      draft: {
        sellerName: draft.value.sellerName,
        buyerName: draft.value.buyerName,
        interpreterName: draft.value.interpreterName,
        memo: draft.value.memo,
      },
    });
    saved.value = '저장되었습니다.';
  } catch (e) {
    error.value = e.message;
  }
}
</script>

<template>
  <main class="page">
    <h1>상담 초안 — 셀러 QR 스캔</h1>
    <ScanWidget @scan="onScan" />
    <p v-if="error" class="error">{{ error }}</p>
    <p v-if="saved" class="ok">{{ saved }}</p>
    <form v-if="draft" class="draft-form" @submit.prevent="save">
      <label>셀러 <input v-model="draft.sellerName" /></label>
      <label>바이어 <input v-model="draft.buyerName" /></label>
      <label>통역사 <input v-model="draft.interpreterName" /></label>
      <label>호출 상태 <input v-model="draft.callStatus" readonly /></label>
      <label>상담 메모 <textarea v-model="draft.memo"></textarea></label>
      <button type="submit">저장</button>
    </form>
  </main>
</template>
