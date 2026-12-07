import ReplyBox from '../ReplyBox.vue';

const composer = (overrides = {}) => ({
  message: '',
  isPrivate: false,
  messageSignature: '',
  channelType: 'Channel::Whatsapp',
  inbox: {},
  toggleSignatureForDraft: text => text,
  onFileUpload: vi.fn(),
  $refs: { replaceDraftDialog: { showConfirmation: vi.fn() } },
  ...overrides,
});
const insert = (box, text = '*Cotización*') =>
  ReplyBox.methods.insertHubDraft.call(box, { text, files: [] });

describe('HappSea draft insert', () => {
  it('fills an empty composer without asking', async () => {
    const box = composer({ message: '  ' });
    await insert(box);
    expect(box.message).toBe('*Cotización*');
    expect(
      box.$refs.replaceDraftDialog.showConfirmation
    ).not.toHaveBeenCalled();
  });

  it('asks before replacing typed text, and replaces on yes', async () => {
    const box = composer({ message: 'Hola, ya te confirmo' });
    box.$refs.replaceDraftDialog.showConfirmation.mockResolvedValue(true);
    await insert(box);
    expect(
      box.$refs.replaceDraftDialog.showConfirmation
    ).toHaveBeenCalledOnce();
    expect(box.message).toBe('*Cotización*');
  });

  it('keeps what was typed on cancel', async () => {
    const box = composer({ message: 'Hola, ya te confirmo' });
    box.$refs.replaceDraftDialog.showConfirmation.mockResolvedValue(false);
    await insert(box);
    expect(box.message).toBe('Hola, ya te confirmo');
  });
});
