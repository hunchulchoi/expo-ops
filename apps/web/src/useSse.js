import { ref, onMounted, onBeforeUnmount } from 'vue';

const RETRY_MS = 2000;
const MAX_SSE_RETRIES = 3;
const POLL_MS = 3000;
// 프록시가 스트림을 열지도 에러도 내지 않고 hang시키는 경우 대비 (Sablier/CF 버퍼링)
const CONNECT_TIMEOUT_MS = 5000;

export function useSse(handlers, onResync) {
  const connected = ref(false);
  const mode = ref('connecting'); // connecting | sse | polling
  let es = null;
  let retries = 0;
  let retryTimer = null;
  let connectTimer = null;
  let pollTimer = null;
  let mounted = false;

  function connect() {
    if (!mounted) return;
    es?.close();
    es = new EventSource('/api/sse');
    clearTimeout(connectTimer);
    connectTimer = setTimeout(() => {
      if (es?.readyState === EventSource.CONNECTING) fail();
    }, CONNECT_TIMEOUT_MS);
    es.onopen = () => {
      clearTimeout(connectTimer);
      const wasDisconnected = !connected.value;
      connected.value = true;
      mode.value = 'sse';
      retries = 0;
      stopPolling();
      if (wasDisconnected) onResync?.();
    };
    es.onerror = () => {
      clearTimeout(connectTimer);
      fail();
    };
    for (const [event, fn] of Object.entries(handlers)) {
      es.addEventListener(event, (e) => {
        try { fn(JSON.parse(e.data)); } catch { /* malformed frame */ }
      });
    }
  }

  function fail() {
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
    clearTimeout(connectTimer);
    stopPolling();
    es?.close();
  });

  return { connected, mode };
}
