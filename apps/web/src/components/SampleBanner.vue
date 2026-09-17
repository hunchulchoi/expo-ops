<script setup>
import { t, locale, setLocale, LOCALES } from '../i18n.js';
</script>

<template>
  <div class="sample-banner" role="note">
    <span>{{ t('banner.demo') }}</span>
    <div class="banner-right">
      <select class="locale-select" :value="locale" @change="setLocale($event.target.value)">
        <option v-for="l in LOCALES" :key="l.code" :value="l.code">{{ l.label }}</option>
      </select>
      <router-link to="/">{{ t('banner.home') }}</router-link>
    </div>
  </div>
</template>
