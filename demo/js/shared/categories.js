// Nombres y colores de las categorías para la interfaz.
// (El motor del servidor tiene las instrucciones de escritura; una prueba
// comprueba que ambas listas tienen las mismas categorías.)
export const CATEGORY_META = [
  { id: 'romantica', label: 'Romántica', color: '#d9a7a0' },
  { id: 'amorosa', label: 'Amorosa', color: '#e0b48a' },
  { id: 'intensa', label: 'Intensa', color: '#c97b6b' },
  { id: 'reflexiva', label: 'Reflexiva', color: '#8fa7c9' },
  { id: 'nostalgica', label: 'Nostálgica', color: '#c9a86a' },
  { id: 'divertida', label: 'Divertida', color: '#e6c55a' },
  { id: 'agradecimiento', label: 'Agradecimiento', color: '#b9c98a' },
  { id: 'poetica', label: 'Poética', color: '#a99be0' },
  { id: 'futuro', label: 'Sobre el futuro', color: '#7fc4c0' },
  { id: 'pequenos_detalles', label: 'Pequeños detalles', color: '#d8c3a5' },
  { id: 'personalidad', label: 'Sobre ella', color: '#e3a3c0' },
  { id: 'relacion', label: 'Sobre nosotros', color: '#c9b37f' },
  { id: 'complicidad', label: 'Complicidad', color: '#e0a060' },
  { id: 'distancia', label: 'La distancia', color: '#8ab0d8' },
  { id: 'admiracion', label: 'Admiración', color: '#f0c674' },
  { id: 'apoyo', label: 'Apoyo', color: '#9cc3a5' },
  { id: 'motivacion', label: 'Motivación', color: '#e8a54b' },
  { id: 'coqueteo', label: 'Coqueteo', color: '#d98a8a' },
  { id: 'atraccion', label: 'Atracción', color: '#b86f6f' },
  { id: 'sorpresa', label: 'Sorpresa', color: '#9fd3e6' },
  { id: 'recuerdo_mes', label: 'Recuerdo del mes', color: '#d4af6a', special: true },
  { id: 'carta_futuro', label: 'Carta del futuro', color: '#7fc4c0', special: true },
  { id: 'special', label: 'Carta especial', color: '#f2d39b', special: true },
  { id: 'future', label: 'Carta del futuro', color: '#7fc4c0', special: true },
  { id: 'monthly', label: 'Recuerdo del mes', color: '#d4af6a', special: true },
];

export const MEMORY_CATEGORIES = [
  ['primeros_momentos', 'Primeros momentos'],
  ['momentos_divertidos', 'Momentos divertidos'],
  ['conversaciones', 'Conversaciones'],
  ['fechas_especiales', 'Fechas especiales'],
  ['cosas_que_le_gustan', 'Cosas que le gustan'],
  ['cosas_que_admiro', 'Cosas que admiro de ella'],
  ['bromas_internas', 'Bromas internas'],
  ['experiencias', 'Experiencias'],
  ['suenos_compartidos', 'Sueños compartidos'],
  ['pequenos_detalles', 'Pequeños detalles'],
  ['complicidad', 'Complicidad'],
];

export function categoryMeta(id) {
  return CATEGORY_META.find((c) => c.id === id) || { id, label: 'Carta', color: '#d4af6a' };
}

export const KIND_LABEL = { daily: 'Carta del día', special: 'Carta especial', future: 'Carta del futuro', monthly: 'Recuerdo del mes' };
