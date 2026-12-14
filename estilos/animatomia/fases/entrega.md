# Fase · Render final y entrega (Animatomía)

Equivale a la fase D de `PROTOCOLO.md` (léelo por rangos). El usuario ya aprobó la prueba, y con ello el render
en alta. Lee `ESTADO.md` y aplica las notas pendientes.

1. Espacio: borra `out/prueba_baja.mp4` y temporales de `out/` (no `out/escena.json`). Hacen falta ~10 GB libres
   para los fotogramas de Blender en 1080p.
2. Relee la narración completa (un `python -c` que imprima solo los textos de `public/audio/guion.json`) y comprueba
   que cada cifra coincide con su tarjeta y su fuente.
3. Escribe `descripcion.txt` en la carpeta de trabajo: título, resumen de 2 líneas con gancho, capítulos por bloque
   (con tiempos de `guion_para_aprobar.md`), fuentes de las cifras y **créditos** de todos los modelos, texturas,
   HDRI y clips con licencia CC-BY (autor, título, link y licencia). Hashtags: 3–5.
4. Actualiza `ESTADO.md` → «terminado» y la lista de recursos descargados.

**No renderices ni borres recursos:** al terminar tú, la plataforma lanza en la GPU `npm run blender-hd` y
`npm run master` y mueve el máster y la descripción a `renders/`. Los modelos y texturas descargados se borran
solo cuando el usuario lo confirme (`npm run limpiar-recursos`). No hagas commit, push ni cambios en la skill.
