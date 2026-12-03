// The Hub's "⚡ Acciones" page, framed over the reply box. The Hub owns the
// actions; this only decides which of its messages to believe.
const TYPES = [
  'happsea:actions:insert',
  'happsea:actions:sent',
  'happsea:actions:close',
];

export const hubActionsUrl = (hubUrl, conversationId) =>
  `${new URL(hubUrl).origin}/conversations/${conversationId}/actions`;

export function readHubAction(event, { frame, hubUrl, conversationId }) {
  if (!frame || event.source !== frame.contentWindow) return null;
  if (event.origin !== new URL(hubUrl).origin) return null;
  if (event.data?.conversationId !== conversationId) return null;
  return TYPES.includes(event.data.type) ? event.data : null;
}

// Drafts use WhatsApp's *bold*, which the markdown editor reads as italic.
export const toEditorMarkdown = text =>
  text.replace(/(?<!\*)\*([^*\n]+)\*(?!\*)/g, '**$1**');
