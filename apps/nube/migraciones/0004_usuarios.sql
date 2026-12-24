-- Cuentas. Cualquiera puede pedir acceso; solo entra quien el dueño pone en «activo». El dueño es ADMIN_CORREO, no una fila.
CREATE TABLE usuarios (
  correo TEXT PRIMARY KEY, nombre TEXT, nombre_clave TEXT UNIQUE, color TEXT NOT NULL DEFAULT 'cian', mensaje TEXT,
  estado TEXT NOT NULL DEFAULT 'pendiente' CHECK (estado IN ('pendiente', 'activo', 'bloqueado')),
  pedidos INTEGER NOT NULL DEFAULT 0, terminados INTEGER NOT NULL DEFAULT 0,
  creado TEXT NOT NULL, decidido TEXT, visto TEXT
);
CREATE INDEX usuarios_estado ON usuarios (estado);
-- Quien ya usaba la web conserva el acceso.
INSERT INTO usuarios (correo, estado, pedidos, terminados, creado, decidido)
  SELECT c.correo, 'activo', (SELECT COUNT(*) FROM solicitudes s WHERE s.correo = c.correo), (SELECT COUNT(*) FROM solicitudes s WHERE s.correo = c.correo AND s.estado = 'terminada'), MIN(c.creado), MIN(c.creado)
  FROM (SELECT correo, creado FROM equipos UNION ALL SELECT correo, creado FROM solicitudes) c GROUP BY c.correo;
