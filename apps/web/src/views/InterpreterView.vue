<script setup>
import { ref, computed, onMounted } from 'vue';
import { api } from '../api.js';
import { useSse } from '../useSse.js';
import { t, tx } from '../i18n.js';

const interpreters = ref([]);
const calls = ref([]);
const selected = ref('');
const error = ref(null);
const info = ref('');

const currentInterp = computed(() => interpreters.value.find((b) => b.id === selected.value));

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
  error.value = null;
  info.value = '';
  try {
    await api.post(`/api/calls/${call.id}/answer`);
    info.value = 'interpreter.answered';
    await load();
  } catch (e) {
    error.value = e;
  }
}

async function startConsult(call) {
  error.value = null;
  try {
    await api.post(`/api/calls/${call.id}/transition`, { to: 'consulting' });
    await load();
  } catch (e) {
    error.value = e;
  }
}

async function cancel(call) {
  error.value = null;
  try {
    await api.post(`/api/calls/${call.id}/transition`, { to: 'cancelled' });
    info.value = 'interpreter.cancelled';
    await load();
  } catch (e) {
    error.value = e;
  }
}
</script>

<template>
  <main class="page">
    <h1>{{ t('interpreter.title') }}</h1>
    <label class="field">
      {{ t('interpreter.select') }}
      <select v-model="selected">
        <option value="">{{ t('interpreter.pick') }}</option>
        <option v-for="b in interpreters" :key="b.id" :value="b.id">{{ b.displayName }}{{ b.nameEn ? ` (${b.nameEn})` : '' }}</option>
      </select>
    </label>
    <div v-if="currentInterp" class="profile-preview">
      <img v-if="currentInterp.avatarUrl" :src="currentInterp.avatarUrl" :alt="currentInterp.displayName" class="avatar-md" />
      <div>
        <strong>{{ currentInterp.displayName }}<span v-if="currentInterp.nameEn" class="person-en"> {{ currentInterp.nameEn }}</span></strong>
        <span v-if="currentInterp.orgName" class="muted small-org">{{ currentInterp.orgName }}</span>
      </div>
    </div>
    <p v-if="error" class="error">{{ tx(`errors.${error.code}`, error.message) }}</p>
    <p v-if="info" class="ok">{{ t(info) }}</p>
    <div v-if="selected && !myCalls.length" class="muted">{{ t('interpreter.none') }}</div>
    <div v-for="c in myCalls" :key="c.id" class="result-card">
      <div class="rc-profile-row">
        <img v-if="c.buyer?.avatarUrl" :src="c.buyer.avatarUrl" :alt="c.buyer.displayName" class="avatar-md" />
        <div class="rc-profile-info">
          <div class="rc-title">{{ t('interpreter.buyer') }}: {{ c.buyer?.displayName }} <span class="chip accent">{{ tx(`ops.callStatus.${c.status}`, c.status) }}</span></div>
          <span v-if="c.buyer?.orgName" class="muted small-org">{{ c.buyer.orgName }}</span>
        </div>
      </div>
      <div class="row-actions">
        <button v-if="c.status === 'calling' || c.status === 'waiting'" class="primary" @click="answer(c)">{{ t('interpreter.answer') }}</button>
        <button v-if="c.status === 'answered'" class="primary" @click="startConsult(c)">{{ t('interpreter.startConsult') }}</button>
        <button v-if="['waiting','calling','answered'].includes(c.status)" class="danger" @click="cancel(c)">{{ t('interpreter.cancel') }}</button>
      </div>
    </div>
  </main>
</template>
