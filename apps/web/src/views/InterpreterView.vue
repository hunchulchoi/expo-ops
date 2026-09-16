<script setup>
import { ref, computed, onMounted } from 'vue';
import { api } from '../api.js';
import { useSse } from '../useSse.js';

const interpreters = ref([]);
const calls = ref([]);
const selected = ref('');
const error = ref('');
const info = ref('');

const myCalls = computed(() =>
  calls.value.filter((c) => c.interpreter?.id === selected.value && !['done', 'cancelled'].includes(c.status))
);

async function load() {
  calls.value = await api.get('/api/calls');
}
onMounted(async () => {
  const badges = await api.get('/api/badges?role=interpreter');
  interpreters.value = badges.filter((b) => b.role === 'interpreter');
  await load();
});
useSse({ 'call.updated': load }, load);

async function answer(call) {
  error.value = '';
  info.value = '';
  try {
    await api.post(`/api/calls/${call.id}/answer`);
    info.value = '응답했습니다.';
    await load();
  } catch (e) {
    error.value = e.message;
  }
}

async function startConsult(call) {
  error.value = '';
  try {
    await api.post(`/api/calls/${call.id}/transition`, { to: 'consulting' });
    await load();
  } catch (e) {
    error.value = e.message;
  }
}

async function cancel(call) {
  error.value = '';
  try {
    await api.post(`/api/calls/${call.id}/transition`, { to: 'cancelled' });
    info.value = '호출이 취소되었습니다.';
    await load();
  } catch (e) {
    error.value = e.message;
  }
}
</script>

<template>
  <main class="page">
    <h1>통역사 응답 화면</h1>
    <label class="field">
      통역사 선택
      <select v-model="selected">
        <option value="">선택하세요</option>
        <option v-for="b in interpreters" :key="b.id" :value="b.id">{{ b.displayName }}</option>
      </select>
    </label>
    <p v-if="error" class="error">{{ error }}</p>
    <p v-if="info" class="ok">{{ info }}</p>
    <div v-if="selected && !myCalls.length" class="muted">현재 호출이 없습니다.</div>
    <div v-for="c in myCalls" :key="c.id" class="result-card">
      <div class="rc-title">바이어: {{ c.buyer?.displayName }} <span class="chip accent">{{ c.status }}</span></div>
      <div class="row-actions">
        <button v-if="c.status === 'calling' || c.status === 'waiting'" @click="answer(c)">응답하기</button>
        <button v-if="c.status === 'answered'" @click="startConsult(c)">상담 시작</button>
        <button v-if="['waiting','calling','answered'].includes(c.status)" @click="cancel(c)">호출 취소</button>
      </div>
    </div>
  </main>
</template>
