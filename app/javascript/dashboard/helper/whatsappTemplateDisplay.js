// Turns Meta's technical template metadata into the Spanish wording staff read.
// Display only: none of this may reach the send payload.
import { processVariable } from './templateHelper';

const ACCENTED_WORDS = {
  dia: 'día',
  dias: 'días',
  numero: 'número',
  telefono: 'teléfono',
  catalogo: 'catálogo',
  proximo: 'próximo',
  proxima: 'próxima',
  ultimo: 'último',
  ultima: 'última',
  codigo: 'código',
  metodo: 'método',
  politica: 'política',
};

// Prefixes that Spanish writes hyphenated: "pre_reserva" → "pre-reserva".
const HYPHENATED_PREFIXES = ['pre', 'pos', 'post'];

const VARIABLE_LABELS = {
  nombre_cliente: 'Nombre del cliente',
  nombre_embarcacion: 'Embarcación',
  destino: 'Destino',
  fecha: 'Fecha',
  numero_personas: 'Número de personas',
  ventana: 'Tiempo límite',
  monto: 'Valor',
  valor: 'Valor',
};

const capitalize = text => text.charAt(0).toUpperCase() + text.slice(1);

// confirmacion → confirmación, ubicacion → ubicación, revision → revisión
const accentWord = word =>
  ACCENTED_WORDS[word] || word.replace(/([cs])ion$/, '$1ión');

const toWords = value => {
  const words = String(value || '')
    .toLowerCase()
    .split(/[_\-\s]+/)
    .filter(Boolean);

  return words.reduce((result, word) => {
    const previous = result[result.length - 1];
    if (HYPHENATED_PREFIXES.includes(previous)) {
      result[result.length - 1] = `${previous}-${accentWord(word)}`;
    } else {
      result.push(accentWord(word));
    }
    return result;
  }, []);
};

export const humanizeTemplateName = name => capitalize(toWords(name).join(' '));

export const humanizeVariableName = key => {
  const trimmed = String(key ?? '').trim();
  if (/^\d+$/.test(trimmed)) return `Dato ${trimmed}`;

  return (
    VARIABLE_LABELS[trimmed.toLowerCase()] || humanizeTemplateName(trimmed)
  );
};

export const parseTemplateBodySegments = body => {
  // The capture group makes split() alternate text and variable names.
  return String(body || '')
    .split(/({{[^}]+}})/g)
    .map((part, index) => {
      if (index % 2 === 0) return { type: 'text', text: part };

      // Same key the parser uses in processed_params.
      const key = processVariable(part);
      return { type: 'variable', key, label: humanizeVariableName(key) };
    })
    .filter(segment => segment.type === 'variable' || segment.text);
};
