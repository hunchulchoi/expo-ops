<script setup>
import { ref, onMounted, h } from 'vue';
import QRCode from 'qrcode';
import DataTable from '../components/DataTable.vue';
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

// EXPOOPSMVP-52: 관리용 표 — 역할·활성 상태 정렬/필터 (인쇄 그리드와 별개)
const badgeCols = [
  { accessorKey: 'displayName', header: () => t('ops.cols.name'), meta: { label: t('ops.cols.name') } },
  {
    accessorKey: 'role', header: () => t('badges.roleLabel'), meta: { label: t('badges.roleLabel') },
    cell: ({ getValue }) => tx(`badges.role.${getValue()}`, getValue()),
  },
  { accessorKey: 'orgName', header: () => t('badges.org'), meta: { label: t('badges.org') }, cell: ({ getValue }) => getValue() || '—' },
  { accessorKey: 'publicId', header: () => 'publicId', meta: { tdClass: 'mono', label: 'publicId' }, enableHiding: false },
  {
    accessorKey: 'active', header: () => t('ops.cols.status'), meta: { label: t('ops.cols.status') },
    cell: ({ getValue }) => h('span', { class: `chip ${getValue() ? 'ok' : 'danger'}` }, getValue() ? 'on' : 'off'),
  },
];
</script>

<template>
  <main class="page">
    <h1>{{ t('badges.title') }}</h1>
    <button @click="print">{{ t('badges.print') }}</button>
    <DataTable :data="badges" :columns="badgeCols" />
    <div class="badge-grid">
      <div v-for="b in badges" :key="b.id" class="badge-card">
        <div class="badge-photo-wrapper">
          <img v-if="b.avatarUrl" :src="b.avatarUrl" :alt="b.displayName" class="badge-photo" />
          <div v-else class="badge-photo-placeholder">{{ b.displayName.slice(0, 1) }}</div>
        </div>
        <img :src="b.qrDataUrl" :alt="b.publicId" class="badge-qr" />
        <strong>{{ b.displayName }}</strong>
        <span>{{ tx(`badges.role.${b.role}`, b.role) }}{{ b.orgName ? ` · ${b.orgName}` : '' }}</span>
        <code>{{ b.publicId }}</code>
      </div>
    </div>
  </main>
</template>
