<script setup>
import { ref, onMounted, h } from 'vue';
import QRCode from 'qrcode';
import DataTable from '../components/DataTable.vue';
import { api } from '../api.js';
import { t, tx } from '../i18n.js';
import { personCell } from '../person.js';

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
  { accessorKey: 'displayName', header: () => t('ops.cols.name'), meta: { labelKey: 'ops.cols.name' }, enableHiding: false, cell: ({ row }) => personCell(row.original) },
  {
    // 로케일 문자열로 접근 — 필터가 표시 라벨과 일치
    id: 'role', accessorFn: (b) => tx(`badges.role.${b.role}`, b.role), header: () => t('badges.roleLabel'), meta: { labelKey: 'badges.roleLabel' },
    cell: ({ getValue }) => getValue(),
  },
  { accessorKey: 'orgName', header: () => t('badges.org'), meta: { labelKey: 'badges.org' }, cell: ({ getValue }) => getValue() || '—' },
  { accessorKey: 'publicId', header: () => 'publicId', meta: { tdClass: 'mono', label: 'publicId' }, enableHiding: false },
  {
    id: 'active', accessorFn: (b) => (b.active ? 'on' : 'off'), header: () => t('ops.cols.status'), meta: { labelKey: 'ops.cols.status' },
    cell: ({ getValue }) => h('span', { class: `chip ${getValue() === 'on' ? 'ok' : 'danger'}` }, getValue()),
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
        <strong>{{ b.displayName }}<span v-if="b.nameEn" class="person-en"> {{ b.nameEn }}</span></strong>
        <span>{{ tx(`badges.role.${b.role}`, b.role) }}{{ b.orgName ? ` · ${b.orgName}` : '' }}</span>
        <code>{{ b.publicId }}</code>
      </div>
    </div>
  </main>
</template>
