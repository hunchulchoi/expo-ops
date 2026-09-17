<script setup>
import { t, locale, setLocale, LOCALES } from '../i18n.js';

const NAV = [
  { to: '/desk', key: 'desk' },
  { to: '/board', key: 'board' },
  { to: '/ops', key: 'ops' },
  { to: '/monitor', key: 'monitor' },
  { to: '/interpreter', key: 'interpreter' },
  { to: '/consult', key: 'consult' },
  { to: '/admin/badges', key: 'badges' },
];
</script>

<template>
  <header class="app-header">
    <router-link to="/" class="header-brand">
      <img src="/favicon.svg" alt="" class="header-mark" />
      <span>EXPO<b>OPS</b></span>
    </router-link>
    <nav class="header-nav">
      <router-link v-for="n in NAV" :key="n.to" :to="n.to" class="nav-link">
        {{ t(`home.roles.${n.key}[0]`) }}
      </router-link>
    </nav>
    <select class="locale-select" :value="locale" @change="setLocale($event.target.value)">
      <option v-for="l in LOCALES" :key="l.code" :value="l.code">{{ l.label }}</option>
    </select>
  </header>
</template>
