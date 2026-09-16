<script setup>
import { ref, onBeforeUnmount } from 'vue';
import { Html5Qrcode } from 'html5-qrcode';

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
    cameraError.value = '카메라를 열 수 없습니다. 테스트 ID 입력을 사용하세요.';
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
        placeholder="테스트용 명찰 ID 입력 (publicId 또는 QR JSON)"
        @keyup.enter="submitManual"
      />
      <button @click="submitManual">스캔 처리</button>
    </div>
    <button class="camera-toggle" @click="toggleCamera">
      {{ cameraOn ? '카메라 끄기' : '카메라 스캔 켜기' }}
    </button>
    <p v-if="cameraError" class="error">{{ cameraError }}</p>
    <div :id="readerId" v-show="cameraOn" class="qr-reader"></div>
  </div>
</template>
