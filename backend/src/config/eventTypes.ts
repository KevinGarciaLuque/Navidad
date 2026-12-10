/** Tipos de evento y los textos con los que arranca cada invitación (todo es editable). */
export const EVENT_TYPES = ['boda', 'xv', 'cumpleanos', 'babyshower', 'bautizo', 'graduacion', 'corporativo', 'otro'] as const;
export type EventType = (typeof EVENT_TYPES)[number];

export const THEMES = ['mariposa', 'rosa', 'noche', 'jardin', 'fiesta'] as const;
export type Theme = (typeof THEMES)[number];

interface TypeDefaults {
  encabezado: string;
  frase: string;
  mensaje: string;
  pregunta: string;
  tema: Theme;
  vestimenta: string;
}

export const TYPE_DEFAULTS: Record<EventType, TypeDefaults> = {
  boda: {
    encabezado: 'Nuestra boda',
    frase: 'Estás cordialmente invitado',
    mensaje: 'Con la bendición de Dios y de nuestras familias, queremos compartir contigo el día en que unimos nuestras vidas.',
    pregunta: '¿Qué les deseas a los novios?',
    tema: 'mariposa',
    vestimenta: 'Formal',
  },
  xv: {
    encabezado: 'Mis XV años',
    frase: 'Estás cordialmente invitado',
    mensaje: 'Hay momentos que se sueñan toda la vida. Quiero que me acompañes a celebrar el mío.',
    pregunta: '¿Qué le deseas a la quinceañera?',
    tema: 'rosa',
    vestimenta: 'Formal',
  },
  cumpleanos: {
    encabezado: 'Mi cumpleaños',
    frase: 'Estás invitado a celebrar',
    mensaje: 'Un año más merece celebrarse con la gente que quiero. ¡Te espero!',
    pregunta: '¿Qué le deseas en su cumpleaños?',
    tema: 'fiesta',
    vestimenta: 'Casual',
  },
  babyshower: {
    encabezado: 'Baby shower',
    frase: 'Estás cordialmente invitado',
    mensaje: 'Una nueva vida viene en camino y queremos celebrarlo contigo.',
    pregunta: '¿Qué le deseas al bebé y a sus papás?',
    tema: 'jardin',
    vestimenta: 'Casual',
  },
  bautizo: {
    encabezado: 'Mi bautizo',
    frase: 'Estás cordialmente invitado',
    mensaje: 'Acompáñanos a recibir esta bendición en familia.',
    pregunta: '¿Qué bendición quieres dejarle?',
    tema: 'mariposa',
    vestimenta: 'Formal',
  },
  graduacion: {
    encabezado: 'Mi graduación',
    frase: 'Estás invitado a celebrar',
    mensaje: 'Después de tanto esfuerzo llegó el día. Quiero celebrarlo contigo.',
    pregunta: '¿Qué le deseas en esta nueva etapa?',
    tema: 'noche',
    vestimenta: 'Formal',
  },
  corporativo: {
    encabezado: 'Evento especial',
    frase: 'Te invitamos',
    mensaje: 'Será un gusto contar con tu presencia.',
    pregunta: '¿Qué mensaje quieres compartir con el equipo?',
    tema: 'noche',
    vestimenta: 'Formal de negocios',
  },
  otro: {
    encabezado: 'Celebración',
    frase: 'Estás cordialmente invitado',
    mensaje: 'Queremos compartir contigo este momento especial.',
    pregunta: '¿Qué buenos deseos quieres dejar?',
    tema: 'mariposa',
    vestimenta: '',
  },
};
