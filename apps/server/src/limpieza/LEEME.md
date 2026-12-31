# Dora: la limpieza de Umbra (2026-12-31, en pruebas)

Página `#/dora` en todas las Umbra (se abre desde Ajustes y, donde haya Oficina, desde su ficha). Es un programa: no usa IA. En la Oficina barre mientras limpia y, cuando no, reparte café.

- **Sola**, una vez al día y nunca con un vídeo en marcha: restos temporales de Umbra (`umbra-…` en la carpeta temporal del equipo) sin tocar desde hace 7 días, y lo que cumple 7 días en su papelera.
- **Pregunta:** piezas del editor de vídeos terminados hace más de 7 días (solo del motor común: se rehacen sin IA), carpetas de `proyectos/` sin vídeo, restos conocidos de `datos/` (lista `RESTOS`) y carpetas de `estilos/` sin ficha. Con el sí van a `datos/papelera/`.
- **Solo avisa:** poco disco (menos de 10 GB, también al crear un vídeo), vídeos parados 30 días y vídeos sin carpeta.
- **No toca nunca:** vídeos finales, ZIP, guiones, voz (`voz/cache`: rehacerla movería los tiempos y se perderían las ediciones), voces clonadas, claves, modelos, estilos ni código. Lo que no reconoce no lo propone.
- **Protecciones:** la interfaz manda el nombre de una propuesta, nunca una ruta; `segura()` rechaza lo que esté fuera o pase por un enlace.
- **Probar:** `npx tsx test/dora.test.ts` y, para verla con datos inventados, `npx tsx test/dora-demo.ts` → http://localhost:4331.
