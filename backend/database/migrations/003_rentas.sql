-- Voilà: renta de mobiliario, audio y show para eventos.

CREATE TABLE IF NOT EXISTS productos (
  id           INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  categoria    ENUM('mobiliario','audio','show','combo') NOT NULL,
  nombre       VARCHAR(100) NOT NULL,
  descripcion  VARCHAR(300) NOT NULL DEFAULT '',
  -- Lista de lo que incluye (textos).
  incluye      JSON NOT NULL,
  -- Precio en lempiras. NULL = "a cotizar" (en un combo: la suma de sus partes).
  precio       INT UNSIGNED NULL,
  unidad       VARCHAR(40) NOT NULL DEFAULT '',
  -- Variantes con precio propio: [{ "nombre": "5 × 5 m", "precio": 5000 }]
  opciones     JSON NOT NULL,
  -- Solo combos: [{ "productoId": 6, "opcion": "", "cantidad": 1 }]
  componentes  JSON NOT NULL,
  -- Ruta de una foto incluida ("/rentas/x.jpg") o id de una foto subida.
  foto         VARCHAR(120) NOT NULL DEFAULT '',
  por_cantidad TINYINT(1) NOT NULL DEFAULT 0,
  activo       TINYINT(1) NOT NULL DEFAULT 1,
  orden        SMALLINT UNSIGNED NOT NULL DEFAULT 0,
  created_at   DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS reservas (
  id                  INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  nombre              VARCHAR(100) NOT NULL,
  telefono            VARCHAR(30) NOT NULL,
  fecha_evento        DATE NOT NULL,
  lugar               VARCHAR(200) NOT NULL,
  notas               VARCHAR(500) NOT NULL DEFAULT '',
  -- Copia de lo pedido con los precios del momento: cambiar el catálogo no altera reservas hechas.
  detalle             JSON NOT NULL,
  total               INT UNSIGNED NOT NULL DEFAULT 0,
  por_cotizar         TINYINT(1) NOT NULL DEFAULT 0,
  estado              ENUM('nueva','confirmada','completada','cancelada') NOT NULL DEFAULT 'nueva',
  identificador_envio CHAR(36) NOT NULL,
  created_at          DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  UNIQUE KEY uq_reservas_envio (identificador_envio),
  KEY idx_reservas_fecha (fecha_evento)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS fotos_catalogo (
  id         CHAR(36) NOT NULL PRIMARY KEY,
  mime       VARCHAR(40) NOT NULL,
  datos      MEDIUMBLOB NOT NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS ajustes (
  clave VARCHAR(40) NOT NULL PRIMARY KEY,
  valor VARCHAR(200) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Catálogo inicial. Mesas, sillas y manteles quedan "a cotizar" hasta que se les ponga precio en el panel.
INSERT INTO productos (id, categoria, nombre, descripcion, incluye, precio, unidad, opciones, componentes, foto, por_cantidad, orden) VALUES
(1, 'mobiliario', 'Mesas redondas', 'Para tus invitados.', '[]', NULL, 'c/u', '[]', '[]', '', 1, 10),
(2, 'mobiliario', 'Mesas rectangulares', 'Ideales para mesa principal, postres o regalos.', '[]', NULL, 'c/u', '[]', '[]', '', 1, 20),
(3, 'mobiliario', 'Sillas', 'Cómodas y listas para tu evento.', '[]', NULL, 'c/u', '[]', '[]', '', 1, 30),
(4, 'mobiliario', 'Manteles', 'Dale color a cada mesa.', '[]', NULL, 'c/u', '[]', '[]', '', 1, 40),
(5, 'audio', 'Paquete #2 de audio', 'DJ, sonido, pantalla y luces robóticas.',
  '["2 parlantes JBL PRX 800 con sus trípodes","1 bajo doble","1 pantalla de 55 pulgadas","1 portería truss","1 DJ booth","2 luces robóticas beam 230","2 luces de iluminación","DJ y microfonía inalámbrica","Humo","5 horas de servicio"]',
  6000, '5 horas', '[]', '[]', '/rentas/paquete-audio-2.jpg', 0, 20),
(6, 'audio', 'Paquete #3 de audio', 'DJ y sonido con paneles blancos y limonaria.',
  '["2 parlantes JBL PRX 800 con sus trípodes","1 bajo doble","Limonaria","Paneles blancos","1 portería truss","1 DJ booth","2 luces robóticas beam 230","2 luces de iluminación","DJ y microfonía inalámbrica","Humo","5 horas de servicio"]',
  8000, '5 horas', '[]', '[]', '/rentas/paquete-audio-3.jpg', 0, 30),
(7, 'show', 'Pirotecnia fría', 'Fuentes de chispas frías para los momentos especiales.', '[]', NULL, '',
  '[{"nombre":"2 unidades","precio":3500},{"nombre":"4 unidades","precio":6000}]', '[]', '/rentas/pirotecnia.jpg', 0, 10),
(8, 'show', 'Pista de vinil blanco', 'La pista que ilumina el centro de tu fiesta.', '[]', NULL, '',
  '[{"nombre":"3.75 × 3.75 m","precio":3500},{"nombre":"5 × 5 m","precio":5000},{"nombre":"6.25 × 6.25 m","precio":7500}]', '[]', '/rentas/pista-vinil.jpg', 0, 20),
(9, 'show', 'Letras personalizadas para la pista', 'Entre L 1,000 y L 2,000 según el tamaño.', '[]', NULL, '', '[]', '[]', '', 0, 30),
(10, 'show', 'Cámara 360', 'Videos en 360° que tus invitados se llevan.',
  '["Servicio por 2 horas","Videos ilimitados","Accesorios","Marco para tu video","Máquina de burbujas","Máquina de humo"]',
  5500, '2 horas', '[]', '[]', '/rentas/camara-360.jpg', 0, 40),
(11, 'combo', 'Combo Fiesta Completa', 'Música, pista, chispas y cámara 360 en un solo paquete.', '[]', NULL, '', '[]',
  '[{"productoId":6,"opcion":"","cantidad":1},{"productoId":8,"opcion":"5 × 5 m","cantidad":1},{"productoId":7,"opcion":"2 unidades","cantidad":1},{"productoId":10,"opcion":"","cantidad":1}]',
  '/rentas/pirotecnia.jpg', 0, 10);
