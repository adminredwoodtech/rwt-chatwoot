import { readFileSync } from 'fs';
import { resolve } from 'path';
import { ref } from 'vue';
import { mount } from '@vue/test-utils';
import TextBubble from '../bubbles/Text/Index.vue';

const ctx = vi.hoisted(() => ({ value: {} }));
const compactMode = vi.hoisted(() => ({ value: true }));
vi.mock('dashboard/composables/useCompactComposer', () => ({
  useCompactComposer: () => compactMode,
}));
vi.mock('../provider.js', () => ({ useMessageContext: () => ctx.value }));
vi.mock('dashboard/composables/useTranslations', () => ({
  useTranslations: attrs => ({
    hasTranslations: { value: !!attrs.value?.translations },
    translationContent: { value: 'traducido' },
  }),
}));

// jsdom does not apply SFC styles, so the phone-only rules are read from source.
const source = name =>
  readFileSync(resolve(__dirname, '..', name), 'utf8').replace(/\s+/g, ' ');

describe('compact message bubble', () => {
  const message = source('Message.vue');
  const compact = message.slice(message.indexOf('@media (max-width: 768px)'));

  it('only applies on phones', () => {
    expect(compact).toContain(
      '@media (max-width: 768px), (pointer: coarse) and (max-height: 500px)'
    );
  });

  it('puts the time bottom right, on the last text line', () => {
    expect(compact).toContain(
      "[data-bubble-name='text'] { position: relative;"
    );
    expect(compact).toContain('> .message-meta { position: absolute;');
    expect(compact).toContain(
      'inset-inline-end: 0.75rem; bottom: 0.375rem; margin: 0;'
    );
  });

  it('reserves room after the last paragraph', () => {
    expect(compact).toContain('.prose > :last-child::after');
    // Only when the time is shown and the bubble is plain text.
    expect(compact).toContain(
      '&:has(> .message-meta):not(.has-extras) .prose > :last-child::after'
    );
    expect(compact).toContain('width: 4.75rem');
  });

  it('keeps the time in the flow for chips, translations and empty bubbles', () => {
    expect(compact).toContain(
      '&.has-extras > .message-meta { position: static; margin-top: 0.25rem;'
    );
    expect(compact).toContain('inset-inline-end: 0.75rem');
    expect(source('bubbles/Text/Index.vue')).toContain(
      'isEmpty.value || hasTranslations.value || !!attachments.value?.length'
    );
  });

  it('tightens the gap, most inside a run from one sender', () => {
    expect(compact).toContain('margin-bottom: 0.25rem');
    expect(compact).toContain('&.group-with-next { margin-bottom: 0.125rem;');
    expect(message).toContain(
      'class="flex w-full mb-2 message-bubble-container"'
    );
  });

  it('marks the meta row so the rules can find it', () => {
    expect(source('MessageMeta.vue')).toContain('class="message-meta ');
  });

  describe('rendered text bubble', () => {
    const render = ({ group = false, ...over } = {}) => {
      ctx.value = {
        content: ref('hola'),
        attachments: ref([]),
        contentAttributes: ref({}),
        messageType: ref(1),
        variant: ref('agent'),
        orientation: ref('right'),
        inReplyTo: ref(null),
        shouldGroupWithNext: ref(group),
        ...over,
      };
      return mount(TextBubble, {
        global: {
          mocks: { $t: k => k, t: k => k },
          directives: { 'dompurify-html': {} },
          stubs: {
            MessageMeta: { template: '<div class="message-meta">10:00</div>' },
            FormattedContent: {
              template: '<div class="prose"><p>hola</p></div>',
            },
            TranslationToggle: true,
            AttachmentChips: true,
          },
        },
      });
    };

    it('plain bubble: time is a direct child and the reserve applies', () => {
      const el = render().find("[data-bubble-name='text']");
      expect(el.classes()).not.toContain('has-extras');
      expect(el.find(':scope > .message-meta').exists()).toBe(true);
    });

    it('compact: a grouped bubble shows its time too, so it reserves the space', () => {
      compactMode.value = true;
      const el = render({ group: true }).find("[data-bubble-name='text']");
      expect(el.find(':scope > .message-meta').exists()).toBe(true);
      expect(el.classes()).not.toContain('has-extras');
    });

    it('desktop: a grouped bubble still hides its time', () => {
      compactMode.value = false;
      const el = render({ group: true }).find("[data-bubble-name='text']");
      expect(el.find(':scope > .message-meta').exists()).toBe(false);
      compactMode.value = true;
    });

    it.each([
      ['chips', { attachments: ref([{ id: 1, fileType: 'file' }]) }],
      [
        'translation',
        { contentAttributes: ref({ translations: { en: 'x' } }) },
      ],
      ['empty content', { content: ref('') }],
    ])('%s: marked has-extras so the time stays in the flow', (_, over) => {
      const el = render(over).find("[data-bubble-name='text']");
      expect(el.classes()).toContain('has-extras');
    });
  });
});
