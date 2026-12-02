<script setup>
/**
 * HappseaAIButton — always-visible toggle in the conversation header.
 * Shows "Pausar IA" when the AI is active, "Reanudar IA" when paused.
 */
import { ref, watch, onMounted, onUnmounted } from 'vue';
import ConversationAPI from 'dashboard/api/conversations';

const props = defineProps({
  conversationId: {
    type: Number,
    required: true,
  },
});

const aiControlEnabled = !!window.chatwootConfig?.happseaAiControlEnabled;

const aiActive = ref(true);
const loading = ref(false);

async function fetchStatus(convId) {
  if (!aiControlEnabled || !convId) return;
  try {
    const { data } = await ConversationAPI.getAiStatus(convId);
    aiActive.value = data.ai_active;
  } catch {
    /* silent */
  }
}

async function toggle() {
  if (!aiControlEnabled || loading.value) return;
  loading.value = true;
  try {
    // The proxy attaches the acting agent so the Bridge can auto-assign.
    if (aiActive.value) {
      await ConversationAPI.pauseAi(props.conversationId);
    } else {
      await ConversationAPI.resumeAi(props.conversationId);
    }
    aiActive.value = !aiActive.value;
  } catch {
    /* silent */
  } finally {
    loading.value = false;
  }
}

let pollTimer = null;

function startPolling(convId) {
  if (pollTimer) clearInterval(pollTimer);
  aiActive.value = true;
  fetchStatus(convId);
  pollTimer = setInterval(() => fetchStatus(convId), 8000);
}

watch(
  () => props.conversationId,
  id => {
    if (id) startPolling(id);
  }
);
onMounted(() => {
  if (props.conversationId) startPolling(props.conversationId);
});
onUnmounted(() => {
  if (pollTimer) clearInterval(pollTimer);
});
</script>

<template>
  <button
    v-if="aiControlEnabled"
    :disabled="loading"
    class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium border transition-all duration-150 disabled:opacity-60 disabled:cursor-not-allowed"
    :class="
      aiActive
        ? 'bg-n-alpha-1 border-n-weak text-n-slate-10 hover:bg-n-alpha-2 hover:text-n-slate-11'
        : 'bg-n-amber-3 border-n-amber-7 text-n-amber-11 hover:bg-n-amber-4 dark:bg-n-amber-9/20 dark:border-n-amber-7 dark:text-n-amber-9'
    "
    @click="toggle"
  >
    <span
      class="size-1.5 rounded-full flex-shrink-0 transition-colors"
      :class="aiActive ? 'bg-n-teal-9' : 'bg-n-amber-9'"
    />
    <span>{{ loading ? '…' : aiActive ? 'Pausar IA' : 'Reanudar IA' }}</span>
  </button>
</template>
