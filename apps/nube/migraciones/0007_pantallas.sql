-- Las pantallas del PC en el celular: la lista de proyectos de cada ordenador, el análisis de Tendencias con el que se pide un
-- vídeo y los proyectos empezados en el PC que su dueño abre desde aquí. Estos son privados: tampoco los ve el administrador.
ALTER TABLE equipos ADD COLUMN proyectos TEXT;
ALTER TABLE solicitudes ADD COLUMN plan TEXT;
ALTER TABLE solicitudes ADD COLUMN privada INTEGER NOT NULL DEFAULT 0;
