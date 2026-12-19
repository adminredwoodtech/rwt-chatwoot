<script setup>
import { ref, computed, toRef } from 'vue';
import { useAlert } from 'dashboard/composables';
import { useFunctionGetter, useStore } from 'dashboard/composables/store';
import {
  COMPONENT_TYPES,
  MEDIA_FORMATS,
  findComponentByType,
} from 'dashboard/helper/templateHelper';
import { humanizeTemplateName } from 'dashboard/helper/whatsappTemplateDisplay';
import Icon from 'dashboard/components-next/icon/Icon.vue';
import NextButton from 'dashboard/components-next/button/Button.vue';
import TemplateBodyPreview from 'dashboard/components-next/whatsapp/TemplateBodyPreview.vue';
import { useI18n } from 'vue-i18n';

const props = defineProps({
  inboxId: {
    type: Number,
    default: undefined,
  },
});

const emit = defineEmits(['onSelect']);

const { t } = useI18n();
const store = useStore();
const query = ref('');
const isRefreshing = ref(false);

const whatsAppTemplateMessages = useFunctionGetter(
  'inboxes/getFilteredWhatsAppTemplates',
  toRef(props, 'inboxId')
);

// Accent- and case-insensitive, so "confirmacion" finds "Confirmación".
const normalize = text =>
  text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();

const filteredTemplateMessages = computed(() => {
  const search = normalize(query.value.trim());

  return whatsAppTemplateMessages.value.filter(template =>
    [
      humanizeTemplateName(template.name),
      template.name,
      findComponentByType(template, COMPONENT_TYPES.BODY)?.text || '',
    ].some(text => normalize(text).includes(search))
  );
});

const getTemplateBody = template => {
  return findComponentByType(template, COMPONENT_TYPES.BODY)?.text || '';
};

const getTemplateHeader = template => {
  return findComponentByType(template, COMPONENT_TYPES.HEADER);
};

const getTemplateFooter = template => {
  return findComponentByType(template, COMPONENT_TYPES.FOOTER);
};

const getTemplateButtons = template => {
  return findComponentByType(template, COMPONENT_TYPES.BUTTONS);
};

const hasMediaContent = template => {
  const header = getTemplateHeader(template);
  return header && MEDIA_FORMATS.includes(header.format);
};

const isOtherLanguage = template =>
  !!template.language && !template.language.toLowerCase().startsWith('es');

const refreshTemplates = async () => {
  isRefreshing.value = true;
  try {
    await store.dispatch('inboxes/syncTemplates', props.inboxId);
    useAlert(t('WHATSAPP_TEMPLATES.PICKER.REFRESH_SUCCESS'));
  } catch (error) {
    useAlert(t('WHATSAPP_TEMPLATES.PICKER.REFRESH_ERROR'));
  } finally {
    isRefreshing.value = false;
  }
};
</script>

<template>
  <div class="w-full min-w-0">
    <div class="flex gap-2 mb-2.5">
      <div
        class="flex flex-1 gap-1 items-center px-2.5 py-0 min-w-0 rounded-lg bg-n-alpha-black2 outline outline-1 outline-n-weak hover:outline-n-slate-6 dark:hover:outline-n-slate-6 focus-within:outline-n-brand dark:focus-within:outline-n-brand"
      >
        <fluent-icon icon="search" class="text-n-slate-12" size="16" />
        <input
          v-model="query"
          type="search"
          :placeholder="t('WHATSAPP_TEMPLATES.PICKER.SEARCH_PLACEHOLDER')"
          class="reset-base w-full h-11 bg-transparent text-n-slate-12 !text-sm !outline-0 !mb-0"
        />
      </div>
      <button
        type="button"
        :disabled="isRefreshing"
        class="flex flex-shrink-0 justify-center items-center w-11 h-11 rounded-lg bg-n-alpha-black2 outline outline-1 outline-n-weak hover:outline-n-slate-6 dark:hover:outline-n-slate-6 hover:bg-n-alpha-2 dark:hover:bg-n-solid-2 disabled:opacity-50 disabled:cursor-not-allowed"
        :title="t('WHATSAPP_TEMPLATES.PICKER.REFRESH_BUTTON')"
        :aria-label="t('WHATSAPP_TEMPLATES.PICKER.REFRESH_BUTTON')"
        @click="refreshTemplates"
      >
        <Icon
          icon="i-lucide-refresh-ccw"
          class="text-n-slate-12 size-4"
          :class="{ 'animate-spin': isRefreshing }"
        />
      </button>
    </div>
    <div class="max-h-[60vh] overflow-y-auto p-px">
      <ul class="flex flex-col gap-2 m-0 list-none">
        <li v-for="template in filteredTemplateMessages" :key="template.id">
          <button
            type="button"
            data-test-id="template-card"
            class="block p-3 w-full text-left rounded-xl cursor-pointer outline outline-1 -outline-offset-1 outline-n-weak bg-n-background hover:bg-n-alpha-2 dark:hover:bg-n-solid-2 focus-visible:outline-n-brand"
            @click="emit('onSelect', template)"
          >
            <span
              data-test-id="template-title"
              class="block mb-2 text-sm font-semibold break-words text-n-slate-12"
            >
              {{ humanizeTemplateName(template.name) }}
            </span>

            <div
              class="px-3 py-2 rounded-lg rounded-tl-none w-fit max-w-full bg-n-alpha-2"
            >
              <template v-if="getTemplateHeader(template)">
                <TemplateBodyPreview
                  v-if="getTemplateHeader(template).format === 'TEXT'"
                  :body="getTemplateHeader(template).text"
                  class="mb-1 font-semibold"
                />
                <p
                  v-else-if="hasMediaContent(template)"
                  class="mb-1 text-xs italic text-n-slate-11"
                >
                  {{
                    t('WHATSAPP_TEMPLATES.PICKER.MEDIA_CONTENT', {
                      format: t(
                        `WHATSAPP_TEMPLATES.MEDIA_TYPES.${getTemplateHeader(template).format}`
                      ),
                    })
                  }}
                </p>
              </template>

              <TemplateBodyPreview :body="getTemplateBody(template)" />

              <p
                v-if="getTemplateFooter(template)"
                class="mt-1 mb-0 text-xs break-words text-n-slate-11"
              >
                {{ getTemplateFooter(template).text }}
              </p>
            </div>

            <div
              v-if="getTemplateButtons(template)"
              class="flex flex-wrap gap-1 mt-2"
            >
              <span
                v-for="button in getTemplateButtons(template).buttons"
                :key="button.text"
                class="px-2 py-1 text-xs rounded-lg outline outline-1 -outline-offset-1 outline-n-weak text-n-blue-11"
              >
                {{ button.text }}
              </span>
            </div>

            <span
              v-if="isOtherLanguage(template)"
              class="block mt-2 text-xs text-n-slate-10"
            >
              {{
                [
                  t('WHATSAPP_TEMPLATES.PICKER.LABELS.LANGUAGE'),
                  template.language,
                ].join(': ')
              }}
            </span>
          </button>
        </li>
      </ul>
      <div v-if="!filteredTemplateMessages.length" class="py-8 text-center">
        <p
          v-if="query && whatsAppTemplateMessages.length"
          class="text-n-slate-11"
        >
          {{ t('WHATSAPP_TEMPLATES.PICKER.NO_TEMPLATES_FOUND') }}
          <strong>{{ query }}</strong>
        </p>
        <div
          v-else-if="!whatsAppTemplateMessages.length"
          class="flex flex-col gap-3 items-center"
        >
          <p class="mb-0 text-sm text-n-slate-11">
            {{ t('WHATSAPP_TEMPLATES.PICKER.NO_TEMPLATES_AVAILABLE') }}
          </p>
          <NextButton
            type="button"
            icon="i-lucide-refresh-ccw"
            :label="t('WHATSAPP_TEMPLATES.PICKER.UPDATE_BUTTON')"
            :is-loading="isRefreshing"
            :disabled="isRefreshing"
            @click="refreshTemplates"
          />
        </div>
      </div>
    </div>
  </div>
</template>
