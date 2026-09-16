<script setup>
import { ref, onMounted } from 'vue';
import QRCode from 'qrcode';
import { api } from '../api.js';

const badges = ref([]);
const ROLE_LABEL = { interpreter: '통역사', buyer: '바이어', seller: '셀러', staff: '운영' };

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
    <h1>명찰 · QR 관리</h1>
    <button @click="print">인쇄</button>
    <div class="badge-grid">
      <div v-for="b in badges" :key="b.id" class="badge-card">
        <img :src="b.qrDataUrl" :alt="b.publicId" />
        <strong>{{ b.displayName }}</strong>
        <span>{{ ROLE_LABEL[b.role] }} · {{ b.orgName ?? '' }}</span>
        <code>{{ b.publicId }}</code>
      </div>
    </div>
  </main>
</template>
