<script>
import TemplatesPicker from './TemplatesPicker.vue';
import WhatsAppTemplateReply from './WhatsAppTemplateReply.vue';
import { humanizeTemplateName } from 'dashboard/helper/whatsappTemplateDisplay';

export default {
  components: {
    TemplatesPicker,
    WhatsAppTemplateReply,
  },
  props: {
    show: {
      type: Boolean,
      default: false,
    },
    inboxId: {
      type: Number,
      default: undefined,
    },
    isWindowClosed: {
      type: Boolean,
      default: false,
    },
  },
  emits: ['onSend', 'cancel', 'update:show'],
  data() {
    return {
      selectedWaTemplate: null,
    };
  },
  computed: {
    localShow: {
      get() {
        return this.show;
      },
      set(value) {
        this.$emit('update:show', value);
      },
    },
    modalHeaderContent() {
      return this.selectedWaTemplate
        ? this.$t('WHATSAPP_TEMPLATES.MODAL.TEMPLATE_SELECTED_SUBTITLE', {
            templateName: humanizeTemplateName(this.selectedWaTemplate.name),
          })
        : this.$t('WHATSAPP_TEMPLATES.MODAL.SUBTITLE');
    },
  },
  methods: {
    pickTemplate(template) {
      this.selectedWaTemplate = template;
    },
    onResetTemplate() {
      this.selectedWaTemplate = null;
    },
    onSendMessage(message) {
      this.$emit('onSend', message);
    },
    onClose() {
      this.$emit('cancel');
    },
  },
};
</script>

<template>
  <woot-modal v-model:show="localShow" :on-close="onClose" size="modal-big">
    <woot-modal-header
      class="!px-4 !pt-6 sm:!px-8 sm:!pt-8"
      :header-title="$t('WHATSAPP_TEMPLATES.MODAL.TITLE')"
      :header-content="modalHeaderContent"
    />
    <div class="w-full p-4 sm:px-8 sm:py-6">
      <template v-if="!selectedWaTemplate">
        <p
          v-if="isWindowClosed"
          data-test-id="window-closed-banner"
          role="status"
          class="p-3 mb-3 text-sm rounded-lg bg-n-amber-3 text-n-amber-12 outline outline-1 outline-n-amber-6"
        >
          {{ $t('WHATSAPP_TEMPLATES.MODAL.WINDOW_CLOSED') }}
        </p>
        <p
          v-else
          data-test-id="window-open-hint"
          class="mb-3 text-xs text-n-slate-11"
        >
          {{ $t('WHATSAPP_TEMPLATES.MODAL.WINDOW_OPEN') }}
        </p>
        <TemplatesPicker :inbox-id="inboxId" @on-select="pickTemplate" />
      </template>
      <WhatsAppTemplateReply
        v-else
        :template="selectedWaTemplate"
        @reset-template="onResetTemplate"
        @send-message="onSendMessage"
      />
    </div>
  </woot-modal>
</template>
