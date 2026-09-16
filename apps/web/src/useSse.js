import { ref, onMounted, onBeforeUnmount } from 'vue';

const RETRY_MS = 2000;
const MAX_SSE_RETRIES = 3;
const POLL_MS = 3000;

export function useSse(handlers, onResync) {
  const connected = ref(false);
  const mode = ref('connecting'); // connecting | sse | polling
  let es = null;
  let retries = 0;
  let retryTimer = null;
  let pollTimer = null;
  let mounted = false;

  function connect() {
    if (!mounted) return;
    es?.close();
    es = new EventSource('/api/sse');
    es.onopen = () => {
      const wasDisconnected = !connected.value;
      connected.value = true;
      mode.value = 'sse';
      retries = 0;
      stopPolling();
      if (wasDisconnected) onResync?.();
    };
    es.onerror = () => {
      connected.value = false;
      es?.close();
      if (!mounted) return;
      retries++;
      if (retries > MAX_SSE_RETRIES) {
        mode.value = 'polling';
        startPolling();
      } else {
        mode.value = 'connecting';
        retryTimer = setTimeout(connect, RETRY_MS);
      }
    };
    for (const [event, fn] of Object.entries(handlers)) {
      es.addEventListener(event, (e) => {
        try { fn(JSON.parse(e.data)); } catch { /* malformed frame */ }
      });
    }
  }

  function startPolling() {
    if (pollTimer || !mounted) return;
    pollTimer = setInterval(() => onResync?.(), POLL_MS);
    // 폴링 중에도 SSE 복구 시도
    retryTimer = setTimeout(connect, RETRY_MS * 15);
  }

  function stopPolling() {
    clearInterval(pollTimer);
    pollTimer = null;
  }

  onMounted(() => {
    mounted = true;
    connect();
  });

  onBeforeUnmount(() => {
    mounted = false;
    clearTimeout(retryTimer);
    stopPolling();
    es?.close();
  });

  return { connected, mode };
}
