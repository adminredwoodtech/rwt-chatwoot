import { mount, flushPromises } from '@vue/test-utils';
import { createStore } from 'vuex';
import HappseaMobileHeader from '../HappseaMobileHeader.vue';
import { emitter } from 'shared/helpers/mitt';
import { hubUnread } from 'shared/helpers/mobileViewport';
import { CMD_RESOLVE_CONVERSATION } from 'dashboard/helper/commandbar/events';

const api = vi.hoisted(() => ({
  getAiStatus: vi.fn(),
  pauseAi: vi.fn(),
  resumeAi: vi.fn(),
}));
const push = vi.hoisted(() => vi.fn());
const updateUISettings = vi.hoisted(() => vi.fn());
vi.mock('dashboard/api/conversations', () => ({ default: api }));
vi.mock('vue-router', () => ({ useRouter: () => ({ push }) }));
vi.mock('dashboard/composables', () => ({ useAlert: () => {} }));
vi.mock('dashboard/composables/useUISettings', () => ({
  useUISettings: () => ({ updateUISettings }),
}));

const toggleStatus = vi.fn();
let wrapper;

const mountHeader = async (chat = {}) => {
  wrapper = mount(HappseaMobileHeader, {
    props: {
      chat: { id: 7, status: 'open', ...chat },
      contact: { name: 'Cliente #155' },
      inbox: { channel_type: 'Channel::Whatsapp', name: 'Ventas' },
      backUrl: '/list',
      showBackButton: true,
    },
    global: {
      plugins: [createStore({ actions: { toggleStatus } })],
      stubs: {
        teleport: true,
        Avatar: true,
        ResolveAction: true,
        HappseaReportButton: true,
        Dialog: {
          props: ['title'],
          emits: ['confirm'],
          methods: { open() {}, close() {} },
          template:
            '<div class="dialog">{{ title }}<button class="ok" @click="$emit(\'confirm\')" /></div>',
        },
      },
    },
  });
  await flushPromises();
  return wrapper;
};
const find = name => wrapper.find(`[data-test="header-${name}"]`);
const subtitle = () => find('subtitle').text().replace(/\s+/g, ' ');

describe('HappseaMobileHeader', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.chatwootConfig = { happseaAiControlEnabled: true };
    api.getAiStatus.mockResolvedValue({ data: { ai_active: false } });
    api.resumeAi.mockResolvedValue({});
  });
  afterEach(() => {
    wrapper.unmount();
    window.chatwootConfig = {};
    hubUnread.value = false;
  });

  it('says the channel and that the AI is paused', async () => {
    await mountHeader();
    expect(subtitle()).toBe('WhatsApp · IA pausada');
  });

  it('asks before resuming the AI', async () => {
    await mountHeader();
    await find('ai').trigger('click');
    expect(wrapper.find('.dialog').text()).toContain('¿Reanudar IA?');
    expect(api.resumeAi).not.toHaveBeenCalled();

    await wrapper.find('.ok').trigger('click');
    await flushPromises();
    expect(api.resumeAi).toHaveBeenCalledWith(7);
    expect(subtitle()).toBe('WhatsApp · IA activa');
  });

  it('goes back, shows Hub notices and opens the contact', async () => {
    await mountHeader();
    expect(find('unread').exists()).toBe(false);
    hubUnread.value = true;
    await flushPromises();
    expect(find('unread').exists()).toBe(true);

    await find('back').trigger('click');
    expect(push).toHaveBeenCalledWith('/list');
    await find('contact').trigger('click');
    expect(updateUISettings).toHaveBeenCalledWith(
      expect.objectContaining({ is_contact_sidebar_open: true })
    );
  });

  it('keeps resolve and pending one tap into the menu', async () => {
    const resolve = vi.fn();
    emitter.on(CMD_RESOLVE_CONVERSATION, resolve);
    await mountHeader();
    await find('menu').trigger('click');
    await find('resolve').trigger('click');
    expect(resolve).toHaveBeenCalledOnce();
    expect(find('sheet').exists()).toBe(false);

    await find('menu').trigger('click');
    await find('pending').trigger('click');
    expect(toggleStatus).toHaveBeenCalledWith(expect.anything(), {
      conversationId: 7,
      status: 'pending',
    });
    emitter.off(CMD_RESOLVE_CONVERSATION, resolve);
  });

  it('offers to reopen a resolved conversation', async () => {
    await mountHeader({ status: 'resolved' });
    expect(subtitle()).toContain('Resuelta');
    await find('menu').trigger('click');
    expect(find('reopen').exists()).toBe(true);
    expect(find('resolve').exists()).toBe(false);
  });
});
