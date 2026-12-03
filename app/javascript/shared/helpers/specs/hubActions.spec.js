import { hubActionsUrl, readHubAction, toEditorMarkdown } from '../hubActions';

const frame = { contentWindow: {} };
const context = {
  frame,
  hubUrl: 'https://hub.example.com/',
  conversationId: 7,
};
const message = (overrides = {}, data = {}) => ({
  origin: 'https://hub.example.com',
  source: frame.contentWindow,
  data: { type: 'happsea:actions:sent', conversationId: 7, ...data },
  ...overrides,
});

describe('Hub quick actions messages', () => {
  it('frames the actions page of the conversation', () => {
    expect(hubActionsUrl('https://hub.example.com/', 7)).toBe(
      'https://hub.example.com/conversations/7/actions'
    );
  });

  it('accepts a message from the framed Hub page', () => {
    expect(readHubAction(message(), context).type).toBe('happsea:actions:sent');
  });

  it.each([
    ['another origin', message({ origin: 'https://evil.example.com' })],
    ['another window', message({ source: {} })],
    ['another conversation', message({}, { conversationId: 8 })],
    ['an unknown type', message({}, { type: 'happsea:probe' })],
  ])('ignores %s', (_, event) => {
    expect(readHubAction(event, context)).toBeNull();
  });

  it('ignores everything while the frame is closed', () => {
    expect(readHubAction(message(), { ...context, frame: null })).toBeNull();
  });

  it('keeps WhatsApp bold as bold in the editor', () => {
    expect(toEditorMarkdown('*Opción 1: Emilita*\n💰 $4.200.000')).toBe(
      '**Opción 1: Emilita**\n💰 $4.200.000'
    );
    expect(toEditorMarkdown('**ya** 2 * 3')).toBe('**ya** 2 * 3');
  });
});
