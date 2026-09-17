<script setup>
import { ref, onBeforeUnmount } from 'vue';
import { Html5Qrcode } from 'html5-qrcode';
import { t } from '../i18n.js';

const emit = defineEmits(['scan']);
const manualId = ref('');
const cameraOn = ref(false);
const cameraError = ref('');
let scanner = null;
let lastScan = { text: null, at: 0 };
const readerId = `qr-reader-${Math.random().toString(36).slice(2)}`;

function emitScan(text) {
  const now = Date.now();
  if (text === lastScan.text && now - lastScan.at < 3000) return;
  lastScan = { text, at: now };
  emit('scan', text);
}

function submitManual() {
  const v = manualId.value.trim();
  if (!v) return;
  emitScan(v);
  manualId.value = '';
}

async function toggleCamera() {
  if (cameraOn.value) return stopCamera();
  cameraError.value = '';
  try {
    scanner = new Html5Qrcode(readerId);
    await scanner.start(
      { facingMode: 'environment' },
      { fps: 5, qrbox: 220 },
      (text) => emitScan(text),
      () => {}
    );
    cameraOn.value = true;
  } catch {
    cameraError.value = t('scan.cameraError');
  }
}

async function stopCamera() {
  try {
    if (scanner?.isScanning) await scanner.stop();
    scanner?.clear();
  } catch { /* ignore */ }
  scanner = null;
  cameraOn.value = false;
}

onBeforeUnmount(stopCamera);
</script>

<template>
  <div class="scan-widget">
    <div class="scan-manual">
      <input
        v-model="manualId"
        :placeholder="t('scan.placeholder')"
        @keyup.enter="submitManual"
      />
      <button @click="submitManual">{{ t('scan.submit') }}</button>
    </div>
    <button class="camera-toggle" @click="toggleCamera">
      {{ cameraOn ? t('scan.cameraOff') : t('scan.cameraOn') }}
    </button>
    <p v-if="cameraError" class="error">{{ cameraError }}</p>
    <div :id="readerId" v-show="cameraOn" class="qr-reader"></div>
  </div>
</template>
