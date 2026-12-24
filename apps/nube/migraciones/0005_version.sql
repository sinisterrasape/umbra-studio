-- Versión de Umbra de cada PC (lo último que contó) y si su dueño ha pedido actualizarla desde la web.
ALTER TABLE equipos ADD COLUMN version TEXT;
ALTER TABLE equipos ADD COLUMN actualizar TEXT;
