<script setup>
/**
 * "⚡ Acciones" in the reply box: frames the Hub's quick actions for the
 * conversation and takes back a draft or the news that something was sent.
 */
import { ref, watch } from 'vue';
import { useEventListener } from '@vueuse/core';
import { useStore } from 'dashboard/composables/store';
import { useAlert } from 'dashboard/composables';
import NextButton from 'dashboard/components-next/button/Button.vue';
import {
  hubActionsUrl,
  readHubAction,
  toEditorMarkdown,
} from 'shared/helpers/hubActions';

const props = defineProps({
  conversationId: { type: Number, required: true },
});
const emit = defineEmits(['insert']);

// HappSea's agents work in Spanish; like "Pausar IA", this copy is not translated.
const COPY = {
  button: '⚡ Acciones',
  close: 'Cerrar acciones',
  missingFiles: 'No se pudieron adjuntar todos los archivos.',
};

const hubUrl = window.chatwootConfig?.happseaHubUrl;
const store = useStore();
const open = ref(false);
const frame = ref(null);

function close() {
  if (!open.value) return;
  open.value = false;
  // Sending or pausing from the Hub changes the conversation.
  store.dispatch('getConversation', props.conversationId);
}

useEventListener(window, 'message', event => {
  const action = readHubAction(event, {
    frame: frame.value,
    hubUrl,
    conversationId: props.conversationId,
  });
  if (!action) return;
  if (action.type === 'happsea:actions:insert') {
    const files = action.files || [];
    if (files.length < action.attachments.length) useAlert(COPY.missingFiles);
    emit('insert', { text: toEditorMarkdown(action.text), files });
  }
  close();
});

watch(
  () => props.conversationId,
  () => {
    open.value = false;
  }
);
</script>

<template>
  <template v-if="hubUrl">
    <NextButton :label="COPY.button" slate faded sm @click="open = true" />
    <Teleport to="body">
      <div
        v-if="open"
        class="fixed inset-0 z-[9999] flex items-center justify-center bg-black/50"
      >
        <iframe
          ref="frame"
          :src="hubActionsUrl(hubUrl, conversationId)"
          :title="COPY.button"
          class="w-full h-full bg-white border-0 md:w-[32rem] md:h-[85vh] md:rounded-xl"
        />
        <!-- A way out when the Hub page cannot load. -->
        <NextButton
          :aria-label="COPY.close"
          icon="i-ph-x"
          slate
          solid
          xs
          class="absolute top-2 right-2"
          @click="close"
        />
      </div>
    </Teleport>
  </template>
</template>
