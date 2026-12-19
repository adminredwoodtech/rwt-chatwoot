<script setup>
import { computed } from 'vue';
import { parseTemplateBodySegments } from 'dashboard/helper/whatsappTemplateDisplay';

const props = defineProps({
  body: {
    type: String,
    default: '',
  },
  values: {
    type: Object,
    default: () => ({}),
  },
});

const segments = computed(() => parseTemplateBodySegments(props.body));
</script>

<!-- v-text keeps source indentation out of this pre-line paragraph. -->
<!-- eslint-disable vue/no-v-text -->
<template>
  <p class="mb-0 text-sm break-words whitespace-pre-line text-n-slate-12">
    <template v-for="(segment, index) in segments" :key="index">
      <span v-if="segment.type === 'text'" v-text="segment.text" />
      <span
        v-else-if="values[segment.key]"
        class="font-medium"
        v-text="values[segment.key]"
      />
      <span
        v-else
        data-test-id="template-variable"
        class="inline-block px-1.5 text-xs font-medium leading-5 rounded-md bg-n-slate-3 text-n-slate-11"
        v-text="segment.label"
      />
    </template>
  </p>
</template>
