# Skill 100vs100 para Claude Code

Genera vídeos de simulación **"100 X vs 100 Y"** (animación 3D voxel con Remotion + three.js, narrador neural,
música y efectos por código, Short vertical, doblaje a 10 idiomas sincronizado al milisegundo, subtítulos,
metadatos de alto CTR) y entrega todo en `Entrega_Final.zip`.

## Instalación

Copia la carpeta `100vs100/` a `~/.claude/skills/100vs100` (en Windows: `C:\Users\<tú>\.claude\skills\100vs100`)
y úsala en Claude Code con `/100vs100`.

Requisitos: Node.js, Python con `edge-tts` y `numpy`, ffmpeg/ffprobe en el PATH. Opcional: `piper-tts`
(respaldo de voz local) con su modelo de voz descargado aparte.

## Versión 2.10 (actual)

Lo aprendido en el *Experimento 011* («100 con IA vs 100 sin IA sobreviven 100 días», meta `town` en días):

- Objetos de escena `solar` (panel solar con un móvil cargando) y `solarDown` (el panel tumbado por el temporal).
- `stills.cjs` (`stills`, `hoja`, `hud`) acepta `PORT=<n>` cuando el puerto 3000 está ocupado; los renders usan
  `-- --port=<n>`.
- `references/ejemplo-experimento-011/`: guion de 144 beats con giro a mitad (la IA arrasa, el temporal rompe los
  paneles y gana quien sabe hacerlo sin pantalla), unidad de tiempo en días (`WEEKS_PER_YEAR = 1`).

## Versión 2.9

Proceso optimizado para gastar menos contexto, tokens y tiempo (después del *Experimento 010*):

- `100vs100/PROTOCOLO.md`: el vídeo se hace en **tres sesiones limpias** (S1 encuesta y guion con Opus, S2 prueba
  con Sonnet, S3 máster y entrega con Sonnet). Al aprobar una fase, la sesión deja `ESTADO.md` al día y abre ella
  misma la siguiente. Incluye qué modelo hace cada tarea (subagentes `opus`, `sonnet` y `haiku`), reglas de
  contexto, motor congelado por defecto y qué hacer si un paso falla dos veces.
- `template/ESTADO.md`: traspaso entre sesiones (máximo 40 líneas).
- `npm run hoja -- <frames>`: hojas de contactos 3×3 en vez de fotogramas sueltos.
- `npm run hud -- <frames>`: franjas del HUD a 1080p apiladas en una imagen.
- `npm run verificar`: verificación final de la entrega en una orden (ZIP, duraciones, LUFS, `out/` limpio).

## Versión 2.8

Lo aprendido en el *Experimento 010* («100 cerebritos vs 100 musculosos fundan una ciudad», idea propia):

- Decorado `gorge` (barranco con río al fondo y puente que se construye con `hull` y se parte con `broken`; celosía
  de triángulos en la isla A, troncos y cuerda en la B; cámara alta para ver el hueco). En el mapa: `bridge`,
  `bridgeDown` y `seawall` (muro en la costa sur) en `townAt`.
- Ropa: `muscles` (brazos gruesos con bíceps), `headband` (cinta en la frente) y `pens` (bolsillo con bolígrafos).
- Objetos en la mano: plano (`blueprint`) y pesa de piedra (`dumbbell`). De escena: roca de 200 kg, palanca con
  punto de apoyo, mesa de dibujo, gimnasio de piedras, tramo de muro, nasa y planos enrollados.
- Iconos cerebro, bíceps, puente, palanca y plano.
- Lecciones: el panel `compare` pone sus dos columnas bajo los nombres de las islas (no sirve para un «antes y
  después» de una sola isla: usa `counter` o chips); en `bars` la unidad se corta con cifras de 4 dígitos (ponla en
  el título); empate = mismo mes si los finales salen muy pegados.
- Ejemplo completo en `100vs100/references/ejemplo-experimento-010/`.

## Versión 2.7

Lo aprendido en el *Experimento 009* («100 millonarios vs 100 pobres fundan una ciudad»):

- Decorado `bank` (suelo de mármol, columnas, puerta de bóveda, medallón «$», mostrador, caja fuerte) y banco
  en el mapa (`bank` en `townAt`).
- Ropa: `suit` (traje con solapas y mangas), `tie`, `patches` (remiendos en camisa y pantalón), `shades`, `goldChain`.
- Objetos en la mano: maletín, fajo de billetes, tarjeta, reloj de oro, vale de papel y moneda de concha.
  De escena: montones de billetes, hoguera de billetes, maletín abierto, caja fuerte, mostrador de banco,
  montón de vales, cuenco de conchas, tablero de precios y cartel «SE VENDE».
- Panel `cheque` (cheque gigante con importe animado y sello rojo) e iconos dinero, banco, tarjeta, vale,
  flecha arriba, maletín y libro.
- Panel de casillas: los nombres de grupo largos se comprimen (`textLength`) en vez de cortarse.
- `references/catalogo.md`: catálogo de IDs en una página para no leer los archivos grandes del motor.
- Proceso: recortes del HUD apilados en una sola imagen y localización con subagentes en paralelo (ahorro de contexto).
- Ejemplo completo en `100vs100/references/ejemplo-experimento-009/` (con `tune.ts` y `diag.ts`).

## Versión 2.6

Lo aprendido en el *Experimento 008* («100 flojos vs 100 trabajadores durante 1.000 años», remake de un vídeo de YouTube):

- **Fuente legible:** Jersey 15 sustituye a Pixelify Sans en negrita, que dibujaba «2 8 5 S» como «8 8 S S» y la C
  como una O incluso a 1080p; `sizeAdjust` mantiene el tamaño y el diseño. `npm run stills` renderiza a 1080p.
- Siglos de historia: 1 paso = 1 año (`WEEKS_PER_YEAR = 1`), «AÑO 0 · DÍA n» y «AÑO 1.000» con punto de miles.
- Plano cercano con `blight` (plaga: árboles amarillos), `ash` (ceniza) o `dry` (sequía) en cualquier decorado,
  `crowdPose` para los figurantes y hamacas (`hammock: true`). Clima `ash` en el mapa (lluvia de ceniza, hierba gris).
- Mapa: el bosque se aclara con `forest`, amarillea con `blight`, se agrisa con `ash`, y aparece un fuerte (`fort`).
- Panel `work` (medidores «NORMAL = 100», en rojo si ≤ 20) e iconos coa, volcán, hamaca, espada, barco y cadena.
- Objetos: palo de cavar (`coa`) en la mano, en la pared y como reliquia (`relic`), fruta del pan, montones de yuca
  y de fruta, costales, árbol seco, ceniza y empalizada. Estampado de camisa `floral`.
- HUD: los nombres de grupo largos se encogen para no pisar la barra.
- `tabla_guion.ts`: columna «Año» cuando el paso es anual y sin comillas dobles en chips que ya las llevan.
- Ejemplo completo en `100vs100/references/ejemplo-experimento-008/` (modelo de 100 mundos aldea a aldea con
  `tune.ts`, 10 idiomas).

## Versión 2.5

Lo aprendido en el *Experimento 007* («100 de pueblo vs 100 de ciudad construyen una ciudad», remake de un vídeo de YouTube):

- Meta de **casillas** (checklist de 10 que se gana y se pierde): `CHECKS` y `checksAt` en `sim.ts`, barra y gráfico en
  escalones, y panel `checks` con las dos islas lado a lado (las casillas nuevas aparecen, las perdidas parpadean en rojo).
- Decorados `market` (puestos con toldo), `paddy` (arrozal en terrazas; `flooded` tras la tormenta), `camp` (campamento de
  tiendas) y `pasture` (prado con cabras y corral).
- El pueblo del mapa dibuja tiendas de campaña mientras no hay casas, arrozales, granero, mercado, escuela, camino y
  varias norias (`TownState` ampliado).
- Vestuario: sombrero de paja (`hat`), delantal (`apron`) y cinturón de herramientas (`toolbelt`), también en la ficha.
- Objetos de mano (azadón, cayado, bobina, tiza, saco de café, anzuelo) y de suelo (cabra, carretilla, polea, molde y
  ladrillos, puesto de mercado, dinamo, noria, arroz, pizarra con computadora, tabla de reglas, víveres, ventana).
- Paneles `sequence` (pasos con flechas) y `power` (medidores de luz con la línea de meta); contadores del HUD con
  sufijo (`suffix: "%"`).
- `numM()` para «veintiún mundos» / «treinta y un mundos» y `scripts/tune.ts` + `scripts/diag.ts` en el ejemplo.
- `scripts/revisar_numeros.py`: revisa la narración antes del máster (un/una/uno, «noventa y uno de cada cien»,
  cifras sin pasar a palabras, tildes frecuentes y dobles espacios).
- Panel `sequence`: el tamaño de las etiquetas se ajusta al hueco, para que 4 pasos no se monten.
- `tempos.py` ya no se cae en la consola de Windows al imprimir hindi, árabe o japonés (salida en UTF-8).
- Ejemplo completo en `100vs100/references/ejemplo-experimento-007/`.

## Versión 2.4

Lo aprendido en el *Experimento 006* («100 en Democracia vs 100 con un Rey», remake de un vídeo de YouTube):

- Decorados `palace` (crece con `hull`, con andamios, torres y trono) y `assembly` (bancos en semicírculo,
  atril, urna y tablero de votos); palacio en vóxeles que crece en el mapa (`palaceAt` + `three/palace.ts`).
- Vestuario narrable: corona, capa con armiño, banda de cargo electo y peto/casco de guardia; fichas con
  barras de atributos (`stats`).
- Objetos de mano (papeleta, pergamino, almeja, abanico, látigo) y de suelo (urna, trono, granero, atril,
  canoa, montón de almejas, cuarentena); iconos nuevos.
- Paneles `ration`, `vote`, `compare` y `palaceShip`; números con formato español (`fmtNum`); apuesta con
  tercera opción (`betThird`) y texto de empates configurable (`sweepTies`).
- `gen_voice.py` con reintentos y caché por contenido (insertar beats no vuelve a generar toda la voz).
- Ejemplo completo en `100vs100/references/ejemplo-experimento-006/`, con `tune.ts` para ajustar el modelo
  de 100 mundos a las cifras objetivo.

## Versión 1.0

Clon del formato *Experimento 001*: dos islas que compiten por construir un barco y volver a casa,
pausas de aprobación en el guion y en la prueba en baja calidad, un Short por vídeo.

## Versión 2.2

Lo aprendido en el *Experimento 004* («100 Gen Z vs 100 Boomers», remake de un vídeo de YouTube):

- Flujo de remake: análisis de la referencia con subtítulos de yt-dlp y encuesta corta de adaptación.
- 10 decorados nuevos por toda la isla (selva, río, cueva, mirador, poblado, huerto, rocas, naufragio,
  escuela y cocina) con su sitio en el minimapa, y regla de variedad de escenarios.
- Ropa y rasgos que se pueden narrar y ver: cuadros, rayas, sudadera, tenis, pantalón de campana, tote bag,
  raya al lado, cuello, bigote; `noCrew` para bebés y fallecidos.
- Objetos `phone`, `charger` y `palm`; iconos nuevos; paneles fx `deadPhone`, `babyNames`, `school` y
  `workers`; contadores vivos de niños y celulares en el HUD.
- `npm run loc` (vuelca y valida las 10 localizaciones desde módulos .py) y `npm run tempos` (frases
  dobladas que se aceleran más de x1.10).
- Voz rusa de Piper buscada en `~/tools/piper-voices` por defecto.
- Ejemplo completo en `100vs100/references/ejemplo-experimento-004/`.

## Versión 2.1

Generador de formato flexible: el ADN audiovisual es fijo, pero el concepto, los personajes, el guion y el
desenlace cambian en cada vídeo.

- Encuesta inicial de 10 preguntas (lo que no se conteste queda como en el Experimento 001).
- Reto libre: barco, torre, ciudad o población; nadie parte con ventaja por defecto.
- Personajes ilimitados y diversos (altura, complexión, peinado, barba, piel, nacionalidad con bandera).
- Acciones y objetos para mostrar literalmente lo que dice la narración: pescar, talar, pelear, protestar,
  enfermar, morir, nacer…
- Duración elegida por el usuario; idioma principal elegible (más 9 doblajes).
- ZIP final limpio con un `RESUMEN.txt` breve.

Cada versión está etiquetada (`v1.0`, `v2.1`): descárgala desde *Releases/Tags* en GitHub.
