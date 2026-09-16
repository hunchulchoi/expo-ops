<script setup>
import { ref, onMounted } from 'vue';
import { api } from '../api.js';
import { useSse } from '../useSse.js';

const calls = ref([]);
const STATUS_LABEL = {
  waiting: '대기',
  calling: '호출 중',
  answered: '응답함',
  consulting: '상담 중',
  cancelled: '취소됨',
  done: '완료',
};

async function load() {
  calls.value = await api.get('/api/calls');
}
onMounted(load);
const { connected } = useSse({ 'call.updated': load }, load);
</script>

<template>
  <main class="monitor">
    <div class="monitor-head">
      <h1>호출 현황</h1>
      <span class="live-dot" :class="{ on: connected }">{{ connected ? 'LIVE' : '연결 중' }}</span>
    </div>
    <p v-if="!calls.length" class="monitor-empty">대기 중인 호출이 없습니다.</p>
    <div class="monitor-grid">
      <div v-for="c in calls" :key="c.id" class="call-card" :data-status="c.status">
        <div class="call-status">{{ STATUS_LABEL[c.status] ?? c.status }}</div>
        <div class="call-names">
          <div><small>바이어</small><b>{{ c.buyer?.displayName }}</b></div>
          <div><small>통역사</small><b>{{ c.interpreter?.displayName }}</b></div>
          <div v-if="c.seller"><small>셀러</small><b>{{ c.seller.displayName }}</b></div>
        </div>
        <div v-if="c.slotLabel" class="call-slot">{{ c.slotLabel }}</div>
      </div>
    </div>
  </main>
</template>
