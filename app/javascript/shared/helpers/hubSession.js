// Origin-bound protocol: never send credentials or SSO tokens to the parent.
export function rememberHubChannel() {
  const channel = new URLSearchParams(window.location.search).get(
    'happsea_channel'
  );
  if (channel && /^[a-zA-Z0-9-]{16,80}$/.test(channel)) {
    try {
      sessionStorage.setItem('happsea_channel', channel);
    } catch (_) {
      /* storage may be blocked */
    }
  }
}

export function notifyHub(type, details = {}) {
  const hub = window.chatwootConfig?.happseaHubUrl;
  if (!hub || window.parent === window) return;
  let channel;
  try {
    channel = sessionStorage.getItem('happsea_channel');
  } catch (_) {
    /* no channel */
  }
  window.parent.postMessage({ ...details, type, channel }, new URL(hub).origin);
}

let conversation = { open: false, conversationId: null };

// The Hub hides its own bar while a conversation fills a phone screen (`open`).
// It also remembers the selected conversation, on any screen, so it can leave
// this frame on the list while hidden and come back to it.
export function reportConversation(open, conversationId = null) {
  conversation = { open, conversationId };
  notifyHub('happsea:conversation', conversation);
}

export function startHubSession() {
  const hub = window.chatwootConfig?.happseaHubUrl;
  if (!hub || window.parent === window) return () => {};
  const origin = new URL(hub).origin;
  const listener = event => {
    if (
      event.source === window.parent &&
      event.origin === origin &&
      event.data?.type === 'happsea:probe'
    ) {
      notifyHub('happsea:ready');
      // The Hub assumes none is open until told otherwise.
      if (conversation.open || conversation.conversationId) {
        notifyHub('happsea:conversation', conversation);
      }
    }
  };
  window.addEventListener('message', listener);
  notifyHub('happsea:ready');
  return () => window.removeEventListener('message', listener);
}
