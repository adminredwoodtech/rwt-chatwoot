import { readFileSync } from 'fs';
import { resolve } from 'path';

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
    expect(compact).toContain('inset-inline-end: 0.75rem; bottom: 0.375rem; margin: 0;');
  });

  it('reserves room after the last paragraph', () => {
    expect(compact).toContain('.prose > :last-child::after');
    // Only when the time is shown (grouped bubbles hide it) and the bubble is plain text.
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
});
