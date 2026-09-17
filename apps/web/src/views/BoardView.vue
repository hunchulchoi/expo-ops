<script setup>
import { ref, computed, onMounted } from 'vue';
import { api } from '../api.js';
import { useSse } from '../useSse.js';
import { fmtClock } from '../fmt.js';
import { t, tx } from '../i18n.js';

const board = ref(null);

async function load() {
  board.value = await api.get('/api/board');
}
onMounted(load);
const { connected } = useSse({ 'attendance.updated': load, 'call.updated': load }, load);

const interpCols = computed(() => {
  const list = board.value?.interpreters ?? [];
  return {
    expected: list.filter((p) => p.status === 'absent'),
    arrived: list.filter((p) => p.status === 'in' && !p.isLate),
    late: list.filter((p) => p.status === 'in' && p.isLate),
    out: list.filter((p) => p.status === 'out'),
  };
});

const COL_KEYS = ['expected', 'arrived', 'late', 'out'];
const CALL_CHIP = { waiting: '', calling: 'accent', answered: 'ok', consulting: 'ok', cancelled: 'danger', done: '' };
const interpStatus = computed(() => Object.fromEntries((board.value?.interpreters ?? []).map((p) => [p.badge.id, p.status])));

const buyers = computed(() => board.value?.buyers ?? []);
const waiting = computed(() => buyers.value.filter((b) => !b.arrived));
const arrived = computed(() => buyers.value.filter((b) => b.arrived));

const matchLine = (b) =>
  b.match
    ? [b.match.interpreter?.displayName, b.match.slotLabel].filter(Boolean).join(' · ')
    : '';

function buyerHint(b) {
  if (b.arrived) return '';
  if (!b.match) return t('board.noMatch');
  if (!b.match.interpreter) return t('board.noInterp');
  if (interpStatus.value[b.match.interpreter.id] !== 'in') return t('board.interpOut');
  return '';
}
</script>

<template>
  <main class="page">
    <h1>
      {{ t('board.title') }}
      <span class="live-dot" :class="{ on: connected }">{{ connected ? t('ops.live') : t('ops.connecting') }}</span>
    </h1>

    <h2>{{ t('board.interpreters') }}</h2>
    <div class="board-cols">
      <section v-for="k in COL_KEYS" :key="k" class="board-col" :data-col="k">
        <h3>{{ t(`board.cols.${k}`) }} <span class="board-count">{{ interpCols[k].length }}</span></h3>
        <div v-for="p in interpCols[k]" :key="p.badge.id" class="person-card">
          <b>{{ p.badge.displayName }}</b>
          <span v-if="p.arrivedAt" class="mono">{{ fmtClock(p.arrivedAt) }}</span>
        </div>
        <p v-if="!interpCols[k].length" class="muted board-empty">{{ t('board.empty') }}</p>
      </section>
    </div>

    <h2>{{ t('board.buyers') }}</h2>
    <div class="queue-grid">
      <div v-for="b in waiting" :key="b.badge.id" class="person-card queue waiting">
        <b>{{ b.badge.displayName }}</b>
        <span class="muted">{{ matchLine(b) || '—' }}</span>
        <span v-if="buyerHint(b)" class="chip danger">{{ buyerHint(b) }}</span>
        <span v-else class="chip">{{ t('board.waiting') }}</span>
      </div>
      <div v-for="b in arrived" :key="b.badge.id" class="person-card queue arrived">
        <b>{{ b.badge.displayName }}</b>
        <span class="muted">{{ matchLine(b) || '-' }}</span>
        <span class="chip" :class="b.call ? (CALL_CHIP[b.call.status] ?? '') : 'ok'">
          {{ b.call ? tx(`ops.callStatus.${b.call.status}`, b.call.status) : t('board.arrivedMark') }}
        </span>
      </div>
      <p v-if="board && !buyers.length" class="muted board-empty">{{ t('board.empty') }}</p>
    </div>
  </main>
</template>
