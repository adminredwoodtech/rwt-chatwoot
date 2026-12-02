<script setup>
/**
 * HappseaAIPanel — shows AI status for the current conversation and lets
 * agents resume the AI after a human-takeover handoff.
 *
 * Reads bridge connection details from window.chatwootConfig (injected by Rails).
 * Polls the Bridge /api/conversations/:id/status endpoint every 8 s while the
 * panel is mounted, so agents see live state without a page refresh.
 */
import { ref, watch, onMounted, onUnmounted } from 'vue';
import ConversationAPI from 'dashboard/api/conversations';
import Button from 'dashboard/components-next/button/Button.vue';

const props = defineProps({
  conversationId: {
    type: Number,
    required: true,
  },
});

// --- Bridge config (injected by Rails into window.chatwootConfig) -----------
const aiControlEnabled = !!window.chatwootConfig?.happseaAiControlEnabled;

// --- State ------------------------------------------------------------------
const aiActive = ref(true); // optimistic default — avoids flash of "paused"
const resuming = ref(false);
const error = ref('');

let pollTimer = null;

// --- Helpers ----------------------------------------------------------------
async function fetchStatus() {
  if (!aiControlEnabled || !props.conversationId) return;
  try {
    const { data } = await ConversationAPI.getAiStatus(props.conversationId);
    aiActive.value = data.ai_active;
    error.value = '';
  } catch {
    // Silently ignore network errors — don't distract agents
  }
}

async function resumeAI() {
  if (!aiControlEnabled || resuming.value) return;
  resuming.value = true;
  error.value = '';
  try {
    await ConversationAPI.resumeAi(props.conversationId);
    aiActive.value = true;
  } catch {
    error.value = 'No se pudo reanudar la IA.';
  } finally {
    resuming.value = false;
  }
}

// --- Lifecycle --------------------------------------------------------------
function startPolling() {
  fetchStatus();
  pollTimer = setInterval(fetchStatus, 8000);
}

function stopPolling() {
  if (pollTimer) clearInterval(pollTimer);
}

onMounted(startPolling);
onUnmounted(stopPolling);

// Re-fetch immediately when the conversation changes
watch(
  () => props.conversationId,
  () => {
    aiActive.value = true; // reset while loading
    fetchStatus();
  }
);
</script>

<template>
  <!-- Only render if the bridge is configured -->
  <div v-if="aiControlEnabled" class="px-3 py-2.5 border-t border-n-weak">
    <!-- AI active state — subtle, minimal -->
    <div
      v-if="aiActive"
      class="flex items-center gap-2 text-xs text-n-slate-10"
    >
      <span class="size-1.5 rounded-full bg-n-teal-9 flex-shrink-0" />
      <!-- eslint-disable-next-line vue/no-bare-strings-in-template, @intlify/vue-i18n/no-raw-text -->
      <span>IA activa</span>
    </div>

    <!-- AI paused state — prominent, actionable -->
    <div v-else class="space-y-2">
      <div
        class="flex items-center gap-2 text-xs font-medium text-n-amber-11 dark:text-n-amber-9"
      >
        <span class="size-1.5 rounded-full bg-n-amber-9 flex-shrink-0" />
        <!-- eslint-disable-next-line vue/no-bare-strings-in-template, @intlify/vue-i18n/no-raw-text -->
        <span>IA pausada — agente humano activo</span>
      </div>
      <Button
        sm
        :loading="resuming"
        :disabled="resuming"
        icon="i-ph-robot"
        label="Reanudar IA"
        class="w-full justify-center !text-n-teal-9 !border-n-teal-7 hover:!bg-n-teal-3"
        variant="outline"
        color="slate"
        @click="resumeAI"
      />
      <p v-if="error" class="text-xs text-n-red-9">{{ error }}</p>
    </div>
  </div>
</template>
