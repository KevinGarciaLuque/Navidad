/** Contenido institucional tomado de la presentación «Conectar desde el Corazón». */
export const CONTENT = {
  institucion: 'Hospital María',
  departamento: 'Departamento de TIC',
  temporada: 'Navidad 2026',
  titulo: 'Conectar desde el Corazón',
  subtitulo: 'Solidaridad y Humanismo',
  lema: 'Pequeños gestos pueden hacer grandes diferencias.',
  encuentro: 'Un encuentro para conectar',
  significado:
    'Conectar desde el corazón significa mirar más allá de nuestras propias obligaciones, reconocer las necesidades de quienes nos rodean y comprender que un pequeño gesto puede hacer una gran diferencia.',
  valores: [
    {
      id: 'solidaridad',
      nombre: 'Solidaridad',
      resumen: 'Estar disponibles para los demás.',
      puntos: [
        'Estar disponibles cuando un compañero necesita ayuda.',
        'Compartir nuestros conocimientos y experiencias.',
        'Apoyar a quien atraviesa una dificultad.',
        'No ser indiferentes ante las necesidades de los demás.',
      ],
    },
    {
      id: 'humanismo',
      nombre: 'Humanismo',
      resumen: 'Reconocer el valor de cada persona.',
      puntos: [
        'Tratar a cada persona con dignidad y respeto.',
        'Escuchar con empatía y sin juzgar.',
        'Comprender que todos tenemos situaciones personales.',
        'Recordar que las personas son más importantes que cualquier pendiente.',
      ],
    },
  ],
  reflexion: {
    solidaridad: 'La Solidaridad se demuestra cuando extendemos nuestra mano;',
    humanismo: 'el Humanismo, cuando lo hacemos reconociendo el valor de la persona que tenemos enfrente.',
  },
  pregunta:
    '¿Qué pequeño gesto puedo hacer desde mi puesto de trabajo para conectar desde el corazón con las personas que me rodean?',
  invitacion: 'Escribe tu respuesta en un Post-it y colócala en nuestro corazón colectivo.',
  oportunidad: {
    titulo: 'Cada mensaje es una oportunidad',
    texto: [
      'Cada uno de estos mensajes representa una oportunidad para hacer algo diferente.',
      'No necesitamos grandes recursos ni grandes acciones para demostrar nuestros valores. Muchas veces, lo que más necesita alguien es sentirse escuchado, comprendido y acompañado.',
    ],
  },
  conexiones: {
    titulo: 'Y tú, ¿con quién quieres conectar?',
    items: [
      { id: 'companeros', nombre: 'Con mis compañeros de trabajo', texto: 'La solidaridad empieza en la manera en que nos apoyamos cada día.' },
      { id: 'familia', nombre: 'Con mi familia', texto: 'El cariño, la paciencia y la escucha también construyen conexiones.' },
      { id: 'jesus', nombre: 'Con Jesús', texto: 'En Él encontramos el ejemplo de amor, servicio y compasión.' },
    ],
  },
  compartamos: {
    titulo: 'Compartamos',
    texto: 'Conectar desde el corazón también significa compartir, disfrutar y crear espacios para estar juntos.',
  },
  versiculo: {
    cita: 'Filipenses 2:4',
    texto: '«No mirando cada uno por lo suyo propio, sino cada cual también por lo de los otros».',
  },
  confirmacion: {
    titulo: '¡Gracias por conectar desde el corazón!',
    texto: 'Tu pequeño gesto puede hacer una gran diferencia.',
  },
  avisoPacientes: 'Por respeto y confidencialidad, no incluyas nombres ni información de pacientes.',
} as const;
