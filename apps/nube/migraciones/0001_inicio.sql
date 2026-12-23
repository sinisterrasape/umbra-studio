CREATE TABLE nodo (
  id INTEGER PRIMARY KEY CHECK (id = 1), visto TEXT, catalogo TEXT, huella TEXT
);
INSERT INTO nodo (id) VALUES (1);

-- propia = 1: la pide el administrador y su PC la procesa. propia = 0: de otra persona; nunca genera órdenes.
CREATE TABLE solicitudes (
  id TEXT PRIMARY KEY, correo TEXT NOT NULL, propia INTEGER NOT NULL,
  estilo TEXT NOT NULL, estilo_nombre TEXT NOT NULL, titulo TEXT NOT NULL, origen TEXT NOT NULL, opciones TEXT NOT NULL,
  estado TEXT NOT NULL CHECK (estado IN ('pendiente', 'en_espera', 'enviada', 'en_marcha', 'terminada', 'anulada', 'error')),
  detalle TEXT, documento TEXT, aviso TEXT, sin_espacio INTEGER NOT NULL DEFAULT 0,
  creado TEXT NOT NULL, actualizado TEXT NOT NULL
);
CREATE INDEX solicitudes_correo ON solicitudes (correo, creado);

CREATE TABLE ordenes (
  id INTEGER PRIMARY KEY AUTOINCREMENT, solicitud TEXT NOT NULL, tipo TEXT NOT NULL, datos TEXT NOT NULL,
  estado TEXT NOT NULL DEFAULT 'pendiente' CHECK (estado IN ('pendiente', 'entregada', 'hecha', 'error', 'anulada')),
  mensaje TEXT, creado TEXT NOT NULL
);
CREATE INDEX ordenes_estado ON ordenes (estado);
CREATE INDEX ordenes_solicitud ON ordenes (solicitud);

CREATE TABLE archivos (
  id TEXT PRIMARY KEY, solicitud TEXT NOT NULL, ruta TEXT NOT NULL, nombre TEXT NOT NULL, tipo TEXT NOT NULL, tam INTEGER NOT NULL,
  subida TEXT, estado TEXT NOT NULL DEFAULT 'subiendo' CHECK (estado IN ('subiendo', 'listo')),
  creado TEXT NOT NULL, caduca TEXT NOT NULL
);
CREATE INDEX archivos_solicitud ON archivos (solicitud);
