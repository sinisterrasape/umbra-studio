---
name: 100vs100
description: 'Produce de principio a fin un vídeo de simulación "100 X vs 100 Y" (dos grupos de 100 personas que compiten por un reto: volver a casa en barco, levantar una torre, fundar una ciudad, sobrevivir…) con el ADN audiovisual fijo del Experimento 001: animación 3D voxel con Remotion + three.js, narrador neural, música y efectos generados por código, Short vertical, doblaje sincronizado al milisegundo en 10 idiomas, subtítulos, metadatos de alto CTR y entrega en Entrega_Final.zip. Úsala siempre que el usuario pida un vídeo "100 vs 100", "100 ricos vs 100 pobres", "dos grupos en dos islas", "otro experimento como el anterior", "/100vs100", o cualquier simulación de dos bandos con este formato, aunque no nombre la skill.'
---

# 100vs100 · v2.10 · generador de formato

> **Arranque (v2.9): sigue `PROTOCOLO.md`.** El vídeo se hace en tres sesiones limpias (guion · prueba ·
> entrega) que se pasan el testigo con `ESTADO.md`, con el modelo adecuado en cada fase. Este archivo y las
> guías son el manual de consulta: búscalos con `grep -n` y lee solo el rango que necesites.

**Lo fijo y lo que cambia.** El ADN audiovisual queda siempre igual:
- Estructura y ritmo de los beats.
- Narración con voz neural, efectos y sonidos.
- Animaciones, luces, sombras y ángulos de cámara.
- HUD con barra de progreso, minimapa, chips y fichas.
- Short y entrega en 10 idiomas.

Lo que varía en cada vídeo es el **concepto, los personajes, el guion y el desenlace**, según lo que pida el
usuario o lo que exija la historia.

Habla con el usuario en español llano. Todo lo que no conteste en la encuesta se queda como en el
Experimento 001: dos islas, narración en español con `es-MX-JorgeNeural`, unos 6 minutos y tono documental
con humor.

## Paso 0 bis · Si el usuario pasa un vídeo de referencia (remake)

Lo habitual es que el usuario pegue un enlace de YouTube y diga «hagamos este vídeo». Entonces:
1. Descarga solo metadatos y subtítulos del idioma original, con un único idioma por petición
   (`yt-dlp --skip-download --write-info-json --write-subs --write-auto-subs --sub-langs <idioma>-orig`).
2. Escribe `referencia_<id>/analisis.md`: título, duración, estructura por actos con minutos, personajes,
   giros, cifras y desenlace. Modelo: `references/ejemplo-experimento-004/analisis_referencia.md`.
3. Haz una encuesta corta en vez de la completa: adaptación cultural (Latinoamérica general por defecto,
   voz `es-MX-JorgeNeural`), duración (la del original por defecto) y fidelidad del guion
   («igual, adaptado» por defecto: misma trama, nombres y referencias locales).
4. Avisa si la duración real con voz se queda corta respecto a la pedida (3,2 palabras/s): en el Exp 004,
   12 min pedidos dieron 8:51 y el usuario aprobó ~9 min.

## Paso 0 · Encuesta inicial (siempre, antes de generar)

Envía esta encuesta tal cual y espera la respuesta. Si el usuario ya respondió algo en su mensaje,
rellénalo tú y pregunta solo lo que falte.

```
ENCUESTA INICIAL — 100vs100

1. Tema / conflicto central del video:
2. ¿Qué deben lograr los equipos? (reto, meta, condición de victoria):
3. Personajes principales (nombres, género, rasgos, nacionalidad; pueden ser 3 o más):
4. Tono (épico, cómico, dramático, infantil, documental, etc.):
5. Idioma (por defecto español; si eliges otro, se buscará una voz similar a es-MX-JorgeNeural):
6. Duración deseada (la skill puede recomendar un tiempo similar si no encaja con los beats):
7. Guion: ¿lo aportas tú, lo genero yo, o partimos de una idea y yo lo desarrollo?
8. Escenario: por defecto dos islas. ¿Quieres cambiarlo? (dos planetas, dos países, etc.):
9. Ajustes sutiles respecto al formato de referencia (ritmo, paleta, más/menos SFX, etc.):
10. ¿Algo más que deba saber la skill? (espacio libre para ajustes extra fuera de la encuesta):
```

**Cómo interpretar las respuestas:**
- **Respuestas en blanco:** se aplica lo predeterminado del Experimento 001.
- **Reto (2):** es abierto, y lo que elijas decide qué se construye y qué mide la barra de progreso:

  | Reto | `GOAL.kind` | Qué se ve |
  |---|---|---|
  | Volver a casa | `ship` | Barco; la salida se muestra con la escena `sail` |
  | Levantar una estructura | `tower` | Torre |
  | Fundar una ciudad o civilización | `city` | 9 edificios que van apareciendo |
  | Sobrevivir o extinguirse primero | `population` | La gente que camina por la isla disminuye con la población |
  | Ciudad que crece en habitantes | `town` | Casas, muelle, clínica, farolas… dibujadas según `townAt` (Exp 005) |
  | Marcar una lista de requisitos | `town` + `progressAt` = casillas | Checklist de 10 que se gana y se pierde (`checksAt`, panel `checks`; Exp 007) |
  | Siglos de historia (reinos, siervos, desigualdad) | `town` + `WEEKS_PER_YEAR = 1` | Barra en %, aldeas y bosque en el HUD, palacio y fuerte en el mapa, plaga y ceniza (Exp 008) |

  Si el reto no encaja en ninguno, añade un tipo nuevo en `three/goal.ts`.
- **Personajes (3):** no hay límite de número y la diversidad es total: cualquier género, altura (`height`),
  complexión (`build`), tono de piel, peinado, barba, gafas y nacionalidad (`country` y `flag`).
- **Idioma (5):** si no es español, elige con `edge-tts --list-voices` una voz masculina, cálida y enérgica
  del idioma pedido, parecida a Jorge, y ponla en `MAIN_LANGUAGE` de `config.ts`. Si el idioma usa otra
  escritura (japonés, árabe, hindi, ruso…), añade una fuente Noto de esa escritura como respaldo en
  `hud/fonts.ts`, porque la fuente pixel del motor (Jersey 15 desde la v2.6) solo cubre el alfabeto latino.
- **Duración (6):** la elige el usuario. El narrador dice unas **3,2 palabras por segundo** y cada beat
  dura entre 3 y 6 s. Si el tiempo pedido no encaja con la estructura, propón el más cercano que sí
  encaje y explica por qué. Por ejemplo, 3 min pedidos son ~30–35 beats y caben bien en 3:15.
- **Escenario (8):** por defecto siempre dos islas. Solo se cambia (dos planetas, dos países…) si el
  usuario lo pide o el guion lo exige de verdad. En ese caso hay que construir decorados nuevos en
  `three/`: avisa de que tardará más y reutiliza el resto del motor.

## Principios del formato

1. **Nadie parte con ventaja por defecto.** A y B son solo dos lados. Puede ganar cualquiera, comparar dos
   tipos de personas o darle a cada isla una herramienta distinta. El ranking y la lista de tareas eran
   propios del Experimento 001: úsalos solo si la historia los necesita.
2. **Tiene que parecer un experimento real.** El entorno afecta a la gente: enferman, mueren, nacen niños,
   hay protestas, peleas y desacuerdos. La curva de progreso refleja todo eso (caídas, estancamientos,
   remontadas) y tiene que coincidir con lo que dice el narrador.
3. **Lo que se oye, se ve (punto crítico de retención).** Cada frase del narrador se muestra literalmente
   en pantalla:
   - Ejemplo: «Juan usó cocos para matar peces» se muestra con Juan con la pose `fish`, el objeto
     `coconut`, la etiqueta `JUAN` y su `ficha`, y un montón de pescado (`fishpile`) en el suelo.
   - Además, cada dato o número lleva su gráfico: chips, contadores, barras o el gráfico de curvas.
   - Antes de dar un guion por bueno, revísalo beat a beat y pregúntate: ¿se ve exactamente lo que se dice?
   - Si falta una acción o un objeto, créalo en `three/Kid.tsx` o `three/props.tsx`.
4. **Lo que se describe, se lleva puesto.** Si el narrador dice «camisa a cuadros», «sudadera»,
   «pantalón de campana», «bigote», «tote bag»…, el personaje lo lleva (`pattern`, `hood`, `flare`,
   `mustache`, `bag`… y desde la v2.7 `suit` (traje con solapas), `tie`, `patches` (remiendos),
   `shades` (gafas de sol) y `goldChain`, y desde la v2.8 `muscles` (brazos de
   culturista), `headband` (cinta en la frente) y `pens` (bolsillo con bolígrafos) en `cast.ts`) y un `chips` lo nombra en ese beat.
5. **Variedad de escenarios (lo pidió el usuario).** Usa toda la isla: además de playa, cabaña y fogata hay
   selva, río, cueva, mirador, poblado, huerto, rocas, naufragio, escuela y cocina, y desde la v2.3
   clínica, muelle, taller, calle, cantera y central eléctrica, y desde la v2.4 palacio (`palace`, crece con
   `hull`) y asamblea al aire libre (`assembly`, con urna), y desde la v2.5 mercado, arrozal, campamento de
   tiendas y prado con cabras, y desde la v2.7 banco (`bank`: suelo de mármol, bóveda, mostrador), y desde la v2.8 barranco con puente
   (`gorge`: `hull` = obra, `broken` = puente partido). Ninguna combinación decorado + isla más de ~9 veces en 12 min (el Exp 005 usó
   18 decorados, el Exp 006, 20, y los Exp 007, 008 y 009, 25). Desde la v2.6 cualquier decorado se puede
   «enfermar» (`blight`: árboles amarillos), cubrir de ceniza (`ash`) o secar (`dry`), y los figurantes
   pueden adoptar una pose común (`crowdPose`). Cada plano lleva además su apoyo visual (chip,
   panel, ficha o rótulo). Si no basta, crea decorados nuevos.
7. **Toño, personaje fijo del canal.** Sale en cada vídeo con un cameo corto (gorra roja, gafas, bigote),
   vestido del bando de cada isla.
6. **Ética.** Es un experimento mental sobre hábitos y sistemas, no sobre el valor de las personas. Sin
   estereotipos dañinos sobre grupos reales, y con una moraleja justa con los dos bandos.

## Cómo es el proyecto

`template/` es el motor completo, en Remotion. Un proyecto nuevo es una copia de esa plantilla:

```
python <skill>/scripts/nuevo_video.py <carpeta_nueva>
```

Ese script copia la plantilla, ejecuta `npm ci` y comprueba las herramientas. Si falta ffmpeg en el PATH,
en este equipo está en `~/tools/ffmpeg-x/ffmpeg-9.1-essentials_build/bin`.

| Archivo de la copia | Qué se decide ahí |
|---|---|
| `src/story/config.ts` | Nombres de los dos lados, nº de experimento, `GOAL` (reto, rótulo, unidad, máximo), `MAIN_LANGUAGE`, textos de tablas y rótulos |
| `src/story/cast.ts` | Todos los personajes con nombre y su aspecto |
| `src/sim.ts` | Curvas del experimento principal (`KEYS.A` y `KEYS.B`), `SAIL_WEEK` (solo para barco) y modelo de los 100 experimentos |
| `src/story/guion.ts` y `short.ts` | Guion por beats (frase, escena y gráficos) |
| `localization/*.json` y `chapters.json` | Las 10 adaptaciones y los capítulos |

Antes de escribir, lee las guías:
- `references/guia-guion.md`: beats, escenas, poses y acciones, objetos, gráficos, estructura y simulación.
- `references/guia-localizacion.md`: idiomas, voces, alto CTR y sincronización.
- `references/guia-produccion.md`: comandos, tiempos, problemas conocidos y verificación.

Catálogo:
- `references/catalogo.md`: todos los IDs del motor (decorados, poses, objetos, paneles, iconos, aspecto) en
  una página. **Consúltalo en vez de leer `props.tsx`, `SetScene.tsx`, `Kid.tsx` o `Fx.tsx` enteros** (son
  muy largos y llenan el contexto); para un ID concreto, `grep -n` y lee solo ese bloque. Regénéralo si añades IDs.

Ejemplos:
- `references/ejemplo-experimento-011/` (**el más reciente**, Con IA vs Sin IA, 11:25 y 144 beats): meta `town`
  de 10 casillas en días (`WEEKS_PER_YEAR = 1`); la isla con ventaja (IA y paneles `solar`) arrasa hasta que un temporal
  la tumba (`solarDown`) y gana quien sabe hacerlo sin pantalla; 100 mundos con «IA que enseña».
- `references/ejemplo-experimento-010/` (Cerebritos vs Musculosos, 10:29 y 147 beats): idea
  propia, meta `town` de 10 casillas en meses (agua, comida, casas, taller, puente, muro, noria, clínica, escuela,
  luz) que se ganan y se pierden; temporal que se lleva casas o agua; puente que se cae (decorado `gorge` y
  `bridgeDown` en el mapa); contador de heridos y enfermos en el HUD; cada isla aprende lo que le falta; final con
  «a cada isla le falta lo que peor sabe hacer»; modelo de 100 mundos con habilidades mezcladas por casilla,
  aprendizaje, máquinas que multiplican la fuerza e isla mixta, ajustado con `tune.ts`. Parte de él si el vídeo
  compara dos tipos de talento (fuerza/cerebro, arte/ciencia…).
- `references/ejemplo-experimento-009/` (Millonarios vs Pobres, Millonarios vs Pobres, 11:14 y 152 beats): meta
  `town` de 10 casillas en meses donde COMERCIO solo se marca vendiendo a un barco (año 20), dinero en el HUD
  (`money`, « M$»), banco en el mapa y como decorado, vales e inflación (panel `counter`), panel `cheque`,
  ropa de traje y remiendos, y modelo de 100 mundos mes a mes con `tune.ts` (búsqueda en rejilla contra
  objetivos) y `diag.ts` (mes medio de cada casilla). Parte de él si el vídeo trata de dinero, clases o economía.
- `references/ejemplo-experimento-008/` (Flojos vs Trabajadores, Flojos vs Trabajadores, 11:46 y 164 beats):
  remake de un vídeo indonesio de 1.000 años; dos islas gemelas en paralelo, **1 paso = 1 año**
  (`WEEKS_PER_YEAR = 1`, «AÑO 1.000» con punto de miles), barra «aldeas que trabajan para otra» en %,
  contadores de habitantes, aldeas y % de bosque, objeto hilo conductor (el palo, `coa` y `relic`) y frase
  que vuelve tres veces, panel `work` (medidores «NORMAL = 100»), hamacas (`hammock: true`), plaga y ceniza
  en mapa y decorados, fuerte extranjero en el mapa (`fort`) y modelo de 100 mundos aldea a aldea con
  `tune.ts`. Parte de él si el vídeo recorre siglos o trata del origen de la desigualdad.
- `references/ejemplo-experimento-007/` (Pueblo vs Ciudad): las mismas 100 personas
  criadas en sitios distintos, meta de **10 casillas** en meses (`CHECKS`/`checksAt`, panel `checks`), contadores
  de habitantes y % de luz en el HUD, tiendas que se convierten en casas en el mapa, cada personaje con dos vidas
  (agricultora/barista, carpintero/técnico, pastor/informático) y modelo de 100 mundos por meses con barrido de
  un parámetro (cuánto hay que saber) e isla mixta, ajustado con `tune.ts`. Parte de él si el vídeo compara
  dos orígenes o formas de vida que construyen lo mismo.
- `references/ejemplo-experimento-006/` (Democracia vs Rey, 11:36 y 156 beats):
  dos sistemas de gobierno con las mismas 100 personas, semanas como unidad, palacio que crece en el mapa
  y en el HUD (`palaceAt`), corona/capa/banda/casco de guardia, paneles `ration`, `vote`, `compare` y
  `palaceShip`, fichas con barras (`stats`), apuesta con tercera opción (`betThird`), barrido con variantes
  (rey listo, asambleas dobles) y `tune.ts` para ajustar el modelo a cifras objetivo. Parte de él si el
  vídeo compara dos reglas o formas de organizarse.
- `references/ejemplo-experimento-005/` (Ingeniería vs Medicina, 10:57 y 162 beats):
  meta `town` en meses, contador de enfermos en el HUD, 18 decorados, paneles nuevos (botones secretos,
  marcador, barco de llegados, quiz, filtro, fusible), el mismo personaje en las dos islas con ropa de su
  bando y el análisis de la referencia. Parte de él si el vídeo trata de dos carreras, oficios o ciudades.
- `references/ejemplo-experimento-004/` (remake de YouTube de 8:51 con 148 beats):
  historia, `sim.ts` con contadores del HUD y modelo de 100 mundos, las 10 localizaciones y el análisis de
  la referencia. Si el nuevo vídeo se parece (dos generaciones, dos grupos de personas), parte de sus
  archivos de `story/` y `sim.ts`.
- `references/ejemplo-experimento-001/`: el formato original.
- `references/ejemplo-acciones/`: ejemplo corto con las acciones, los objetos y la meta «torre» de la v2.1.

## Flujo de trabajo

El orden, las pausas, los modelos y el traspaso entre sesiones están en `PROTOCOLO.md` (manda sobre esta
sección). Aquí queda el detalle de cada paso. Lleva una lista de tareas visible.

### Fase 1 · Concepto y guion (pausa 1)

1. **Encuesta.** Haz la encuesta y resume en 5 líneas el concepto resultante: lados, reto, giro,
   desenlace previsto y duración.
2. **Proyecto.** Créalo con `nuevo_video.py`. Edita `config.ts` (GOAL, grupos, idioma), `cast.ts` y `sim.ts`.
3. **Guion.** Escribe o adapta `guion.ts` con la estructura de 9 actos que describe la guía. El número de
   beats sale de la duración pedida. Si el usuario aportó su guion, conviértelo a beats sin cambiar su
   sentido.
   - Las cifras que dice el narrador tienen que salir de `sim.ts`.
   - Cada frase tiene su imagen literal (principio 3).
4. **Short.** Escribe `short.ts`: unos 12 beats y unos 45 s. Llega hasta el momento de máxima tensión,
   no revela el desenlace y termina con la apuesta y la tarjeta «VÍDEO COMPLETO».
5. **Comprobación.** Ejecuta `npx tsc --noEmit`, `npx tsx scripts/check_guion.ts` y comprueba que
   `SWEEP_STATS` cuenta lo que dice el guion (`npx tsx scripts/stats.ts`).
6. **Aprobación.** Presenta el guion, la tabla «frase → qué se ve» (`npx tsx scripts/tabla_guion.ts`
   escribe `guion_para_aprobar.md`; necesita `npm run preparar` para la duración real), el resumen de la
   simulación y la duración. **Detente** hasta que el usuario apruebe.

### Fase 2 · Prueba en baja calidad (pausa 2)

1. **Preparar.** `npm run preparar`: exporta el guion y el idioma, genera la voz, la línea de tiempo y la
   música y los efectos.
2. **Fotogramas.** Revisa fotogramas con `npm run stills -- <frames>` (a 1080p desde la v2.6; `SCALE=0.5`
   para ir más rápido); para el Short, `COMP=Short` delante. Si el puerto 3000 está ocupado (ERR_CONNECTION_RESET),
   `PORT=3456` delante de `stills`/`hoja`/`hud` (v2.10) y `-- --port=3456` en los renders. Usa `npm run beats` para elegirlos. Comprueba:
   - Que se ve lo que se dice.
   - Que nadie queda tapado ni cortado.
   - Que los carteles se leen.
   - Que las escenas oscuras se distinguen.
   - Que los números del HUD y las letras de los carteles se leen bien **a 1080p** (recorta y amplía la
     zona con ffmpeg si hace falta). Pixelify Sans en negrita confundía 2/8, 5/S y C/O; por eso la v2.6
     usa Jersey 15. Para ahorrar contexto, recorta solo la franja del HUD (`crop=1920:170:0:0`),
     apila los recortes con `vstack` en una sola imagen y mira esa imagen.
3. **Pruebas.** Renderiza con `npm run prueba` y `npm run prueba-short`, en segundo plano. Envíalas al
   usuario y **detente** para recoger sus notas. Repite esta fase hasta que lo apruebe.

### Fase 3 · Entrega final (sin pausas)

1. **Espacio.** Libera espacio: borra pruebas antiguas, `out/check` y los temporales de Remotion en `%TEMP%`.
   Hacen falta al menos 5 GB libres.
2. **Render final.** Antes, vuelve a leer la narración completa (`public/audio/guion.json`) y ejecuta
   `python scripts/revisar_numeros.py`: ortografía y concordancia de cifras. Después, `npm run master` y
   `npm run short`, en segundo plano.
3. **Metadatos y traducciones.** Mientras se renderizan, escribe:
   - Los metadatos del idioma principal, con alto CTR.
   - Las otras 9 adaptaciones culturales, no literales.
   - `chapters.json`.

   **Encárgaselo a subagentes en segundo plano** (por ejemplo tres: es+en+pt+fr, hi+ar+id, ru+ja+de), con
   `build_loc.py`, `guia-localizacion.md`, `guion.json` y el ejemplo anterior como referencia: así la
   conversación principal no se llena con 1.500 líneas traducidas.

   Escribe cada idioma como módulo `.py` en el scratchpad y vuélcalo con `npm run loc -- <modulos>`
   (ver `guia-produccion.md`). Valídalo con `npm run check`.
4. **Entrega.** `npm run entrega` dobla los otros 9 idiomas, sincronizados al milisegundo con el máster.
   También genera los SRT y los metadatos, y crea **solo** `out/Entrega_Final.zip`: la carpeta intermedia
   se borra sola. Después ejecuta `npm run tempos`: si alguna frase necesita `atempo` por encima de 1,10,
   condensa esas frases y repite (solo se regeneran las cambiadas).
5. **Verificación.** Comprueba duraciones exactas, volumen de unos −16 LUFS y la integridad del ZIP.
   Después borra los temporales (`out/check`, pruebas, `%TEMP%`). Las copias sueltas de
   `out/video_master.mp4` y `out/short_01.mp4` ya van dentro del ZIP: pregunta si las borras.
6. **Mensaje final.** Entrega el ZIP con un mensaje breve: qué se hizo y alguna novedad o corrección
   importante.

## Entrega_Final.zip (limpio)

```
Entrega_Final.zip
├── RESUMEN.txt          breve: qué se hizo + notas importantes (no es un inventario)
├── 01_MASTER_VIDEO/     video_master.mp4 · subtitulos_master.srt · guion_final.txt
├── 02_IDIOMAS/          NN_Idioma/ audio_<cod>.wav · subtitulos_<cod>.srt · metadatos_<cod>.txt
└── 03_SHORTS/           short_01.mp4 · metadatos_shorts.txt · audios_shorts/NN_Idioma/audio_short_<cod>.wav
```

Carpetas de idioma: `01_Ingles` (en), `02_Espanol` (es), `03_Hindi` (hi), `04_Portugues` (pt),
`05_Arabe` (ar), `06_Indonesio` (id), `07_Ruso` (ru), `08_Frances` (fr), `09_Japones` (ja), `10_Aleman` (de).

- **Idioma principal:** su audio sale del propio máster.
- **Idioma principal fuera de la lista:** se añade como carpeta extra (`folder` en su JSON).
