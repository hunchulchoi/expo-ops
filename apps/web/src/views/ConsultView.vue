<script setup>
import { ref } from 'vue';
import ScanWidget from '../components/ScanWidget.vue';
import { api } from '../api.js';
import { t } from '../i18n.js';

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
    saved.value = t('consult.saved');
  } catch (e) {
    error.value = e.message;
  }
}
</script>

<template>
  <main class="page">
    <h1>{{ t('consult.title') }}</h1>
    <ScanWidget @scan="onScan" />
    <p v-if="error" class="error">{{ error }}</p>
    <p v-if="saved" class="ok">{{ saved }}</p>
    <form v-if="draft" class="draft-form" @submit.prevent="save">
      <label>{{ t('consult.seller') }} <input v-model="draft.sellerName" /></label>
      <label>{{ t('consult.buyer') }} <input v-model="draft.buyerName" /></label>
      <label>{{ t('consult.interpreter') }} <input v-model="draft.interpreterName" /></label>
      <label>{{ t('consult.callStatus') }} <input v-model="draft.callStatus" readonly /></label>
      <label>{{ t('consult.memo') }} <textarea v-model="draft.memo"></textarea></label>
      <button type="submit">{{ t('consult.save') }}</button>
    </form>
  </main>
</template>
