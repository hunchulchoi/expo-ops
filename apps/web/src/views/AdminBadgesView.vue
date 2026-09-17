<script setup>
import { ref, onMounted } from 'vue';
import QRCode from 'qrcode';
import { api } from '../api.js';
import { t, tx } from '../i18n.js';

const badges = ref([]);

async function load() {
  const rows = await api.get('/api/badges?withQr=1');
  for (const b of rows) {
    b.qrDataUrl = await QRCode.toDataURL(b.qrPayload, { width: 180, margin: 1 });
  }
  badges.value = rows;
}
onMounted(load);

function print() {
  window.print();
}
</script>

<template>
  <main class="page">
    <h1>{{ t('badges.title') }}</h1>
    <button @click="print">{{ t('badges.print') }}</button>
    <div class="badge-grid">
      <div v-for="b in badges" :key="b.id" class="badge-card">
        <img :src="b.qrDataUrl" :alt="b.publicId" />
        <strong>{{ b.displayName }}</strong>
        <span>{{ tx(`badges.role.${b.role}`, b.role) }}{{ b.orgName ? ` · ${b.orgName}` : '' }}</span>
        <code>{{ b.publicId }}</code>
      </div>
    </div>
  </main>
</template>
