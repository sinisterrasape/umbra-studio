# Fase · Análisis del vídeo de referencia (100 vs 100)

Equivale al «Paso 0 bis» de la skill (remake) y a la «Pausa A» (encuesta) de la sesión S1 de `PROTOCOLO.md`.
El proyecto ya está creado: tu carpeta de trabajo es una copia de `template/` con `npm ci` hecho (no ejecutes
`nuevo_video.py`). El vídeo de referencia ya está descargado y preparado en la carpeta de entrada.

1. Lee `PROTOCOLO.md` de la skill solo por rangos: `grep -n "^## " PROTOCOLO.md` y lee «Reglas de contexto» y
   «S1». En `SKILL.md`, lee con `grep -n` y rangos «Paso 0 bis», «Paso 0 · Encuesta inicial» y «Principios
   del formato». Nunca enteros.
2. Mira el material de entrada: `RESUMEN.md`, `hoja_fotogramas.jpg` (24 fotogramas en orden) y
   `transcripcion.txt`. Abre fotogramas sueltos solo si necesitas ampliar algo.
3. Escribe `analisis.md` en tu carpeta de trabajo, siguiendo el modelo
   `references/ejemplo-experimento-004/analisis_referencia.md` (léelo por rangos): título, duración,
   estructura por actos con minutos, personajes, reto y condición de victoria, giros, cifras y desenlace.
4. Al final de `analisis.md`, añade la **ENCUESTA INICIAL** con cada respuesta ya rellenada con tu propuesta
   (adaptación cultural Latinoamérica general y voz `es-MX-JorgeNeural` por defecto, duración la del
   original, fidelidad «igual, adaptado»), el `GOAL.kind` que propones y un concepto de 5 líneas (lados,
   reto, giro, desenlace previsto y duración). Marca con **⚠** lo que necesite decisión del usuario.
5. Rellena la cabecera y «Decisiones» de `ESTADO.md`.

No escribas código de la simulación todavía. El usuario aprobará el análisis o contestará con cambios.
