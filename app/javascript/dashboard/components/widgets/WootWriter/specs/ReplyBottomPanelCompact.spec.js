import { shallowMount } from '@vue/test-utils';
import { createStore } from 'vuex';
import ReplyBottomPanel from '../ReplyBottomPanel.vue';

vi.mock('activestorage', () => ({ start: () => {} }));
vi.mock('dashboard/composables/useKeyboardEvents', () => ({
  useKeyboardEvents: () => {},
}));
vi.mock('dashboard/composables/useUISettings', () => ({
  useUISettings: () => ({
    setSignatureFlagForInbox: () => {},
    fetchSignatureFlagFromUISettings: () => false,
  }),
}));

const mountPanel = (props = {}) =>
  shallowMount(ReplyBottomPanel, {
    props: {
      compact: true,
      conversationId: 7,
      portalSlug: '',
      inbox: { channel_type: 'Channel::Api' },
      showFileUpload: true,
      showAudioRecorder: true,
      isSendDisabled: true,
      ...props,
    },
    global: {
      plugins: [
        createStore({
          getters: {
            getCurrentAccountId: () => 1,
            'accounts/isFeatureEnabledonAccount': () => () => true,
            'integrations/getUIFlags': () => ({}),
          },
        }),
      ],
      stubs: { teleport: true },
    },
  });

const find = (wrapper, name) => wrapper.find(`[data-test="composer-${name}"]`);

describe('ReplyBottomPanel on a phone', () => {
  it('offers the mic while empty, then a send button without a label', async () => {
    const wrapper = mountPanel();
    expect(find(wrapper, 'mic').exists()).toBe(true);
    expect(find(wrapper, 'send').exists()).toBe(false);

    const onSend = vi.fn();
    await wrapper.setProps({ message: 'Hola', isSendDisabled: false, onSend });
    expect(find(wrapper, 'send').text()).toBe('');
    await find(wrapper, 'send').trigger('click');
    expect(onSend).toHaveBeenCalledOnce();
  });

  it('greys out send when empty and the mic is not available', () => {
    const send = find(mountPanel({ showAudioRecorder: false }), 'send');
    expect(send.attributes('disabled')).toBeDefined();
  });

  it('keeps emoji, template and private note behind +', async () => {
    const toggleEmojiPicker = vi.fn();
    const wrapper = mountPanel({
      enableWhatsAppTemplates: true,
      toggleEmojiPicker,
    });
    const sheet = () => find(wrapper, 'sheet').element.style.display;
    expect(sheet()).toBe('none');

    await find(wrapper, 'more').trigger('click');
    expect(sheet()).toBe('');
    await find(wrapper, 'private-note').trigger('click');
    expect(wrapper.emitted('togglePrivateNote')).toHaveLength(1);
    expect(sheet()).toBe('none');

    await find(wrapper, 'whatsapp-template').trigger('click');
    expect(wrapper.emitted('selectWhatsappTemplate')).toHaveLength(1);
    await find(wrapper, 'emoji').trigger('click');
    expect(toggleEmojiPicker).toHaveBeenCalledOnce();
  });

  it('leaves the desktop bar alone', () => {
    const wrapper = mountPanel({ compact: false });
    expect(find(wrapper, 'more').exists()).toBe(false);
    expect(wrapper.find('.right-wrap').exists()).toBe(true);
  });
});
