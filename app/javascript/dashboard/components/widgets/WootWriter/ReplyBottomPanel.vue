<script>
import { ref } from 'vue';
import { useUISettings } from 'dashboard/composables/useUISettings';
import { useKeyboardEvents } from 'dashboard/composables/useKeyboardEvents';
import FileUpload from 'vue-upload-component';
import * as ActiveStorage from 'activestorage';
import inboxMixin from 'shared/mixins/inboxMixin';
import { FEATURE_FLAGS } from 'dashboard/featureFlags';
import { getAllowedFileTypesByChannel } from '@chatwoot/utils';
import { ALLOWED_FILE_TYPES } from 'shared/constants/messages';
import VideoCallButton from '../VideoCallButton.vue';
import { INBOX_TYPES } from 'dashboard/helper/inbox';
import { mapGetters } from 'vuex';
import NextButton from 'dashboard/components-next/button/Button.vue';
import HappseaActionsButton from 'dashboard/components-next/happsea/HappseaActionsButton.vue';

// HappSea's agents work in Spanish; this phone copy is not translated.
const COMPACT_COPY = {
  more: 'Más opciones',
  attach: 'Adjuntar archivo',
  emoji: 'Emoji',
  template: 'Plantilla WhatsApp',
  note: 'Nota privada',
  reply: 'Volver a Responder',
  quote: 'Citar correo anterior',
  article: 'Insertar artículo',
  record: 'Grabar audio',
  cancelRecording: 'Cancelar audio',
  send: 'Enviar',
  saveNote: 'Guardar nota',
};

export default {
  name: 'ReplyBottomPanel',
  components: { NextButton, FileUpload, VideoCallButton, HappseaActionsButton },
  mixins: [inboxMixin],
  props: {
    isNote: {
      type: Boolean,
      default: false,
    },
    onSend: {
      type: Function,
      default: () => {},
    },
    sendButtonText: {
      type: String,
      default: '',
    },
    recordingAudioDurationText: {
      type: String,
      default: '00:00',
    },
    // inbox prop is used in /mixins/inboxMixin,
    // remove this props when refactoring to composable if not needed
    // eslint-disable-next-line vue/no-unused-properties
    inbox: {
      type: Object,
      default: () => ({}),
    },
    showFileUpload: {
      type: Boolean,
      default: false,
    },
    showAudioRecorder: {
      type: Boolean,
      default: false,
    },
    onFileUpload: {
      type: Function,
      default: () => {},
    },
    toggleEmojiPicker: {
      type: Function,
      default: () => {},
    },
    toggleAudioRecorder: {
      type: Function,
      default: () => {},
    },
    toggleAudioRecorderPlayPause: {
      type: Function,
      default: () => {},
    },
    isRecordingAudio: {
      type: Boolean,
      default: false,
    },
    recordingAudioState: {
      type: String,
      default: '',
    },
    isSendDisabled: {
      type: Boolean,
      default: false,
    },
    isOnPrivateNote: {
      type: Boolean,
      default: false,
    },
    enableMultipleFileUpload: {
      type: Boolean,
      default: true,
    },
    enableWhatsAppTemplates: {
      type: Boolean,
      default: false,
    },
    enableContentTemplates: {
      type: Boolean,
      default: false,
    },
    conversationId: {
      type: Number,
      required: true,
    },
    message: {
      type: String,
      default: '',
    },
    newConversationModalActive: {
      type: Boolean,
      default: false,
    },
    portalSlug: {
      type: String,
      required: true,
    },
    conversationType: {
      type: String,
      default: '',
    },
    showQuotedReplyToggle: {
      type: Boolean,
      default: false,
    },
    quotedReplyEnabled: {
      type: Boolean,
      default: false,
    },
    isEditorDisabled: {
      type: Boolean,
      default: false,
    },
    // HAPPSEA: the single-row phone composer.
    compact: {
      type: Boolean,
      default: false,
    },
    canTogglePrivateNote: {
      type: Boolean,
      default: true,
    },
  },
  emits: [
    'replaceText',
    'toggleInsertArticle',
    'selectWhatsappTemplate',
    'selectContentTemplate',
    'toggleQuotedReply',
    'insertDraft',
    'togglePrivateNote',
  ],
  setup(props) {
    const { setSignatureFlagForInbox, fetchSignatureFlagFromUISettings } =
      useUISettings();

    const uploadRef = ref(false);

    const keyboardEvents = {
      '$mod+Alt+KeyA': {
        action: () => {
          // Skip if editor is disabled (e.g., WhatsApp 24-hour window expired)
          if (props.isEditorDisabled) return;

          // TODO: This is really hacky, we need to replace the file picker component with
          // a custom one, where the logic and the component markup is isolated.
          // Once we have the custom component, we can remove the hacky logic below.

          const uploadTriggerButton = document.querySelector(
            '#conversationAttachment'
          );
          if (uploadTriggerButton) uploadTriggerButton.click();
        },
        allowOnFocusedInput: true,
      },
    };

    useKeyboardEvents(keyboardEvents);

    return {
      setSignatureFlagForInbox,
      fetchSignatureFlagFromUISettings,
      uploadRef,
    };
  },
  data() {
    return {
      ALLOWED_FILE_TYPES,
      compactCopy: COMPACT_COPY,
      showSheet: false,
    };
  },
  computed: {
    ...mapGetters({
      accountId: 'getCurrentAccountId',
      isFeatureEnabledonAccount: 'accounts/isFeatureEnabledonAccount',
      uiFlags: 'integrations/getUIFlags',
    }),
    wrapClass() {
      return {
        'is-note-mode': this.isNote,
      };
    },
    showAttachButton() {
      if (this.isEditorDisabled) return false;
      return this.showFileUpload || this.isNote;
    },
    showAudioRecorderButton() {
      if (this.isEditorDisabled) return false;
      if (this.isALineChannel || this.isATiktokChannel) {
        return false;
      }
      // Disable audio recorder for safari browser as recording is not supported
      // const isSafari = /^((?!chrome|android|crios|fxios).)*safari/i.test(
      //   navigator.userAgent
      // );

      return (
        this.isFeatureEnabledonAccount(
          this.accountId,
          FEATURE_FLAGS.VOICE_RECORDER
        ) && this.showAudioRecorder
        // !isSafari
      );
    },
    showAudioPlayStopButton() {
      if (this.isEditorDisabled) return false;
      return this.showAudioRecorder && this.isRecordingAudio;
    },
    isInstagramDM() {
      return this.conversationType === 'instagram_direct_message';
    },
    allowedFileTypes() {
      // Use default file types for private notes
      if (this.isOnPrivateNote) {
        return this.ALLOWED_FILE_TYPES;
      }

      let channelType = this.channelType || this.inbox?.channel_type;

      if (this.isAnInstagramChannel || this.isInstagramDM) {
        channelType = INBOX_TYPES.INSTAGRAM;
      }

      return getAllowedFileTypesByChannel({
        channelType,
        medium: this.inbox?.medium,
      });
    },
    enableDragAndDrop() {
      return !this.newConversationModalActive;
    },
    audioRecorderPlayStopIcon() {
      switch (this.recordingAudioState) {
        // playing paused recording stopped inactive destroyed
        case 'playing':
          return 'i-ph-pause';
        case 'paused':
          return 'i-ph-play';
        case 'stopped':
          return 'i-ph-play';
        default:
          return 'i-ph-stop';
      }
    },
    showMessageSignatureButton() {
      if (this.isEditorDisabled) return false;
      return !this.isOnPrivateNote;
    },
    sendWithSignature() {
      // channelType is sourced from inboxMixin
      return this.fetchSignatureFlagFromUISettings(this.channelType);
    },
    signatureToggleTooltip() {
      return this.sendWithSignature
        ? this.$t('CONVERSATION.FOOTER.DISABLE_SIGN_TOOLTIP')
        : this.$t('CONVERSATION.FOOTER.ENABLE_SIGN_TOOLTIP');
    },
    enableInsertArticleInReply() {
      return this.portalSlug;
    },
    isFetchingAppIntegrations() {
      return this.uiFlags.isFetching;
    },
    // The mic takes the send button's place while there is nothing to send.
    showMicInsteadOfSend() {
      return (
        this.showAudioRecorderButton &&
        !this.isRecordingAudio &&
        this.isSendDisabled &&
        !this.message.trim()
      );
    },
    sheetItems() {
      const copy = this.compactCopy;
      return [
        !this.isEditorDisabled && {
          key: 'emoji',
          label: copy.emoji,
          icon: 'i-ph-smiley',
          run: () => this.toggleEmojiPicker(),
        },
        this.enableWhatsAppTemplates && {
          key: 'whatsapp-template',
          label: copy.template,
          icon: 'i-ph-whatsapp-logo',
          run: () => this.$emit('selectWhatsappTemplate'),
        },
        this.enableContentTemplates && {
          key: 'content-template',
          label: copy.template,
          icon: 'i-ph-whatsapp-logo',
          run: () => this.$emit('selectContentTemplate'),
        },
        this.canTogglePrivateNote && {
          key: 'private-note',
          label: this.isOnPrivateNote ? copy.reply : copy.note,
          icon: this.isOnPrivateNote
            ? 'i-ph-arrow-bend-up-left'
            : 'i-ph-lock-simple',
          run: () => this.$emit('togglePrivateNote'),
        },
        this.showQuotedReplyToggle && {
          key: 'quote',
          label: copy.quote,
          icon: 'i-ph-quotes',
          run: () => this.$emit('toggleQuotedReply'),
        },
        this.enableInsertArticleInReply && {
          key: 'article',
          label: copy.article,
          icon: 'i-ph-article-ny-times',
          run: () => this.toggleInsertArticle(),
        },
      ].filter(Boolean);
    },
    quotedReplyToggleTooltip() {
      return this.quotedReplyEnabled
        ? this.$t('CONVERSATION.REPLYBOX.QUOTED_REPLY.DISABLE_TOOLTIP')
        : this.$t('CONVERSATION.REPLYBOX.QUOTED_REPLY.ENABLE_TOOLTIP');
    },
  },
  mounted() {
    ActiveStorage.start();
  },
  methods: {
    openSheet() {
      // Close the keyboard so the sheet is not covered by it.
      document.activeElement?.blur();
      this.showSheet = true;
    },
    runSheetItem(item) {
      this.showSheet = false;
      item.run();
    },
    closeSheetAfterPicker() {
      // After the tap has opened the file picker.
      setTimeout(() => {
        this.showSheet = false;
      });
    },
    toggleMessageSignature() {
      this.setSignatureFlagForInbox(this.channelType, !this.sendWithSignature);
    },
    replaceText(text) {
      this.$emit('replaceText', text);
    },
    toggleInsertArticle() {
      this.$emit('toggleInsertArticle');
    },
  },
};
</script>

<template>
  <div v-if="compact" class="contents">
    <button
      type="button"
      class="composer-button col-start-1 row-start-1 text-n-slate-11"
      data-test="composer-more"
      :aria-label="compactCopy.more"
      :aria-expanded="showSheet"
      @click="openSheet"
    >
      <span class="i-ph-plus size-6" />
    </button>
    <div class="col-start-3 row-start-1 flex items-center gap-1">
      <template v-if="isRecordingAudio">
        <button
          type="button"
          class="composer-button text-n-slate-11"
          :aria-label="compactCopy.cancelRecording"
          @click="toggleAudioRecorder"
        >
          <span class="i-ph-trash size-6" />
        </button>
        <button
          v-if="showAudioPlayStopButton"
          type="button"
          class="composer-button flex-col text-n-slate-12"
          @click="toggleAudioRecorderPlayPause"
        >
          <span class="size-5" :class="audioRecorderPlayStopIcon" />
          <span class="text-[0.625rem] leading-3">
            {{ recordingAudioDurationText }}
          </span>
        </button>
      </template>
      <HappseaActionsButton
        v-else-if="!isOnPrivateNote"
        compact
        :conversation-id="conversationId"
        @insert="$emit('insertDraft', $event)"
      />
      <button
        v-if="showMicInsteadOfSend"
        type="button"
        class="composer-button text-n-slate-11"
        data-test="composer-mic"
        :aria-label="compactCopy.record"
        @click="toggleAudioRecorder"
      >
        <span class="i-ph-microphone size-6" />
      </button>
      <button
        v-else
        type="button"
        class="composer-button text-white"
        data-test="composer-send"
        :class="[
          isSendDisabled
            ? 'bg-n-slate-7 cursor-not-allowed'
            : isNote
              ? 'bg-[#d97706]'
              : 'bg-n-brand',
        ]"
        :disabled="isSendDisabled"
        :aria-label="isNote ? compactCopy.saveNote : compactCopy.send"
        @mousedown.prevent
        @click="onSend"
      >
        <span class="i-ph-paper-plane-right-fill size-5" />
      </button>
    </div>
    <!-- v-show: the file input must outlive the sheet while the picker is open. -->
    <Teleport to="body">
      <div
        v-show="showSheet"
        class="fixed inset-0 z-[9999] flex items-end bg-modal-backdrop-light dark:bg-modal-backdrop-dark"
        data-test="composer-sheet"
        @click.self="showSheet = false"
      >
        <div
          role="dialog"
          :aria-label="compactCopy.more"
          class="w-full rounded-t-2xl bg-n-solid-1 py-2 text-n-slate-12"
        >
          <FileUpload
            v-if="showAttachButton"
            ref="uploadRef"
            class="composer-sheet__upload"
            input-id="conversationAttachment"
            :size="4096 * 4096"
            :accept="allowedFileTypes"
            :multiple="enableMultipleFileUpload"
            :drop="false"
            :drop-directory="false"
            :data="{
              direct_upload_url: '/rails/active_storage/direct_uploads',
              direct_upload: true,
            }"
            @input-file="onFileUpload"
            @click="closeSheetAfterPicker"
          >
            <span class="composer-sheet__item">
              <span class="i-ph-paperclip size-6" />
              {{ compactCopy.attach }}
            </span>
          </FileUpload>
          <button
            v-for="item in sheetItems"
            :key="item.key"
            type="button"
            class="composer-sheet__item"
            :data-test="`composer-${item.key}`"
            @click="runSheetItem(item)"
          >
            <span class="size-6" :class="item.icon" />
            {{ item.label }}
          </button>
        </div>
      </div>
    </Teleport>
  </div>
  <div v-else class="flex justify-between p-3" :class="wrapClass">
    <div class="left-wrap">
      <NextButton
        v-if="!isEditorDisabled"
        v-tooltip.top-end="$t('CONVERSATION.REPLYBOX.TIP_EMOJI_ICON')"
        icon="i-ph-smiley-sticker"
        slate
        faded
        sm
        @click="toggleEmojiPicker"
      />
      <FileUpload
        v-if="showAttachButton"
        ref="uploadRef"
        v-tooltip.top-end="$t('CONVERSATION.REPLYBOX.TIP_ATTACH_ICON')"
        input-id="conversationAttachment"
        :size="4096 * 4096"
        :accept="allowedFileTypes"
        :multiple="enableMultipleFileUpload"
        :drop="enableDragAndDrop"
        :drop-directory="false"
        :data="{
          direct_upload_url: '/rails/active_storage/direct_uploads',
          direct_upload: true,
        }"
        @input-file="onFileUpload"
      >
        <NextButton
          v-if="showAttachButton"
          v-tooltip.top-end="$t('CONVERSATION.REPLYBOX.TIP_ATTACH_ICON')"
          icon="i-ph-paperclip"
          slate
          faded
          sm
        />
      </FileUpload>
      <NextButton
        v-if="showAudioRecorderButton"
        v-tooltip.top-end="$t('CONVERSATION.REPLYBOX.TIP_AUDIORECORDER_ICON')"
        :icon="!isRecordingAudio ? 'i-ph-microphone' : 'i-ph-microphone-slash'"
        slate
        faded
        sm
        @click="toggleAudioRecorder"
      />
      <NextButton
        v-if="showAudioPlayStopButton"
        :icon="audioRecorderPlayStopIcon"
        slate
        faded
        sm
        :label="recordingAudioDurationText"
        @click="toggleAudioRecorderPlayPause"
      />
      <!-- HAPPSEA: Signature button hidden - agents don't use email signatures -->
      <HappseaActionsButton
        v-if="!isOnPrivateNote"
        :conversation-id="conversationId"
        @insert="$emit('insertDraft', $event)"
      />

      <NextButton
        v-if="showQuotedReplyToggle"
        v-tooltip.top-end="quotedReplyToggleTooltip"
        icon="i-ph-quotes"
        :variant="quotedReplyEnabled ? 'solid' : 'faded'"
        color="slate"
        sm
        :aria-pressed="quotedReplyEnabled"
        @click="$emit('toggleQuotedReply')"
      />
      <NextButton
        v-if="enableWhatsAppTemplates"
        v-tooltip.top-end="$t('CONVERSATION.FOOTER.WHATSAPP_TEMPLATES')"
        icon="i-ph-whatsapp-logo"
        slate
        faded
        sm
        @click="$emit('selectWhatsappTemplate')"
      />
      <NextButton
        v-if="enableContentTemplates"
        v-tooltip.top-end="'Content Templates'"
        icon="i-ph-whatsapp-logo"
        slate
        faded
        sm
        @click="$emit('selectContentTemplate')"
      />
      <VideoCallButton
        v-if="
          (isAWebWidgetInbox || isAPIInbox) &&
          !isOnPrivateNote &&
          !isEditorDisabled
        "
        :conversation-id="conversationId"
      />
      <transition name="modal-fade">
        <div
          v-show="uploadRef && uploadRef.dropActive"
          class="flex fixed top-0 right-0 bottom-0 left-0 z-20 flex-col gap-2 justify-center items-center w-full h-full text-n-slate-12 bg-modal-backdrop-light dark:bg-modal-backdrop-dark"
        >
          <fluent-icon icon="cloud-backup" size="40" />
          <h4 class="text-2xl break-words text-n-slate-12">
            {{ $t('CONVERSATION.REPLYBOX.DRAG_DROP') }}
          </h4>
        </div>
      </transition>
      <NextButton
        v-if="enableInsertArticleInReply"
        v-tooltip.top-end="$t('HELP_CENTER.ARTICLE_SEARCH.OPEN_ARTICLE_SEARCH')"
        icon="i-ph-article-ny-times"
        slate
        faded
        sm
        @click="toggleInsertArticle"
      />
    </div>
    <div class="right-wrap">
      <NextButton
        :label="sendButtonText"
        type="submit"
        sm
        :color="isNote ? 'amber' : 'blue'"
        :disabled="isSendDisabled"
        class="flex-shrink-0"
        @click="onSend"
      />
    </div>
  </div>
</template>

<style lang="scss" scoped>
.left-wrap {
  @apply items-center flex gap-2;
}

.right-wrap {
  @apply flex;
}

.composer-button {
  // 40px to tap, but only 36px of row height so the composer stays at 48px.
  @apply -my-0.5 flex size-10 flex-shrink-0 items-center justify-center rounded-full p-0;
}

.composer-sheet__item {
  @apply flex w-full min-h-[3.25rem] items-center gap-3 px-5 text-base text-left text-n-slate-12;
}

.composer-sheet__upload {
  @apply block w-full text-left;
}

::v-deep .file-uploads {
  label {
    @apply cursor-pointer;
  }

  &:hover button {
    @apply enabled:bg-n-slate-9/20;
  }
}
</style>
