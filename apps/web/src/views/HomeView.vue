<script setup>
import { t } from '../i18n.js';

const roles = [
  { to: '/scan', key: 'scan', icon: 'scan' },
  { to: '/live', key: 'live', icon: 'screen' },
  { to: '/interpreter', key: 'interpreter', icon: 'headset' },
  { to: '/admin/badges', key: 'badges', icon: 'badge' },
];
const ICONS = {
  scan: 'M3 7V5a2 2 0 0 1 2-2h2M17 3h2a2 2 0 0 1 2 2v2M21 17v2a2 2 0 0 1-2 2h-2M7 21H5a2 2 0 0 1-2-2v-2M7 12h10',
  grid: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z',
  screen: 'M3 4h18v12H3zM8 20h8M12 16v4',
  headset: 'M4 13a8 8 0 0 1 16 0M4 13v4a2 2 0 0 0 2 2h1v-6H6M20 13v4a2 2 0 0 1-2 2h-1v-6h1',
  note: 'M6 3h9l4 4v14H6zM9 12h7M9 16h5',
  badge: 'M6 3h12v18H6zM9 7h6M9 11h6M9 15h4',
};
</script>

<template>
  <main class="page home">
    <div class="hero">
      <div class="wordmark"><img src="/logo.svg" alt="ExpoOps" class="brand-logo" /></div>
      <h1>{{ t('home.title') }}</h1>
      <p>{{ t('home.hero') }}</p>
      <ol class="demo-steps flow">
        <li v-for="(s, i) in [0, 1, 2]" :key="i" class="flow-node">
          <span class="step-num">{{ i + 1 }}</span>
          <span class="flow-icon">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
              <path :d="[ICONS.scan, ICONS.headset, ICONS.note][i]" />
            </svg>
          </span>
          <span class="flow-label">{{ t(`home.steps[${i}]`) }}</span>
        </li>
      </ol>
      <router-link to="/scan" class="cta">{{ t('home.cta') }}</router-link>
    </div>
    <div class="role-grid">
      <router-link v-for="r in roles" :key="r.to" :to="r.to" class="role-card">
        <div class="role-icon">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
            <path :d="ICONS[r.icon]" />
          </svg>
        </div>
        <div>
          <strong>{{ t(`home.roles.${r.key}[0]`) }}</strong>
          <span>{{ t(`home.roles.${r.key}[1]`) }}</span>
        </div>
      </router-link>
    </div>
  </main>
</template>
