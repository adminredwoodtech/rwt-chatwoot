// The Hub's "⚡ Acciones" page, framed over the reply box. The Hub owns the
// actions; this only decides which of its messages to believe.
const TYPES = [
  'happsea:actions:insert',
  'happsea:actions:sent',
  'happsea:actions:close',
];

// null when HAPPSEA_HUB_URL is unset or is not a full URL.
export function hubOrigin(hubUrl) {
  try {
    const { origin } = new URL(hubUrl);
    return origin === 'null' ? null : origin;
  } catch {
    return null;
  }
}

export const hubActionsUrl = (hubUrl, conversationId) =>
  `${hubOrigin(hubUrl)}/conversations/${conversationId}/actions`;

const isWellFormed = data =>
  data.type !== 'happsea:actions:insert' ||
  (typeof data.text === 'string' &&
    Array.isArray(data.attachments) &&
    (data.files === undefined || Array.isArray(data.files)));

export function readHubAction(event, { frame, hubUrl, conversationId }) {
  if (!frame || event.source !== frame.contentWindow) return null;
  if (event.origin !== hubOrigin(hubUrl)) return null;
  if (event.data?.conversationId !== conversationId) return null;
  if (!TYPES.includes(event.data.type)) return null;
  return isWellFormed(event.data) ? event.data : null;
}

// Drafts use WhatsApp's *bold*, which the markdown editor reads as italic.
// No lookbehind: Safari before 16.4 cannot parse it.
export const toEditorMarkdown = text =>
  text.replace(/(^|[^*])\*([^*\n]+)\*(?!\*)/g, '$1**$2**');

// HappSea's agents work in Spanish; like the button, this copy is not translated.
export const REPLACE_DRAFT_COPY = {
  title: 'Reemplazar el texto actual?',
  description: 'Lo que hay escrito en la respuesta se perderá.',
  confirm: 'Reemplazar',
  cancel: 'Cancelar',
};
