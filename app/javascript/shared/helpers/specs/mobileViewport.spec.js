import {
  keyboardOpen,
  startMobileViewport,
  stickToBottom,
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
