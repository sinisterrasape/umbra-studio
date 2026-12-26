-- Publisher: lo último que contó cada PC (canales, publicaciones y vídeos listos) y si su dueño lo está mirando ahora.
-- El permiso de YouTube nunca llega aquí: se queda cifrado en el PC.
ALTER TABLE equipos ADD COLUMN publisher TEXT;
ALTER TABLE equipos ADD COLUMN mirando TEXT;
-- Lo que se pide al PC desde el celular. Se borra al día siguiente.
CREATE TABLE pedidos_pc (
  id TEXT PRIMARY KEY, correo TEXT NOT NULL, tipo TEXT NOT NULL, datos TEXT NOT NULL,
  estado TEXT NOT NULL DEFAULT 'pendiente' CHECK (estado IN ('pendiente', 'entregado', 'hecho', 'error', 'anulado')),
  respuesta TEXT, creado TEXT NOT NULL
);
CREATE INDEX pedidos_pc_correo ON pedidos_pc (correo, estado);
-- Miniaturas pequeñas (JPG en base64) de lo que sale en las listas.
CREATE TABLE fotos (correo TEXT NOT NULL, clave TEXT NOT NULL, datos TEXT NOT NULL, PRIMARY KEY (correo, clave));
