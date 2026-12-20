# Fase · Análisis del vídeo de referencia (100 vs 100)

Equivale al «Paso 0 bis» de la skill (remake) y a la «Pausa A» (encuesta) de la sesión S1 de `PROTOCOLO.md`.
La plataforma ya hizo el paso 3 de S1: creó tu carpeta de trabajo con `nuevo_video.py` de la skill (plantilla,
`npm ci` y comprobación de herramientas); no lo repitas. También hizo el paso 1 del «Paso 0 bis»: el vídeo de
referencia, `original.info.json` y los subtítulos del idioma original (`<idioma>-orig`) ya están en la carpeta
de entrada, con la transcripción en `transcripcion.txt`.

1. Lee `PROTOCOLO.md` de la skill solo por rangos: `grep -n "^## " PROTOCOLO.md` y lee «Reglas de contexto» y
   «S1». En `SKILL.md`, lee con `grep -n` y rangos «Paso 0 bis», «Paso 0 · Encuesta inicial» y «Principios
   del formato». Nunca enteros.
2. Mira el material de entrada: `RESUMEN.md`, `hoja_fotogramas.jpg` (24 fotogramas en orden) y
   `transcripcion.txt`. Abre fotogramas sueltos solo si necesitas ampliar algo.
3. Escribe `analisis.md` en tu carpeta de trabajo, siguiendo el modelo
   `references/ejemplo-experimento-004/analisis_referencia.md` (léelo por rangos): título, duración,
   estructura por actos con minutos, personajes, reto y condición de victoria, giros, cifras y desenlace.
4. Al final de `analisis.md`, añade la **ENCUESTA INICIAL** con cada respuesta ya rellenada con tu propuesta
   (adaptación cultural Latinoamérica general, duración la del original, fidelidad «igual, adaptado»).
   **Idioma, voz, formatos e idiomas adicionales ya los eligió el usuario en Umbra** (arriba y en
   `umbra_opciones.json`): ponlos tal cual en la encuesta, sin proponer otros, el `GOAL.kind` que propones y un concepto de 5 líneas (lados,
   reto, giro, desenlace previsto y duración). Marca con **⚠** lo que necesite decisión del usuario.
5. Rellena la cabecera y «Decisiones» de `ESTADO.md`.

No escribas código de la simulación todavía. El usuario aprobará el análisis o contestará con cambios.
