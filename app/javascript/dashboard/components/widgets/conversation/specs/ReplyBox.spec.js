import { shallowMount, flushPromises } from '@vue/test-utils';
import { createStore } from 'vuex';
import ReplyBox from '../ReplyBox.vue';

vi.mock('dashboard/composables/useCopilotReply', () => ({
  useCopilotReply: () => ({
    isActive: { value: false },
    isButtonDisabled: { value: false },
    showEditor: { value: false },
    editorTransitionKey: { value: 'rich' },
    reset: () => {},
  }),
}));
vi.mock('dashboard/composables/useCaptain', () => ({
  useCaptain: () => ({ captainTasksEnabled: { value: false } }),
}));
vi.mock('dashboard/composables', () => ({
  useAlert: () => {},
  useTrack: () => {},
}));

const send = vi.fn();

const buildStore = uiSettings =>
  createStore({
    getters: {
      getUISettings: () => uiSettings,
      getSelectedChat: () => ({
        id: 1,
        inbox_id: 1,
        can_reply: true,
        messages: [],
        meta: { sender: {} },
      }),
      getMessageSignature: () => '',
      getCurrentUser: () => ({ name: 'Agent' }),
      getLastEmailInSelectedChat: () => null,
      getCurrentAccountId: () => 1,
      'globalConfig/get': () => ({}),
      'accounts/isFeatureEnabledonAccount': () => () => false,
      'inboxes/getInbox': () => () => ({ channel_type: 'Channel::Api' }),
      'inboxes/getWhatsAppTemplates': () => () => [],
      'contacts/getContact': () => () => ({}),
      'draftMessages/get': () => () => '',
      'draftMessages/getReplyEditorMode': () => () => 'REPLY',
    },
    actions: {
      createPendingMessageAndSend: send,
      'draftMessages/set': () => {},
      'draftMessages/delete': () => {},
    },
  });

describe('ReplyBox send hotkey', () => {
  let wrapper;

  const mountReplyBox = async (uiSettings = {}) => {
    wrapper = shallowMount(ReplyBox, {
      attachTo: document.body,
      global: {
        plugins: [buildStore(uiSettings)],
        stubs: { Transition: false, WootMessageEditor: false, Editor: false },
        mocks: { $route: { params: {}, name: '' } },
      },
    });
    await flushPromises();
    const editor = wrapper.element.querySelector('.ProseMirror');
    editor.dispatchEvent(new FocusEvent('focus'));
    wrapper
      .findComponent({ name: 'Editor' })
      .vm.$emit('update:modelValue', 'Hola');
    await flushPromises();
    return editor;
  };

  const pressEnter = async (editor, options = {}) => {
    const event = new KeyboardEvent('keydown', {
      key: 'Enter',
      code: 'Enter',
      keyCode: 13,
      bubbles: true,
      cancelable: true,
      ...options,
    });
    editor.dispatchEvent(event);
    await flushPromises();
    return event;
  };

  const paragraphs = editor => editor.querySelectorAll('p, br').length;
  const sendLabel = () =>
    wrapper.findComponent({ name: 'ReplyBottomPanel' }).props('sendButtonText');

  // ReplyBox renders a fragment, so its keyboard mixin cannot unbind on unmount.
  // Remove those listeners here to stop one test's reply box answering the next.
  let addListener;
  beforeEach(() => {
    addListener = vi.spyOn(document, 'addEventListener');
  });
  afterEach(() => {
    wrapper.unmount();
    addListener.mock.calls.forEach(([type, handler]) =>
      document.removeEventListener(type, handler)
    );
    addListener.mockRestore();
  });

  it('sends on Enter when the agent has no settings', async () => {
    const editor = await mountReplyBox();

    await pressEnter(editor);

    expect(send).toHaveBeenCalledTimes(1);
    expect(sendLabel()).toBe('Send (↵)');
  });

  it('adds a new line on Shift+Enter without sending', async () => {
    const editor = await mountReplyBox();
    const before = paragraphs(editor);

    await pressEnter(editor, { shiftKey: true });

    expect(send).not.toHaveBeenCalled();
    expect(paragraphs(editor)).toBeGreaterThan(before);
  });

  it.each([{ isComposing: true }, { keyCode: 229 }])(
    'does not send while composing (%o)',
    async options => {
      const editor = await mountReplyBox();

      await pressEnter(editor, options);

      expect(send).not.toHaveBeenCalled();
    }
  );

  it('keeps Cmd/Ctrl+Enter for agents who opted out', async () => {
    const editor = await mountReplyBox({ editor_message_key: 'cmd_enter' });

    await pressEnter(editor);

    expect(send).not.toHaveBeenCalled();
    expect(sendLabel()).not.toBe('Send (↵)');
  });
});

// HAPPSEA: the single-row phone composer.
describe('ReplyBox on a phone', () => {
  let wrapper;

  beforeEach(() => {
    send.mockClear();
    // jsdom has no layout; the editor measures it to keep the cursor in view.
    const rect = { top: 0, bottom: 0, left: 0, right: 0 };
    [Range.prototype, Text.prototype].forEach(proto => {
      proto.getClientRects = () => [rect];
      proto.getBoundingClientRect = () => rect;
    });
    window.matchMedia = () => ({
      matches: true,
      addEventListener: () => {},
      removeEventListener: () => {},
    });
  });
  afterEach(() => {
    wrapper.unmount();
    delete window.matchMedia;
  });

  const mountPhone = async () => {
    wrapper = shallowMount(ReplyBox, {
      attachTo: document.body,
      global: {
        plugins: [buildStore({})],
        stubs: { Transition: false, WootMessageEditor: false, Editor: false },
        mocks: { $route: { params: {}, name: '' } },
      },
    });
    await flushPromises();
    return wrapper.element.parentElement.querySelector('.ProseMirror');
  };

  it('has no mode tabs and a one-line placeholder', async () => {
    const editor = await mountPhone();
    expect(wrapper.findComponent({ name: 'ReplyTopPanel' }).exists()).toBe(
      false
    );
    expect(editor.querySelector('[data-placeholder]').dataset.placeholder).toBe(
      'Escribe un mensaje…'
    );
  });

  it('breaks the line on Enter instead of sending', async () => {
    const editor = await mountPhone();
    editor.dispatchEvent(new FocusEvent('focus'));
    wrapper
      .findComponent({ name: 'Editor' })
      .vm.$emit('update:modelValue', 'Hola');
    await flushPromises();
    const event = new KeyboardEvent('keydown', {
      key: 'Enter',
      code: 'Enter',
      keyCode: 13,
      bubbles: true,
      cancelable: true,
    });
    editor.dispatchEvent(event);
    await flushPromises();

    expect(send).not.toHaveBeenCalled();
    expect(event.defaultPrevented).toBe(true);
    expect(editor.querySelectorAll('p')).toHaveLength(1);
    expect(editor.querySelector('br')).not.toBeNull();
  });

  it('shows a note chip that goes back to reply', async () => {
    await mountPhone();
    wrapper
      .findComponent({ name: 'ReplyBottomPanel' })
      .vm.$emit('togglePrivateNote');
    await flushPromises();
    expect(wrapper.find('.private-note-chip').text()).toContain('Nota privada');
    expect(wrapper.find('.reply-box').classes()).toContain('is-private');

    await wrapper.find('.private-note-chip button').trigger('click');
    await flushPromises();
    expect(wrapper.find('.private-note-chip').exists()).toBe(false);
  });
});
