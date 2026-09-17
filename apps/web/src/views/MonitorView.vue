<script setup>
import { ref, onMounted } from 'vue';
import { api } from '../api.js';
import { useSse } from '../useSse.js';
import { t, tx } from '../i18n.js';

const calls = ref([]);

async function load() {
  calls.value = await api.get('/api/calls');
}
onMounted(load);
const { connected } = useSse({ 'call.updated': load }, load);
</script>

<template>
  <main class="monitor">
    <div class="monitor-head">
      <h1>{{ t('monitor.title') }}</h1>
      <span class="live-dot" :class="{ on: connected }">{{ connected ? t('monitor.live') : t('monitor.connecting') }}</span>
    </div>
    <p v-if="!calls.length" class="monitor-empty">{{ t('monitor.empty') }}</p>
    <div class="monitor-grid">
      <div v-for="c in calls" :key="c.id" class="call-card" :data-status="c.status">
        <div class="call-status">{{ tx(`monitor.status.${c.status}`, c.status) }}</div>
        <div class="call-names">
          <div><small>{{ t('monitor.buyer') }}</small><b>{{ c.buyer?.displayName }}</b></div>
          <div><small>{{ t('monitor.interpreter') }}</small><b>{{ c.interpreter?.displayName }}</b></div>
          <div v-if="c.seller"><small>{{ t('monitor.seller') }}</small><b>{{ c.seller.displayName }}</b></div>
        </div>
        <div v-if="c.slotLabel" class="call-slot">{{ c.slotLabel }}</div>
      </div>
    </div>
  </main>
</template>
