-- Multi-cliente (cada cliente ve solo lo suyo) e invitaciones de eventos.

CREATE TABLE IF NOT EXISTS clientes (
  id          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  nombre      VARCHAR(120) NOT NULL,
  telefono    VARCHAR(30)  NULL,
  estado      ENUM('activo','suspendido') NOT NULL DEFAULT 'activo',
  max_eventos SMALLINT UNSIGNED NOT NULL DEFAULT 1,
  -- Último día con acceso. NULL = sin vencimiento.
  vence_el    DATE NULL,
  created_at  DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- cliente_id NULL = pertenece al dueño de la plataforma.
ALTER TABLE usuarios
  MODIFY rol ENUM('admin','moderador','cliente') NOT NULL DEFAULT 'admin',
  ADD COLUMN cliente_id INT UNSIGNED NULL,
  ADD CONSTRAINT fk_usuarios_cliente FOREIGN KEY (cliente_id) REFERENCES clientes(id) ON DELETE CASCADE;

ALTER TABLE eventos
  ADD COLUMN cliente_id INT UNSIGNED NULL,
  ADD CONSTRAINT fk_eventos_cliente FOREIGN KEY (cliente_id) REFERENCES clientes(id) ON DELETE CASCADE;

-- Una invitación por evento; el muro de buenos deseos es el corazón de ese mismo evento.
CREATE TABLE IF NOT EXISTS invitaciones (
  evento_id  INT UNSIGNED NOT NULL PRIMARY KEY,
  slug       VARCHAR(60)  NOT NULL,
  tipo       VARCHAR(30)  NOT NULL,
  publicada  TINYINT(1)   NOT NULL DEFAULT 0,
  contenido  JSON NOT NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  UNIQUE KEY uq_invitaciones_slug (slug),
  CONSTRAINT fk_invitaciones_evento FOREIGN KEY (evento_id) REFERENCES eventos(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS confirmaciones (
  id                  BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  evento_id           INT UNSIGNED NOT NULL,
  nombre              VARCHAR(100) NOT NULL,
  asistira            TINYINT(1) NOT NULL,
  acompanantes        TINYINT UNSIGNED NOT NULL DEFAULT 0,
  nota                VARCHAR(300) NULL,
  -- UUID del navegador: permite al invitado cambiar su respuesta sin duplicarse.
  identificador_envio CHAR(36) NOT NULL,
  created_at          DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at          DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  UNIQUE KEY uq_confirmaciones_envio (evento_id, identificador_envio),
  CONSTRAINT fk_confirmaciones_evento FOREIGN KEY (evento_id) REFERENCES eventos(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Fotos y música subidas por el cliente. Se guardan en la BD porque el disco de Railway es temporal.
CREATE TABLE IF NOT EXISTS archivos (
  id         CHAR(36) NOT NULL PRIMARY KEY,
  evento_id  INT UNSIGNED NOT NULL,
  mime       VARCHAR(40) NOT NULL,
  tamano     INT UNSIGNED NOT NULL,
  datos      MEDIUMBLOB NOT NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  KEY idx_archivos_evento (evento_id),
  CONSTRAINT fk_archivos_evento FOREIGN KEY (evento_id) REFERENCES eventos(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
