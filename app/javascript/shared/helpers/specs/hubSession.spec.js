import {
  rememberHubChannel,
  notifyHub,
  startHubSession,
  reportConversation,
} from '../hubSession';

describe('Hub session protocol', () => {
  const parent = { postMessage: vi.fn() };
  beforeEach(() => {
    vi.stubGlobal('parent', parent);
    window.chatwootConfig = { happseaHubUrl: 'https://hub.example.com' };
    sessionStorage.clear();
    parent.postMessage.mockClear();
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    window.chatwootConfig = {};
    window.history.replaceState({}, '', '/');
  });

  it('persists only the correlation nonce, not the SSO token', () => {
    window.history.replaceState(
      {},
      '',
      '/?happsea_channel=attempt-unique-1234&sso_auth_token=secret'
    );
    rememberHubChannel();
    notifyHub('happsea:auth-required');
    expect(parent.postMessage).toHaveBeenCalledWith(
      { type: 'happsea:auth-required', channel: 'attempt-unique-1234' },
      'https://hub.example.com'
    );
    expect(sessionStorage.length).toBe(1);
  });

  it('responds to trusted parent probes and removes the listener on unmount', () => {
    const stop = startHubSession();
    expect(parent.postMessage).toHaveBeenCalledTimes(1);
    const probe = origin =>
      new MessageEvent('message', {
        origin,
        source: parent,
        data: { type: 'happsea:probe' },
      });
    window.dispatchEvent(probe('https://evil.test'));
    expect(parent.postMessage).toHaveBeenCalledTimes(1);
    window.dispatchEvent(probe('https://hub.example.com'));
    expect(parent.postMessage).toHaveBeenCalledTimes(2);
    stop();
    window.dispatchEvent(probe('https://hub.example.com'));
    expect(parent.postMessage).toHaveBeenCalledTimes(2);
  });

  it('tells the Hub which conversation is selected, and again when probed', () => {
    const selected = {
      type: 'happsea:conversation',
      open: false,
      conversationId: 42,
      channel: null,
    };
    reportConversation(false, 42);
    expect(parent.postMessage).toHaveBeenLastCalledWith(
      selected,
      'https://hub.example.com'
    );
    const stop = startHubSession();
    parent.postMessage.mockClear();
    window.dispatchEvent(
      new MessageEvent('message', {
        origin: 'https://hub.example.com',
        source: parent,
        data: { type: 'happsea:probe' },
      })
    );
    expect(parent.postMessage).toHaveBeenCalledWith(
      selected,
      'https://hub.example.com'
    );
    stop();
    reportConversation(false);
    expect(parent.postMessage).toHaveBeenLastCalledWith(
      { ...selected, conversationId: null },
      'https://hub.example.com'
    );
  });
});
