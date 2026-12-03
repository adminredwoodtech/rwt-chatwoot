import { mount } from '@vue/test-utils';
import HappseaActionsButton from '../HappseaActionsButton.vue';

const dispatch = vi.fn();
const alert = vi.fn();
vi.mock('dashboard/composables/store', () => ({
  useStore: () => ({ dispatch }),
}));
vi.mock('dashboard/composables', () => ({ useAlert: text => alert(text) }));

const HUB = 'https://hub.example.com';

const open = async () => {
  window.chatwootConfig = { happseaHubUrl: HUB };
  vi.resetModules();
  const { default: Component } = await import('../HappseaActionsButton.vue');
  const wrapper = mount(Component, {
    attachTo: document.body,
    props: { conversationId: 7 },
    global: {
      stubs: {
        teleport: true,
        NextButton: { template: '<button><slot /></button>' },
      },
    },
  });
  await wrapper.find('button').trigger('click');
  return wrapper;
};

const post = (wrapper, data, origin = HUB) =>
  window.dispatchEvent(
    new MessageEvent('message', {
      origin,
      source: wrapper.find('iframe').element.contentWindow,
      data: { conversationId: 7, ...data },
    })
  );

describe('HappseaActionsButton', () => {
  afterEach(() => {
    window.chatwootConfig = {};
    dispatch.mockClear();
    alert.mockClear();
  });

  it('renders nothing without a Hub', () => {
    const wrapper = mount(HappseaActionsButton, {
      props: { conversationId: 7 },
    });
    expect(wrapper.find('button').exists()).toBe(false);
  });

  it('closes on a click outside the panel, not on one inside it', async () => {
    const wrapper = await open();
    await wrapper.find('iframe').trigger('click');
    expect(wrapper.find('iframe').exists()).toBe(true);
    await wrapper.find('[role="dialog"]').trigger('click');
    expect(wrapper.find('iframe').exists()).toBe(false);
    wrapper.unmount();
  });

  it('hands the draft to the composer and closes', async () => {
    const wrapper = await open();
    const file = new File(['x'], 'opcion-1.jpg', { type: 'image/jpeg' });
    post(wrapper, {
      type: 'happsea:actions:insert',
      text: '*Opción 1*',
      attachments: [{}],
      files: [file],
    });
    await wrapper.vm.$nextTick();
    expect(wrapper.emitted('insert')).toEqual([
      [{ text: '**Opción 1**', files: [file] }],
    ]);
    expect(wrapper.find('iframe').exists()).toBe(false);
    expect(alert).not.toHaveBeenCalled();
    wrapper.unmount();
  });

  it('closes and reloads the conversation once after sent then close', async () => {
    const wrapper = await open();
    const source = wrapper.find('iframe').element.contentWindow;
    ['happsea:actions:sent', 'happsea:actions:close'].forEach(type =>
      window.dispatchEvent(
        new MessageEvent('message', {
          origin: HUB,
          source,
          data: { type, conversationId: 7 },
        })
      )
    );
    await wrapper.vm.$nextTick();
    expect(wrapper.find('iframe').exists()).toBe(false);
    expect(dispatch).toHaveBeenCalledTimes(1);
    expect(dispatch).toHaveBeenCalledWith('getConversation', 7);
    wrapper.unmount();
  });

  it('stays open for a message from elsewhere', async () => {
    const wrapper = await open();
    post(
      wrapper,
      { type: 'happsea:actions:close' },
      'https://evil.example.com'
    );
    await wrapper.vm.$nextTick();
    expect(wrapper.find('iframe').exists()).toBe(true);
    wrapper.unmount();
  });
});
