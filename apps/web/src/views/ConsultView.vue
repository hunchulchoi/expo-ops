<script setup>
import { ref } from 'vue';
import ScanWidget from '../components/ScanWidget.vue';
import { api } from '../api.js';
import { t, tx } from '../i18n.js';

function statusLabel(s) {
  return tx(`ops.callStatus.${s}`, s);
}

const draft = ref(null);
const error = ref(null);
const saved = ref(false);

async function onScan(text) {
  error.value = null;
  saved.value = false;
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
    <h1>{{ t('consult.title') }}</h1>
    <ScanWidget @scan="onScan" />
    <p v-if="error" class="error">{{ tx(`errors.${error.code}`, error.message) }}</p>
    <p v-if="saved" class="ok">{{ t('consult.saved') }}</p>
    <form v-if="draft" class="draft-form" @submit.prevent="save">
      <label>{{ t('consult.seller') }} <input v-model="draft.sellerName" /></label>
      <label>{{ t('consult.buyer') }} <input v-model="draft.buyerName" /></label>
      <label>{{ t('consult.interpreter') }} <input v-model="draft.interpreterName" /></label>
      <label>{{ t('consult.callStatus') }} <input :value="statusLabel(draft.callStatus)" readonly /></label>
      <label>{{ t('consult.memo') }} <textarea v-model="draft.memo"></textarea></label>
      <button type="submit">{{ t('consult.save') }}</button>
    </form>
  </main>
</template>
