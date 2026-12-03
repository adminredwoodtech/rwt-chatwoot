import {
  hubActionsUrl,
  hubOrigin,
  readHubAction,
  toEditorMarkdown,
} from '../hubActions';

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

  it('has no origin for a Hub URL without a scheme', () => {
    expect(hubOrigin('hub.example.com')).toBeNull();
    expect(hubOrigin('localhost:3000')).toBeNull();
    expect(hubOrigin(undefined)).toBeNull();
    expect(hubOrigin('https://hub.example.com/x')).toBe(
      'https://hub.example.com'
    );
  });

  it.each([
    ['no text', { attachments: [] }],
    ['attachments that are not a list', { text: 'a', attachments: 'x' }],
    ['files that are not a list', { text: 'a', attachments: [], files: {} }],
  ])('ignores an insert with %s', (_, data) => {
    const event = message({}, { type: 'happsea:actions:insert', ...data });
    expect(readHubAction(event, context)).toBeNull();
  });

  it('accepts a complete insert, with or without files', () => {
    const data = { type: 'happsea:actions:insert', text: 'a', attachments: [] };
    expect(readHubAction(message({}, data), context)).not.toBeNull();
  });

  it('keeps WhatsApp bold as bold in the editor', () => {
    expect(toEditorMarkdown('*a* y *b*\n*c*')).toBe('**a** y **b**\n**c**');
    expect(toEditorMarkdown('*Opción 1: Emilita*\n💰 $4.200.000')).toBe(
      '**Opción 1: Emilita**\n💰 $4.200.000'
    );
    expect(toEditorMarkdown('**ya** 2 * 3')).toBe('**ya** 2 * 3');
  });
});
