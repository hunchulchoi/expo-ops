import { onMounted, onBeforeUnmount } from 'vue';

export function useSse(handlers) {
  let es = null;
  onMounted(() => {
    es = new EventSource('/api/sse');
    for (const [event, fn] of Object.entries(handlers)) {
      es.addEventListener(event, (e) => fn(JSON.parse(e.data)));
    }
  });
  onBeforeUnmount(() => es?.close());
}
