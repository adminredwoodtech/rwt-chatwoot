// HAPPSEA: the phone layout of the conversation: width, on-screen keyboard and
// keeping the last message in view.
import { ref } from 'vue';

export const COMPACT_QUERY = '(max-width: 768px)';
// A browser toolbar collapsing is well under this; a keyboard is well over it.
const MIN_KEYBOARD_HEIGHT = 150;
const BOTTOM_SLACK = 40;

export const keyboardOpen = ref(false);

export const isCompactScreen = (win = window) =>
  !!win.matchMedia?.(COMPACT_QUERY).matches;

// Embedded in the Hub, a frame cannot see the keyboard: the Hub resizes the
// frame and says whether the keyboard is up.
function followHub(win) {
  const hub = win.chatwootConfig?.happseaHubUrl;
  if (!hub) return () => {};
  const origin = new URL(hub).origin;
  const listener = event => {
    if (
      event.source === win.parent &&
      event.origin === origin &&
      event.data?.type === 'happsea:viewport'
    ) {
      keyboardOpen.value = event.data.keyboardOpen === true;
    }
  };
  win.addEventListener('message', listener);
  return () => win.removeEventListener('message', listener);
}

// Opened on its own, size the app to the part of the screen above the keyboard.
function followVisualViewport(win) {
  const viewport = win.visualViewport;
  if (!viewport) return () => {};
  const root = win.document.documentElement;
  const update = () => {
    const hidden = root.clientHeight - viewport.height * viewport.scale;
    keyboardOpen.value = isCompactScreen(win) && hidden > MIN_KEYBOARD_HEIGHT;
    root.classList.toggle('hs-keyboard-open', keyboardOpen.value);
    root.style.setProperty('--hs-vv-height', `${viewport.height}px`);
    root.style.setProperty('--hs-vv-top', `${viewport.offsetTop}px`);
  };
  viewport.addEventListener('resize', update);
  viewport.addEventListener('scroll', update);
  update();
  return () => {
    viewport.removeEventListener('resize', update);
    viewport.removeEventListener('scroll', update);
    root.classList.remove('hs-keyboard-open');
  };
}

export function startMobileViewport(win = window) {
  const stop = win.parent === win ? followVisualViewport(win) : followHub(win);
  return () => {
    stop();
    keyboardOpen.value = false;
  };
}

// When the message list changes height (keyboard, growing composer), someone
// reading the latest message keeps seeing it; someone scrolled up is left alone.
export function stickToBottom(element, win = window) {
  if (!win.ResizeObserver) return () => {};
  let atBottom = true;
  const onScroll = () => {
    atBottom =
      element.scrollHeight - element.scrollTop - element.clientHeight <
      BOTTOM_SLACK;
  };
  const observer = new win.ResizeObserver(() => {
    if (atBottom && isCompactScreen(win)) {
      element.scrollTop = element.scrollHeight;
    }
  });
  element.addEventListener('scroll', onScroll, { passive: true });
  observer.observe(element);
  return () => {
    element.removeEventListener('scroll', onScroll);
    observer.disconnect();
  };
}
