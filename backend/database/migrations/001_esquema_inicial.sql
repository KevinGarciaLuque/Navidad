-- Conectar desde el Corazón — esquema inicial
-- Hospital María · Departamento de TIC · Navidad 2026

CREATE TABLE IF NOT EXISTS usuarios (
  id            INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  nombre        VARCHAR(120) NOT NULL,
  correo        VARCHAR(160) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  rol           ENUM('admin','moderador') NOT NULL DEFAULT 'admin',
  estado        ENUM('activo','inactivo') NOT NULL DEFAULT 'activo',
  created_at    DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  UNIQUE KEY uq_usuarios_correo (correo)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS eventos (
  id                       INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  nombre                   VARCHAR(150) NOT NULL,
  descripcion              TEXT NULL,
  pregunta                 VARCHAR(300) NOT NULL,
  codigo_acceso            VARCHAR(32)  NOT NULL,
  capacidad                SMALLINT UNSIGNED NOT NULL,
  estado                   ENUM('borrador','activo','pausado','cerrado','completado','finalizado') NOT NULL DEFAULT 'borrador',
  moderacion_activa        TINYINT(1) NOT NULL DEFAULT 1,
  -- Ejecución única de la celebración: se registra la capacidad con la que se celebró.
  celebracion_ejecutada_at DATETIME(3) NULL,
  celebracion_capacidad    SMALLINT UNSIGNED NULL,
  created_by               INT UNSIGNED NULL,
  created_at               DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at               DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  UNIQUE KEY uq_eventos_codigo (codigo_acceso),
  KEY idx_eventos_estado (estado),
  KEY idx_eventos_created (created_at),
  CONSTRAINT chk_eventos_capacidad CHECK (capacidad BETWEEN 1 AND 500),
  CONSTRAINT fk_eventos_usuario FOREIGN KEY (created_by) REFERENCES usuarios(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS mensajes (
  id                  BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  evento_id           INT UNSIGNED NOT NULL,
  nombre_participante VARCHAR(100) NOT NULL,
  mensaje             VARCHAR(500) NOT NULL,
  color               VARCHAR(20)  NOT NULL,
  -- Índice del espacio en el corazón (0..capacidad-1). NULL si no está colocado.
  posicion            SMALLINT UNSIGNED NULL,
  -- UUID generado por el navegador: evita envíos duplicados involuntarios.
  identificador_envio CHAR(36) NOT NULL,
  estado              ENUM('pendiente','aprobado','rechazado','eliminado') NOT NULL DEFAULT 'pendiente',
  fecha_envio         DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  fecha_aprobacion    DATETIME(3) NULL,
  -- MySQL permite varios NULL en un índice único: solo los mensajes colocados compiten por posición.
  UNIQUE KEY uq_mensajes_evento_posicion (evento_id, posicion),
  UNIQUE KEY uq_mensajes_evento_envio (evento_id, identificador_envio),
  KEY idx_mensajes_evento_estado (evento_id, estado, fecha_envio),
  CONSTRAINT chk_mensajes_posicion CHECK ((estado = 'aprobado') = (posicion IS NOT NULL)),
  CONSTRAINT fk_mensajes_evento FOREIGN KEY (evento_id) REFERENCES eventos(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS configuraciones_evento (
  id                       INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  evento_id                INT UNSIGNED NOT NULL,
  sonido_activo            TINYINT(1) NOT NULL DEFAULT 1,
  volumen                  TINYINT UNSIGNED NOT NULL DEFAULT 70,
  musica_activa            TINYINT(1) NOT NULL DEFAULT 0,
  -- Tiempos en milisegundos
  duracion_animacion       INT UNSIGNED NOT NULL DEFAULT 2200,
  duracion_mensaje         INT UNSIGNED NOT NULL DEFAULT 5000,
  duracion_animacion_final INT UNSIGNED NOT NULL DEFAULT 22000,
  velocidad                ENUM('normal','rapida','auto') NOT NULL DEFAULT 'auto',
  max_caracteres           SMALLINT UNSIGNED NOT NULL DEFAULT 120,
  colores                  JSON NOT NULL,
  tema_visual              VARCHAR(40) NOT NULL DEFAULT 'navidad-premium',
  UNIQUE KEY uq_config_evento (evento_id),
  CONSTRAINT chk_config_volumen CHECK (volumen <= 100),
  CONSTRAINT chk_config_max CHECK (max_caracteres BETWEEN 20 AND 300),
  CONSTRAINT fk_config_evento FOREIGN KEY (evento_id) REFERENCES eventos(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS bitacora (
  id         BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  usuario_id INT UNSIGNED NULL,
  evento_id  INT UNSIGNED NULL,
  accion     VARCHAR(60) NOT NULL,
  detalles   JSON NULL,
  fecha      DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  KEY idx_bitacora_evento_fecha (evento_id, fecha),
  KEY idx_bitacora_usuario (usuario_id),
  CONSTRAINT fk_bitacora_usuario FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE SET NULL,
  CONSTRAINT fk_bitacora_evento  FOREIGN KEY (evento_id)  REFERENCES eventos(id)  ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
