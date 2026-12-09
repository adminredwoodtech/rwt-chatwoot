<script setup>
/**
 * The conversation header on phones: one row, like a chat app.
 * [back] [avatar, name, channel and AI state] [AI] [menu]
 */
import { computed, nextTick, ref } from 'vue';
import { useRouter } from 'vue-router';
import { useStore } from 'vuex';
import { useEventListener } from '@vueuse/core';
import { useAlert } from 'dashboard/composables';
import { useUISettings } from 'dashboard/composables/useUISettings';
import { useHappseaAi } from 'dashboard/composables/useHappseaAi';
import { emitter } from 'shared/helpers/mitt';
import { hubUnread, keyboardOpen } from 'shared/helpers/mobileViewport';
import {
  CMD_REOPEN_CONVERSATION,
  CMD_RESOLVE_CONVERSATION,
} from 'dashboard/helper/commandbar/events';
import Avatar from 'next/avatar/Avatar.vue';
import Dialog from 'dashboard/components-next/dialog/Dialog.vue';
import ResolveAction from 'dashboard/components/buttons/ResolveAction.vue';
import HappseaReportButton from './HappseaReportButton.vue';

const props = defineProps({
  chat: { type: Object, required: true },
  contact: { type: Object, default: () => ({}) },
  inbox: { type: Object, default: () => ({}) },
  backUrl: { type: [String, Object], default: '' },
  showBackButton: { type: Boolean, default: false },
});

// HappSea's agents work in Spanish; this phone copy is not translated.
const COPY = {
  back: 'Volver a las conversaciones',
  backUnread: 'Volver a las conversaciones, hay avisos sin leer',
  contact: 'Ver contacto',
  menu: 'Más acciones',
  aiOn: 'IA activa',
  aiOff: 'IA pausada',
  pauseTitle: '¿Pausar IA?',
  pauseText: 'La IA dejará de responder en esta conversación.',
  pause: 'Pausar IA',
  resumeTitle: '¿Reanudar IA?',
  resumeText: 'La IA volverá a responder en esta conversación.',
  resume: 'Reanudar IA',
  cancel: 'Cancelar',
  aiFailed: 'No pudimos cambiar la IA. Inténtalo de nuevo.',
  // The same words the Hub uses.
  aiOffEverywhere:
    'La IA está apagada: cambia el modo antes de devolver el chat',
  resolve: 'Resolver',
  reopen: 'Reabrir',
  pending: 'Marcar como pendiente',
  snooze: 'Posponer',
  report: 'Reportar',
  reporting: 'En revisión',
  assign: 'Asignar',
  labels: 'Etiquetas',
};
const STATUS = {
  resolved: 'Resuelta',
  pending: 'Pendiente',
  snoozed: 'Pospuesta',
};

const router = useRouter();
const store = useStore();
const { updateUISettings } = useUISettings();
const conversationId = computed(() => props.chat.id);
const ai = useHappseaAi(conversationId);
const { enabled: aiEnabled, active: aiActive, loading: aiLoading } = ai;
const aiPaused = computed(() => aiEnabled && !aiActive.value);

const showMenu = ref(false);
const menuButton = ref(null);
const menuSheet = ref(null);
const aiDialog = ref(null);
const report = ref(null);
const reportEnabled = !!window.chatwootConfig?.happseaAgentReviewsEnabled;

const channel = computed(() => {
  const { channel_type: type, medium, name } = props.inbox || {};
  const isWhatsapp = type === 'Channel::Whatsapp' || medium === 'whatsapp';
  return isWhatsapp ? 'WhatsApp' : name || '';
});

// The parts are joined with a middle dot: "WhatsApp · IA pausada · Resuelta".
const subtitle = computed(() =>
  aiEnabled && channel.value ? `${channel.value} ·` : channel.value
);
const aiState = computed(() => (aiPaused.value ? COPY.aiOff : COPY.aiOn));
const statusText = computed(() =>
  STATUS[props.chat.status] ? `· ${STATUS[props.chat.status]}` : ''
);

const openContact = () => {
  updateUISettings({
    is_contact_sidebar_open: true,
    is_copilot_panel_open: false,
  });
};

const confirmAi = async () => {
  const result = await ai.setActive(!aiActive.value);
  aiDialog.value?.close();
  if (result === 'ai_off') useAlert(COPY.aiOffEverywhere);
  if (result === 'failed') useAlert(COPY.aiFailed);
};

const openCommandBar = parent =>
  document.querySelector('ninja-keys')?.open({ parent });

const menuItems = computed(() => {
  const { status } = props.chat;
  return [
    status === 'open'
      ? {
          key: 'resolve',
          label: COPY.resolve,
          icon: 'i-ph-check-circle',
          // ResolveAction asks for any required attributes first.
          run: () => emitter.emit(CMD_RESOLVE_CONVERSATION),
        }
      : {
          key: 'reopen',
          label: COPY.reopen,
          icon: 'i-ph-arrow-counter-clockwise',
          run: () => emitter.emit(CMD_REOPEN_CONVERSATION),
        },
    status !== 'pending' && {
      key: 'pending',
      label: COPY.pending,
      icon: 'i-ph-circle-dashed',
      run: () =>
        store.dispatch('toggleStatus', {
          conversationId: props.chat.id,
          status: 'pending',
        }),
    },
    status !== 'pending' && {
      key: 'snooze',
      label: COPY.snooze,
      icon: 'i-ph-alarm',
      run: () => openCommandBar('snooze_conversation'),
    },
    reportEnabled && {
      key: 'report',
      label: report.value?.pending ? COPY.reporting : COPY.report,
      icon: 'i-ph-flag',
      disabled: !!report.value?.pending,
      run: () => report.value?.openDialog(),
    },
    {
      key: 'assign',
      label: COPY.assign,
      icon: 'i-ph-user-plus',
      run: () => openCommandBar('assign_an_agent'),
    },
    {
      key: 'labels',
      label: COPY.labels,
      icon: 'i-ph-tag',
      run: () => openCommandBar('add_a_label_to_the_conversation'),
    },
    {
      key: 'contact',
      label: COPY.contact,
      icon: 'i-ph-user',
      run: openContact,
    },
  ].filter(Boolean);
});

const openMenu = async () => {
  showMenu.value = true;
  await nextTick();
  menuSheet.value?.querySelector('button:not(:disabled)')?.focus();
};

const closeMenu = () => {
  showMenu.value = false;
  menuButton.value?.focus();
};

// The sheet is modal: Tab wraps inside it instead of reaching the chat behind.
const trapTab = event => {
  const items = [...menuSheet.value.querySelectorAll('button:not(:disabled)')];
  if (!items.length) return;
  const first = items[0];
  const last = items[items.length - 1];
  const active = document.activeElement;
  if (
    event.shiftKey &&
    (active === first || !menuSheet.value.contains(active))
  ) {
    event.preventDefault();
    last.focus();
  } else if (
    !event.shiftKey &&
    (active === last || !menuSheet.value.contains(active))
  ) {
    event.preventDefault();
    first.focus();
  }
};

useEventListener(document, 'keydown', event => {
  if (!showMenu.value) return;
  if (event.key === 'Escape') closeMenu();
  if (event.key === 'Tab' && menuSheet.value) trapTab(event);
});

const runItem = item => {
  showMenu.value = false;
  item.run();
};
</script>

<template>
  <div
    class="mobile-header flex w-full min-w-0 flex-shrink-0 items-center gap-1 border-b border-n-weak px-1"
    :class="keyboardOpen ? 'h-12' : 'h-14'"
  >
    <button
      v-if="showBackButton"
      type="button"
      class="header-button relative text-n-slate-12"
      data-test="header-back"
      :aria-label="hubUnread ? COPY.backUnread : COPY.back"
      @click="router.push(backUrl)"
    >
      <span class="i-lucide-chevron-left size-6" />
      <span
        v-if="hubUnread"
        class="absolute right-2 top-2 size-2.5 rounded-full bg-n-ruby-9"
        data-test="header-unread"
      />
    </button>
    <button
      type="button"
      class="flex h-11 min-w-0 flex-1 items-center gap-2 p-0 text-left"
      data-test="header-contact"
      :aria-label="`${COPY.contact}: ${contact.name}`"
      @click="openContact"
    >
      <span class="relative flex-shrink-0">
        <Avatar
          :name="contact.name"
          :src="contact.thumbnail"
          :size="32"
          rounded-full
        />
        <span
          v-if="aiPaused"
          class="absolute -right-0.5 -top-0.5 size-2.5 rounded-full bg-n-amber-9 ring-2 ring-n-surface-1"
        />
      </span>
      <span class="flex min-w-0 flex-col">
        <span class="truncate text-sm font-medium leading-5 text-n-slate-12">
          {{ contact.name }}
        </span>
        <span
          class="truncate text-xs leading-4 text-n-slate-11"
          data-test="header-subtitle"
        >
          {{ subtitle }}
          <span
            v-if="aiEnabled"
            :class="{ 'font-medium text-n-amber-11': aiPaused }"
          >
            {{ aiState }}
          </span>
          {{ statusText }}
        </span>
      </span>
    </button>
    <button
      v-if="aiEnabled"
      type="button"
      class="header-button relative"
      :class="aiPaused ? 'bg-n-amber-3 text-n-amber-11' : 'text-n-slate-11'"
      data-test="header-ai"
      :aria-label="aiPaused ? COPY.resume : COPY.pause"
      :disabled="aiLoading"
      @click="aiDialog?.open()"
    >
      <span class="i-ph-robot size-6" />
      <span
        v-if="aiPaused"
        class="absolute right-2 top-2 size-2 rounded-full bg-n-amber-9"
      />
    </button>
    <button
      ref="menuButton"
      type="button"
      class="header-button text-n-slate-11"
      data-test="header-menu"
      :aria-label="COPY.menu"
      :aria-expanded="showMenu"
      @click="openMenu"
    >
      <span class="i-lucide-more-vertical size-5" />
    </button>

    <!-- Hidden: they keep their own dialogs; the menu drives them. -->
    <div class="hidden">
      <ResolveAction :conversation-id="chat.id" :status="chat.status" />
    </div>
    <HappseaReportButton ref="report" hide-trigger :conversation-id="chat.id" />
    <Dialog
      ref="aiDialog"
      :title="aiPaused ? COPY.resumeTitle : COPY.pauseTitle"
      :description="aiPaused ? COPY.resumeText : COPY.pauseText"
      :confirm-button-label="aiPaused ? COPY.resume : COPY.pause"
      :cancel-button-label="COPY.cancel"
      :is-loading="aiLoading"
      width="sm"
      @confirm="confirmAi"
    />
    <Teleport to="body">
      <div
        v-if="showMenu"
        class="fixed inset-0 z-[9999] flex items-end bg-modal-backdrop-light dark:bg-modal-backdrop-dark"
        data-test="header-sheet"
        @click.self="closeMenu"
      >
        <div
          ref="menuSheet"
          role="dialog"
          aria-modal="true"
          :aria-label="COPY.menu"
          class="max-h-full w-full overflow-y-auto rounded-t-2xl bg-n-solid-1 py-2 text-n-slate-12"
        >
          <button
            v-for="item in menuItems"
            :key="item.key"
            type="button"
            class="flex min-h-[3.25rem] w-full items-center gap-3 px-5 text-left text-base text-n-slate-12 disabled:opacity-50"
            :data-test="`header-${item.key}`"
            :disabled="item.disabled"
            @click="runItem(item)"
          >
            <span class="size-6" :class="item.icon" />
            {{ item.label }}
          </button>
        </div>
      </div>
    </Teleport>
  </div>
</template>

<style lang="scss" scoped>
.header-button {
  @apply flex size-11 flex-shrink-0 items-center justify-center rounded-full p-0;
}
</style>
