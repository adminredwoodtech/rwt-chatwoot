import {
  keyboardOpen,
  hubUnread,
  startMobileViewport,
  stickToBottom,
  countNewMessages,
  isOwnMessage,
} from '../mobileViewport';

const HUB = 'https://hub.example.com';
const compact = matches => () => ({ matches });

describe('keyboard state from the Hub', () => {
  const listeners = [];
  const parent = {};
  const win = {
    parent,
    chatwootConfig: { happseaHubUrl: HUB },
    addEventListener: (_, listener) => listeners.push(listener),
    removeEventListener: () => {},
  };
  const post = (origin, source = parent) =>
    listeners[0]({
      origin,
      source,
      data: { type: 'happsea:viewport', keyboardOpen: true },
    });

  it('listens only to the Hub that frames it', () => {
    const stop = startMobileViewport(win);
    post('https://evil.example.com');
    post(HUB, {});
    expect(keyboardOpen.value).toBe(false);
    post(HUB);
    expect(keyboardOpen.value).toBe(true);
    stop();
    expect(keyboardOpen.value).toBe(false);
  });
});

describe('keyboard state when opened on its own', () => {
  it('marks the page while the keyboard covers part of a phone screen', () => {
    let onResize;
    const viewport = {
      height: 750,
      offsetTop: 0,
      scale: 1,
      addEventListener: (type, listener) => {
        if (type === 'resize') onResize = listener;
      },
      removeEventListener: () => {},
    };
    const root = document.createElement('html');
    Object.defineProperty(root, 'clientHeight', { value: 750 });
    const win = {
      visualViewport: viewport,
      matchMedia: compact(true),
      document: { documentElement: root },
    };
    win.parent = win;

    const stop = startMobileViewport(win);
    expect(keyboardOpen.value).toBe(false);
    viewport.height = 414;
    onResize();
    expect(root.classList.contains('hs-keyboard-open')).toBe(true);
    expect(root.style.getPropertyValue('--hs-vv-height')).toBe('414px');
    stop();
    expect(root.classList.contains('hs-keyboard-open')).toBe(false);
  });
});

describe('stickToBottom', () => {
  const setup = (matches = true) => {
    let resize;
    const win = {
      matchMedia: compact(matches),
      ResizeObserver: class {
        constructor(callback) {
          resize = callback;
        }

        observe = () => this;

        disconnect = () => this;
      },
    };
    const list = document.createElement('ul');
    Object.defineProperty(list, 'scrollHeight', { value: 1000 });
    Object.defineProperty(list, 'clientHeight', { value: 500 });
    list.scrollTop = 500;
    stickToBottom(list, win);
    const scrollTo = top => {
      list.scrollTop = top;
      list.dispatchEvent(new Event('scroll'));
    };
    return { list, resize: () => resize(), scrollTo };
  };

  it('keeps the last message when the reader was at the bottom', () => {
    const { list, resize, scrollTo } = setup();
    scrollTo(480);
    resize();
    expect(list.scrollTop).toBe(1000);
  });

  it('does not move a reader who scrolled up', () => {
    const { list, resize, scrollTo } = setup();
    scrollTo(100);
    resize();
    expect(list.scrollTop).toBe(100);
  });

  it('does nothing on desktop', () => {
    const { list, resize } = setup(false);
    resize();
    expect(list.scrollTop).toBe(500);
  });
});

describe('what the jump button counts', () => {
  const messages = [
    { id: 1, message_type: 0 },
    { id: 2, message_type: 0 },
    { id: 3, message_type: 2 },
    { id: 4, message_type: 1, sender: { id: 9 } },
    { id: 5, message_type: 1, sender: { id: 7 } },
  ];

  it('counts what others sent after the reader scrolled up', () => {
    expect(countNewMessages(messages, 1, 7)).toBe(2);
    expect(countNewMessages(messages, 5, 7)).toBe(0);
  });

  it('knows a message the agent is sending as their own', () => {
    expect(isOwnMessage({ status: 'progress' }, 7)).toBe(true);
    expect(isOwnMessage({ message_type: 0, sender: { id: 7 } }, 7)).toBe(false);
  });
});

describe('Hub unread notices', () => {
  it('takes the dot from the Hub only', () => {
    let listener;
    const parent = {};
    const stop = startMobileViewport({
      parent,
      chatwootConfig: { happseaHubUrl: HUB },
      addEventListener: (_, callback) => {
        listener = callback;
      },
      removeEventListener: () => {},
    });
    const data = { type: 'happsea:hub-unread', unread: true };
    listener({ origin: 'https://evil.example.com', source: parent, data });
    expect(hubUnread.value).toBe(false);
    listener({ origin: HUB, source: parent, data });
    expect(hubUnread.value).toBe(true);
    stop();
    expect(hubUnread.value).toBe(false);
  });
});
