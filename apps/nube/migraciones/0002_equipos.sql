-- Un PC por persona. El del dueño se identifica con NODO_CLAVE; los demás, con la huella SHA-256 de su clave.
-- El catálogo se vuelve a publicar solo en la siguiente vuelta del PC.
CREATE TABLE equipos (
  correo TEXT PRIMARY KEY, clave TEXT UNIQUE, visto TEXT, catalogo TEXT, huella TEXT, creado TEXT NOT NULL
);
DROP TABLE nodo;
