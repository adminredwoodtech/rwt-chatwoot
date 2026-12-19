import {
  humanizeTemplateName,
  humanizeVariableName,
  parseTemplateBodySegments,
} from '../whatsappTemplateDisplay';

describe('humanizeTemplateName', () => {
  it.each([
    ['recordatorio_pre_reserva_privado', 'Recordatorio pre-reserva privado'],
    ['confirmacion-ubicacion', 'Confirmación ubicación'],
    ['numero_dia_embarcacion', 'Número día embarcación'],
    ['HELLO__world_v2', 'Hello world v2'],
    ['', ''],
  ])('%s → %s', (name, expected) => {
    expect(humanizeTemplateName(name)).toBe(expected);
  });
});

describe('humanizeVariableName', () => {
  it.each([
    ['nombre_cliente', 'Nombre del cliente'],
    ['nombre_embarcacion', 'Embarcación'],
    ['destino', 'Destino'],
    ['fecha', 'Fecha'],
    ['numero_personas', 'Número de personas'],
    ['ventana', 'Tiempo límite'],
    ['monto', 'Valor'],
    ['valor', 'Valor'],
    ['1', 'Dato 1'],
    ['hora_salida', 'Hora salida'],
  ])('%s → %s', (key, expected) => {
    expect(humanizeVariableName(key)).toBe(expected);
  });
});

describe('parseTemplateBodySegments', () => {
  it('splits text and variables, keeping the parameter key', () => {
    expect(
      parseTemplateBodySegments('Hola {{nombre_cliente}}, dato {{1}}.')
    ).toEqual([
      { type: 'text', text: 'Hola ' },
      {
        type: 'variable',
        key: 'nombre_cliente',
        label: 'Nombre del cliente',
      },
      { type: 'text', text: ', dato ' },
      { type: 'variable', key: '1', label: 'Dato 1' },
      { type: 'text', text: '.' },
    ]);
  });

  it('handles bodies without variables, HTML and empty input', () => {
    expect(parseTemplateBodySegments('<b>Hola</b>')).toEqual([
      { type: 'text', text: '<b>Hola</b>' },
    ]);
    expect(parseTemplateBodySegments(undefined)).toEqual([]);
  });
});
