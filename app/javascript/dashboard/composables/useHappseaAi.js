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

  // Resolves to 'ok', 'ai_off' (switched off for every conversation) or 'failed';
  // nothing happens while a change is already on its way.
  const setActive = async next => {
    if (!enabled || loading.value) return null;
    const id = conversationId.value;
    loading.value = true;
    try {
      await (next ? ConversationAPI.resumeAi(id) : ConversationAPI.pauseAi(id));
      if (id === conversationId.value) active.value = next;
      return 'ok';
    } catch (error) {
      return error.response?.data?.code === 'AI_OFF' ? 'ai_off' : 'failed';
    } finally {
      loading.value = false;
    }
  };

  return { enabled, active, loading, setActive };
}
