import { mount } from '@vue/test-utils';
import { createStore } from 'vuex';
import { createI18n } from 'vue-i18n';
import es from 'dashboard/i18n/locale/es/whatsappTemplates.json';
import Modal from '../Modal.vue';

const reminder = {
  id: 'reminder',
  name: 'recordatorio_pre_reserva_privado',
  language: 'es',
  category: 'UTILITY',
  namespace: 'ns_1',
  status: 'APPROVED',
  components: [
    { type: 'HEADER', format: 'IMAGE' },
    {
      type: 'BODY',
      text: 'Hola {{nombre_cliente}}, tu pago vence el {{fecha}}.',
    },
    { type: 'FOOTER', text: 'Equipo de reservas' },
    { type: 'BUTTONS', buttons: [{ type: 'QUICK_REPLY', text: 'Confirmar' }] },
  ],
};

const location = {
  id: 'location',
  name: 'ubicacion_muelle',
  language: 'en_US',
  category: 'MARKETING',
  status: 'APPROVED',
  components: [{ type: 'BODY', text: 'Pier {{1}}' }],
};

const sync = vi.fn();

const mountModal = (props = {}, templates = [reminder, location]) => {
  const store = createStore({
    modules: {
      inboxes: {
        namespaced: true,
        getters: { getFilteredWhatsAppTemplates: () => () => templates },
        actions: { syncTemplates: sync },
      },
    },
  });
  const i18n = createI18n({ legacy: false, locale: 'es', messages: { es } });

  return mount(Modal, {
    props: { show: true, inboxId: 1, ...props },
    global: {
      plugins: [store, i18n],
      stubs: {
        WootModal: { template: '<div><slot /></div>' },
        WootModalHeader: {
          props: ['headerTitle', 'headerContent'],
          template: '<h2>{{ headerTitle }} | {{ headerContent }}</h2>',
        },
        NextButton: false,
        Icon: true,
        FluentIcon: true,
      },
    },
  });
};

const cards = wrapper => wrapper.findAll('[data-test-id="template-card"]');

describe('WhatsApp templates modal', () => {
  it('explains the 24h rule when the window is closed', () => {
    const wrapper = mountModal({ isWindowClosed: true });

    expect(wrapper.find('[data-test-id="window-closed-banner"]').text()).toBe(
      es.WHATSAPP_TEMPLATES.MODAL.WINDOW_CLOSED
    );
    expect(wrapper.find('[data-test-id="window-open-hint"]').exists()).toBe(
      false
    );
  });

  it('shows only the helper line while the window is open', () => {
    const wrapper = mountModal();

    expect(wrapper.find('[data-test-id="window-open-hint"]').text()).toBe(
      es.WHATSAPP_TEMPLATES.MODAL.WINDOW_OPEN
    );
    expect(wrapper.find('[data-test-id="window-closed-banner"]').exists()).toBe(
      false
    );
  });

  it('renders a readable card without technical metadata', () => {
    const [first, second] = cards(mountModal());

    expect(first.find('[data-test-id="template-title"]').text()).toBe(
      'Recordatorio pre-reserva privado'
    );
    expect(
      first.findAll('[data-test-id="template-variable"]').map(v => v.text())
    ).toEqual(['Nombre del cliente', 'Fecha']);
    expect(first.text()).toContain('Adjunto: Imagen');
    expect(first.text()).toContain('Equipo de reservas');
    expect(first.text()).toContain('Confirmar');
    expect(first.text()).not.toContain('{{');
    expect(first.text()).not.toContain('Idioma');
    expect(first.text()).not.toContain('UTILITY');
    expect(second.text()).toContain('Idioma: en_US');
  });

  it.each([
    ['pago', 1],
    ['pre-reserva', 1],
    ['pre_reserva', 1],
    ['ubicacion', 1],
    ['Ubicación', 1],
    ['nada', 0],
  ])('searches title, name and body: %s', async (query, count) => {
    const wrapper = mountModal();

    await wrapper.find('input[type="search"]').setValue(query);

    expect(cards(wrapper)).toHaveLength(count);
  });

  it('offers to refresh when there are no templates', async () => {
    const wrapper = mountModal({}, []);
    const button = wrapper
      .findAll('button')
      .find(candidate => candidate.text() === 'Actualizar');

    await button.trigger('click');

    expect(wrapper.text()).toContain(
      es.WHATSAPP_TEMPLATES.PICKER.NO_TEMPLATES_AVAILABLE
    );
    expect(sync).toHaveBeenCalled();
  });

  it('fills the template with friendly labels and sends it unchanged', async () => {
    const wrapper = mountModal();

    await cards(wrapper)[0].trigger('click');

    expect(wrapper.find('h2').text()).toContain(
      'Completa los datos para enviar: Recordatorio pre-reserva privado'
    );
    expect(wrapper.findAll('label').map(label => label.text())).toEqual([
      'Nombre del cliente',
      'Fecha',
    ]);
    expect(wrapper.text()).toContain('Utilidad');

    const [url, name, date] = wrapper.findAll('input');
    await url.setValue('https://example.com/a.jpg');
    await name.setValue('Ana');

    const preview = () => wrapper.find('[data-test-id="template-preview"]');
    expect(preview().text()).toContain('Ana');
    expect(preview().find('[data-test-id="template-variable"]').text()).toBe(
      'Fecha'
    );

    await date.setValue('sábado');
    await wrapper
      .findAll('button')
      .find(button => button.text() === 'Enviar mensaje')
      .trigger('click');

    expect(wrapper.emitted('onSend')).toEqual([
      [
        {
          message: 'Hola Ana, tu pago vence el sábado.',
          templateParams: {
            name: 'recordatorio_pre_reserva_privado',
            category: 'UTILITY',
            language: 'es',
            namespace: 'ns_1',
            processed_params: {
              body: { nombre_cliente: 'Ana', fecha: 'sábado' },
              header: {
                media_url: 'https://example.com/a.jpg',
                media_type: 'image',
              },
            },
          },
        },
      ],
    ]);
  });
});
