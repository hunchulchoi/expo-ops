import { ref, onMounted, onBeforeUnmount } from 'vue';

export function useSse(handlers, onResync) {
  const connected = ref(false);
  let es = null;
  let opened = false;

  onMounted(() => {
    es = new EventSource('/api/sse');
    es.onopen = () => {
      if (connected.value === false && opened) onResync?.();
      opened = true;
      connected.value = true;
    };
    es.onerror = () => { connected.value = false; };
    for (const [event, fn] of Object.entries(handlers)) {
      es.addEventListener(event, (e) => {
        try { fn(JSON.parse(e.data)); } catch { /* malformed frame */ }
      });
    }
  });
  onBeforeUnmount(() => es?.close());
  return { connected };
}
