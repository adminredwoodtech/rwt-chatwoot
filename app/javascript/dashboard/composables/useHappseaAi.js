import { ref, watch, onUnmounted } from 'vue';
import ConversationAPI from 'dashboard/api/conversations';

const POLL_MS = 8000;

// HAPPSEA: whether the AI is answering a conversation, and pausing or resuming it.
export function useHappseaAi(conversationId) {
  const enabled = !!window.chatwootConfig?.happseaAiControlEnabled;
  const active = ref(true);
  const loading = ref(false);
  let timer;

  const refresh = async id => {
    try {
      const { data } = await ConversationAPI.getAiStatus(id);
      if (id === conversationId.value) active.value = data.ai_active;
    } catch {
      /* keep the last known state */
    }
  };

  watch(
    conversationId,
    id => {
      clearInterval(timer);
      active.value = true;
      if (!enabled || !id) return;
      refresh(id);
      timer = setInterval(() => refresh(id), POLL_MS);
    },
    { immediate: true }
  );
  onUnmounted(() => clearInterval(timer));

  // Resolves to false when the change did not go through.
  const setActive = async next => {
    if (!enabled || loading.value) return false;
    const id = conversationId.value;
    loading.value = true;
    try {
      await (next ? ConversationAPI.resumeAi(id) : ConversationAPI.pauseAi(id));
      if (id === conversationId.value) active.value = next;
      return true;
    } catch {
      return false;
    } finally {
      loading.value = false;
    }
  };

  return { enabled, active, loading, setActive };
}
