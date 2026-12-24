-- Aparatos que reciben avisos. Lo que se guarda solo sirve para mandarles avisos cifrados.
CREATE TABLE avisos (
  endpoint TEXT PRIMARY KEY, correo TEXT NOT NULL, p256dh TEXT NOT NULL, auth TEXT NOT NULL, creado TEXT NOT NULL
);
CREATE INDEX avisos_correo ON avisos (correo);
