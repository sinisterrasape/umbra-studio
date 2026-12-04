# Guía del guion (guion.ts y short.ts) · v2.8

El vídeo entero se dibuja a partir de una lista de **beats**. Cada beat es una frase del narrador junto
con todo lo que se ve mientras la dice. La duración de cada beat la marca su voz, o `hold` si es más
largo. Los tipos exactos están en `template/src/story/types.ts`; el ejemplo completo, en
`ejemplo-experimento-001/guion.ts`.

## Índice
1. Campos de un beat
2. Escenas (mapa, planos cercanos, tarjetas)
3. Personajes: aspecto, poses y acciones, expresiones y objetos en la mano
4. Objetos en el suelo
5. Apoyos gráficos (chips, ficha, fx, mark, label, stamp, board)
6. Regla de oro: lo que se oye, se ve
7. Estructura narrativa y duración
8. Simulación y meta (sim.ts, config.ts)
9. Lecciones aprendidas

## 1. Campos de un beat

```ts
{ week: 47, mood: "tense",
  scene: { kind: "set", set: "beach", island: "B",
           cast: [{ id: "juan", pose: "fish", prop: "coconut", tag: "JUAN" }],
           props: [{ id: "fishpile", x: 3, z: 2 }] },
  ficha: { id: "juan", line1: "PESCA CON COCOS", line2: "1,95 m" },
  chips: [{ icon: "fish", text: "PECES: 12", color: "B" }],
  text: "Juan usa *cocos* para matar peces." }
```

| Campo | Para qué sirve |
|---|---|
| `text` | Lo que dice el narrador. Las `*palabras*` salen resaltadas en los subtítulos. Escribe los números como los diría el narrador; los porcentajes («36%») se leen bien. |
| `week` | Semana que marca el contador. La barra de arriba y el gráfico leen `progressAt(week)`. |
| `hold` | Segundos mínimos que dura el beat, para tarjetas, la apuesta, salidas o celebraciones. |
| `mood` | `normal`, `tense`, `calm` o `triumph`: elige la música. |
| `progress` | Hace brillar la barra de progreso cuando el narrador habla del avance. |

## 2. Escenas (`scene`)

### Mapa: `{ kind: "map", view, weather?, sail?, finish?, campPose? }`

**Vistas (`view`):**
- `both`: las dos islas.
- `A` / `B`: una isla entera.
- `A-camp`: campamento de A desde lejos.
- `A-meet` / `B-camp`: campamento muy de cerca.
- `B-beach`: playa de B.
- `B-hill`: colina de B.
- `sky`: vista cenital alta.

**Otros campos:**
- `weather`: `sun`, `dusk`, `night`, `storm` o `ash` (v2.6). Con `storm` hay lluvia, relámpagos y truenos automáticos;
  con `ash`, lluvia de ceniza gris, luz de atardecer y hierba gris en la isla.
- `sail: ["A"]`: solo si `GOAL.kind` es `ship`. La tripulación sube por un tablón y el barco zarpa.
  Pon `hold: 8.5`.
- `finish: "A"`: fuegos artificiales sobre la meta terminada (torre, ciudad, barco…).
- `campPose`: lo que hace la gente del campamento. Por ejemplo, `cheer` para votar, `sit` para cenar
  (con `fx: "dinner"`) o `protest` para una protesta.
- Con `GOAL.kind = "population"`, la gente que camina por la isla disminuye con la población.
- Con `GOAL.kind = "town"` (v2.3), cada isla dibuja su ciudad según `townAt(isla, semana)` de `sim.ts`:
  casas que se llenan desde el brazo este al crecer la población (madera o piedra), escombros tras una
  tormenta, río verde si está sucio, muelle, clínica con cruz roja, noria con generador, filtro, antena y
  luces de noche. Los figurantes del mapa se vacían con `sick` (gente en cama).
- `arrive: ["A"]`: entra en la laguna el barco anual de recién llegados (ponle `hold: 4`).
- Dos beats de mapa en islas distintas pasan con un barrido rápido con desenfoque.

### Plano cercano: `{ kind: "set", set, island, time?, cast, crowd?, props?, hull?, rotten?, broken? }`

**Decorados (`set`):**
- `meeting`: asamblea junto a la cabaña.
- `fire`: fogata nocturna.
- `hut`: cabaña torcida.
- `beach`: playa con mar, peces y palmeras.
- `cliff`: acantilado.
- `board` y `checklist`: tabla de madera.
- `ship`: astillero.
- `build`: la meta en construcción, sea barco, torre o ciudad (sigue a `GOAL`), al progreso `hull` (0 a 1).
- `field`: terreno libre de hierba, para cualquier acción.

**Decorados añadidos en el Exp 004 (v2.2).** Repártelos por toda la isla para que el vídeo no se haga monótono:
- `jungle`: selva con árboles, lianas y fruta.
- `river`: río con cascada al fondo, rocas en las orillas y piedras para cruzar.
- `cave`: arco de roca con la boca oscura detrás y una antorcha.
- `lookout`: cima de la colina con mástil, montón de piedras y la isla abajo (vigilar, buscar señal).
- `village`: poblado con valla (4 casas en la isla A, 7 en la B; tejados según el lado).
- `garden`: huerto con hileras de cultivo, valla y espantapájaros.
- `rocks`: rocas de la costa con pozas de marea, mar y peces (pesca).
- `wreck`: casco roto del barco hundido en la arena, cajas, maletas y una mochila (día 1).
- `classroom`: árbol grande de sombra, bancos de tronco y una pizarra (aprender, niños).
- `kitchen`: secaderos de pescado, vasijas, horno humeante y cocos, junto al mar.

**Decorados añadidos en el Exp 005 (v2.3)**, pensados para ciudades y oficios:
- `clinic`: sala de clínica con suelo de baldosas, camas, cortinas y cruz roja (enfermos con `lie`/`sick`).
- `dock`: muelle de madera sobre el agua; con `hull` > 0 hay un barco atracado.
- `workshop`: taller con banco, herramientas y engranajes.
- `street`: calle con casas a los lados y farolas. Flags del plano: `lit` (farolas encendidas de noche),
  `stone` (casas de piedra), `ruined` (casas derribadas, escombros y postes caídos).
- `quarry`: cantera con pared de roca, bloques cortados y un cimiento con estacas.
- `powerhouse`: noria que gira en el río, generador, postes y farolas. Con `dirty` el agua sale verde
  (también vale en `river`).

Decorados de la v2.4 (Exp 006):
- `palace`: patio de palacio con suelo de losas y alfombra roja, fachada con columnas, torres, almenas,
  antorchas y trono. `hull` (0..1) es lo construido: por debajo de 0,98 lleva andamios y la fachada es más
  baja, así el palacio crece a lo largo del vídeo.
- `assembly`: asamblea al aire libre con bancos de troncos en semicírculo, atril, urna, tablero de votos y
  bandera.

Decorados de la v2.5 (Exp 007):
- `market`: plaza de tierra con puestos de toldo rojo y blanco, fruta, cajas y barril.
- `paddy`: arrozal en terrazas con agua y bordos; con `flooded` el agua sale marrón y las plantas, dobladas.
- `camp`: campamento de tiendas de lona con tendedero (la gente que aún no tiene casa).
- `pasture`: prado con muro de piedra, corral y cabras pastando (pastor).

Con `GOAL.kind = "town"`, el mapa de la v2.5 dibuja además (campos opcionales de `TownState`): `tents` (tiendas
mientras no hay casas), `paddies` (arrozales, marrones con `flooded`), `granary`, `market`, `school`, `road` y
`turbines` (número de norias). v2.6 (Exp 008): `forest` (0..1, parte del bosque en pie: los árboles del mapa
desaparecen), `blight` (árboles amarillos y marrones por una plaga), `ash` (árboles y hierba grises) y `fort`
(fuerte extranjero de madera junto al muelle).

Novedades de los planos cercanos en la v2.6 (Exp 008), válidas en cualquier decorado:
- `blight: true`: toda la vegetación del decorado se vuelve amarilla y marrón (plaga, sequía de hojas).
- `ash: true`: la vegetación y el suelo se vuelven grises (ceniza de volcán); combínalo con `time: "dusk"`.
- `dry: true`: vegetación pajiza (sequía).
- `crowdPose`: pose común de los figurantes (`work`, `sleep`, `sit`…), p. ej. «todos trabajan menos él».
- En `cast`, `hammock: true` tumba al personaje en una hamaca entre dos postes (siesta, «acostado, claro»).
  Su cara se ve poco: si la frase depende de la expresión, mejor `pose: "sleep"` sin hamaca.

El mapa también puede mostrar una obra que crece sobre `GOAL_SPOT` (libre si la meta es un barco):
`palaceAt(isla, semana)` en `sim.ts` devuelve 0..1 y `three/palace.ts` la dibuja en vóxeles (muros,
torreón, tejado rojo, torres desde 0,5 y bandera desde 0,8). En la plantilla `palaceAt` devuelve 0.

Decorado de la v2.8 (Exp 010):
- `gorge`: barranco con río al fondo y un puente que va hacia el fondo del plano. `hull` (0..1) = tablones puestos;
  `broken` = partido por la mitad, con las dos mitades colgando y tablones en el río. Isla A: celosía de triángulos
  (puente calculado); isla B: troncos y barandilla de cuerda. La cámara es alta para ver el hueco: en los planos del
  puente roto no pongas `crowd` (los figurantes lo tapan). En el mapa, `townAt` admite `bridge`, `bridgeDown` y
  `seawall` (muro de piedra en la costa sur).

Cada decorado tiene su sitio en el minimapa (`setLocation` en `three/islandsLayout.ts`). Si añades uno nuevo:
constructor en `three/SetScene.tsx`, id en `SetId` (`story/types.ts`) y su caso en `setLocation`.

**Regla de variedad:** ninguna combinación `set` + `island` debería repetirse más de ~6 veces en un vídeo de
9 min. Cuenta las combinaciones antes de presentar el guion. Con la pose `climb` fuera de los decorados
`ship`/`build`, aparece sola una palmera para trepar.

**Resto de campos:**
- `time`: `day`, `dusk` o `night`. Todas las horas llevan cielo con sol, luna, estrellas y nubes, y las
  noches están iluminadas para leerse bien.
- `cast`: todos los personajes que hagan falta. Hasta 4 van en posiciones fijas; con más, se reparten en
  arco y la cámara se aleja sola.
- `crowd`: figurantes alrededor.
- Barco: `broken` lo muestra partido y `rotten` deja ver el timón podrido.
- Beats seguidos con el mismo `set`, `island` y `time` forman un único plano: la cámara sigue moviéndose
  y se acerca en cada frase.

### Tarjetas y pantallas
- **Tarjeta:** `{ kind: "card", title, sub?, tone? }`, con `tone` `dark`, `red` o `gold`.
- **Gráfico:** `{ kind: "chart" }` dibuja las curvas de las dos islas en la unidad de `GOAL`.
- **Cuadrícula de experimentos:** `{ kind: "sweep", reveal: [desde, hasta], showResult? }`.
- **Apuesta:** `{ kind: "popup" }`.

## 3. Personajes

### Aspecto (`cast.ts`): diversidad total

```ts
juan: { name: "JUAN", island: "B", shirt: "#3a86c8", pants: "#2d3b55", hair: "#1c1c1c", skin: "#5a3a26",
        height: 1.2, build: 0.85, beard: true, country: "Colombia", flag: ["#fcd116", "#003893", "#ce1126"] },
```

| Campo | Valores |
|---|---|
| `height` | De 0.8 (bajo) a 1.25 (alto) |
| `build` | De 0.8 (delgado) a 1.5 (corpulento) |
| `hairStyle` | `short`, `long`, `bun`, `bald` o `curly` |
| `beard`, `glasses` | Sí o no |
| `skin` | Cualquier tono |
| `country` y `flag` | Nacionalidad; salen en la ficha (2 o 3 colores de la bandera, de arriba abajo) |
| `pattern` + `pattern2` | Camisa a cuadros (`plaid`) o a rayas (`stripes`) y color del dibujo |
| `hood` | Sudadera con capucha, bolsillo y cordones |
| `shoes` | Color de zapatos (p. ej. tenis blancos `#f5f5f5`) |
| `flare` | Pantalón de campana (años 70) |
| `bag` | Color de una tote bag colgada |
| `sidePart`, `mustache` | Raya al lado y bigote |
| `collar` | Color del cuello de la camisa |
| `noCrew` | No sube al barco final (bebés, personajes que murieron) |
| `helmet`, `cap` | Casco de obra o gorra (color) |
| `vest` | Chaleco reflectante (color) |
| `coat`, `stetho`, `mask` | Bata blanca, estetoscopio al cuello y mascarilla |
| `crown`, `cape` | Corona con puntas y gemas, capa con ribete de armiño (v2.4) |
| `sash` | Banda en diagonal (cargo electo, jefe de la asamblea) |
| `guard` | Peto y casco con cresta de guardia (color del metal) |
| `hat` | Sombrero de paja de ala ancha (color) (v2.5) |
| `apron` | Delantal de barista o cocina (color) |
| `toolbelt` | Cinturón con herramientas colgando (color) |
| `muscles` | Brazos gruesos con bíceps (v2.8) |
| `headband` | Cinta en la frente (color) |
| `pens` | Bolsillo de la camisa con dos bolígrafos (cerebrito) |

**Si el narrador describe la ropa o el aspecto de alguien, tiene que verse.** «Camisa a cuadros y pantalón
de campana» → `pattern: "plaid"`, `flare: true`, y un `chips` con esas prendas en ese beat. Si falta una
prenda o un rasgo, añádelo a `KidLook` en `three/Kid.tsx`.

- Los ids son libres y se usan en `cast: [{ id: "juan" }]`.
- **El mismo personaje en las dos islas** (Exp 005): define dos ids (`diegoA`, `diegoB`) con la misma
  cara y distinta ropa (casco y chaleco en A, bata en B).
- **Figurantes con uniforme:** `CROWD_STYLE` en `cast.ts` viste a una parte (`share`) de los figurantes de
  cada isla, en los planos y en el mapa.
- **Personaje fijo del canal:** Toño (gorra roja, gafas, bigote, `build` 1.35) aparece en un cameo en cada
  vídeo, con la ropa del bando de cada isla.
- El barco usa como tripulación a los personajes de cada isla.
- **Bebés:** un personaje con `size: 0.5` en el `cast`, o el objeto `baby` en brazos de alguien.

### Poses (`pose`): elige la que muestra literalmente lo que se dice

**Básicas:** `stand`, `talk`, `point`, `walk`, `sit`, `lie`, `cheer`, `shake` (pena o miedo), `climb`,
`carry`, `hold`, `work`, `deny` (niega con la cabeza).

**Acciones:**

| Pose | Qué se ve | Objeto por defecto |
|---|---|---|
| `fish` | Pesca o lanza un golpe con la lanza | `spear` |
| `chop` | Hachazo por encima de la cabeza | `axe` |
| `hammer` | Martillea | `hammer` |
| `eat` | Come | `coconut` |
| `fight` | Puñetazos | — |
| `protest` | Cartel en alto; su texto va en `sign: "¡MÁS COMIDA!"` | `sign` |
| `sick` | Encorvado, piel verdosa | — |
| `dead` | Tumbado, gris, ojos en X; acompáñalo con una tumba (`grave`) | — |
| `sleep` | Duerme | — |
| `crouch` | Se agacha para plantar o recoger | — |
| `throw` | Lanza | `stone` |

### Expresiones (`expr`)

`neutral`, `happy`, `sad`, `angry` o `surprised`. Cada pose trae una por defecto (`fight` y `protest`
enfadado, `sick` triste…). Ponla siempre en los momentos emotivos.

### Objeto en la mano (`prop`)

coconut, spear, axe, hammer, fish, torch, sign, book, rod, basket, log, stone, bowl, shovel, flag, saw,
plank, baby, bottle, seed, phone (celular grande, legible en plano medio), charger.
v2.3: mug (taza de café), rope, flask (matraz), wrench, cable, stetho, thermo (termómetro), clipboard, pot.
v2.4: ballot (papeleta), scroll (pergamino/decreto), shell (almeja), fan (abanico real), whip (látigo).
v2.5: hoe (azadón), crook (cayado de pastor), coil (bobina de dinamo), chalk (tiza), beans (saco de café),
hook (caña corta con anzuelo grande).
v2.6: coa (palo de cavar afilado), bread (fruta del pan).
v2.8: blueprint (plano desplegado), dumbbell (pesa de piedra).

Sustituye al objeto que trae la pose. Si hace falta uno nuevo, añádelo en `three/props.tsx` (`HELD`): las
herramientas largas se dibujan hacia `-y`, prolongando el brazo más allá de la mano.

## 4. Objetos en el suelo (`props` del plano)

`{ id, x, z, rot?, s?, text? }`. Con `text` se escribe en pancartas y carteles.

grave, tent, crate, fishpile, cocopile, woodpile, rockpile, campfire, well, crop, banner, cradle, bed,
table, tower, house, wall, flagpole, barrel, boat, phone, palm.

v2.3 (`SCENE_EXTRA`): lamp, lampOff, pole, poleDown, stove, latrine, antenna, filter, fusebox, rubble,
stonehouse, woodhut, herbs, jars, coffeepot, blocks, stakes, pipe, generator, sickbed, alarm, crossflag.

v2.4: ballotbox (urna), throne (trono), granary (granero), podium (atril), canoe (canoa), shellpile
(montón de almejas), quarantine (cordón de cuarentena).

v2.5: goat (cabra), wheelbarrow (carretilla), pulley (polea en trípode), brickmold (mesa con molde de ladrillos),
bricks (pila de ladrillos), stall (puesto de mercado), dynamo, noria (rueda de agua con generador), rice (matas de
arroz), chalkpc (pizarra con una computadora dibujada), rulesboard (tabla de reglas escritas), supplies (víveres
del barco), window (pared con ventana, para «mirar por la ventana»). `tent` y `barrel` ya se pueden usar también
dentro de los constructores de decorados (`obj()` busca en `SCENE` y `SCENE_EXTRA`).

v2.6: coa (palo recargado en la pared), relic (el palo en una vitrina roja con soporte), yucapile (montón de yuca),
breadpile (montón de fruta del pan), hammock (hamaca vacía), fort (empalizada con puerta), deadtree (árbol seco),
sacks (pila de costales), ashpile (montón de ceniza).

v2.8: boulder (roca de 200 kg), lever (palanca sobre punto de apoyo levantando una roca), drafttable (mesa de dibujo
con plano), weightrack (gimnasio de piedras: banco y pesas), seawall (tramo de muro de piedra), fishtrap (nasa con un
pez), blueprint (planos enrollados en el suelo).

Si hace falta uno nuevo, añádelo en `three/props.tsx` (`SCENE`).

## 5. Apoyos gráficos

- **`chips`:** hasta 3 fichas con icono a la izquierda.
  - Iconos: fire, people, vote, crown, fish, plate, swap, trophy, down, palm, boat, wave, stone, radio,
    ruler, log, warning, storm, mountain, list, check, pencil, hand, x, clock, dizzy, hide, lock, phone,
    nosignal, baby, school, hammer, grave, house, heart.
    v2.3: coffee, drop, fever, bulb, bolt, cross, bug, sleep, filter, pill, exit, anchor, gear, stetho,
    button, plant, torch, brick, wood.
    v2.4: palace, shield, shell, scroll, meeting, skull, well, granary.
  - **No uses emojis**: salen vacíos. Si falta un icono, dibújalo como SVG en `hud/Icons.tsx`.
- **`ficha`:** carnet del personaje, `{ id, line1, line2, stats? }`, con la nacionalidad si la tiene.
  `stats` (v2.4): hasta 3 barras 0–100, p. ej. `[["CAPACIDAD", 92], ["AMBICIÓN", 9]]` (amarilla ≥ 70,
  roja ≤ 20). El retrato muestra corona, capa, banda y casco. Úsala la
  primera vez que aparece cada personaje con nombre y cuando se diga un dato suyo.
- **`fx`:** panel animado a la derecha. Hay cinco:
  - `dinner`: plato con el pescado que queda en espinas.
  - `fish3`: tres peces y el contador «x3».
  - `raft`: cañas que forman una balsa.
  - `tide`: la marea, con marcas de conteo en una piedra.
  - `fishLost`: una ola se lleva las reservas.
  - `deadPhone`: celular sin batería y sin señal.
  - `babyNames`: tarjetas de nacimientos con los nombres de `names: [...]` (en filas si son varios);
    `fxSide: "A" | "B"` elige el color del lado.
  - `school`: barras de años de escuela de A y B.
  - `workers`: contador de gente que sabe un oficio; `count: [desde, hasta]` anima el número.

  Paneles de la v2.3 (Exp 005), reutilizables en cualquier tema:
  - `buttons`: botones secretos bajo una mano; `names` = rótulo de cada botón, `count: [desde, hasta]`
    = cuántos quedan pulsados.
  - `score`: marcador A–B con la diferencia; lee la población del beat (`progress: true`).
  - `arrivals`: barco de recién llegados; `count: [se quedan, se van]`, `fxSide` elige el lado.
  - `counter`: contador genérico grande; `fxTitle`, `fxIcon` y `count: [desde, hasta]`.
  - `bars`: dos barras comparadas; `fxTitle`, `names: [A, B, unidad?]`, `count: [valorA, valorB]`.
  - `quiz`: pregunta con opciones (`fxTitle`, `names`).
  - `filter`: corte del filtro de agua por capas (`LABELS.fx.filterLayers`).
  - `fuse`: fusible que echa humo y se apaga una bombilla.

  Paneles de la v2.4 (Exp 006):
  - `ration`: dos platos con su ración; `names: [izq, der]`, `count: [1.35, 1]` (muestra «×1,35»).
  - `vote`: urna y dos barras de candidatos en %; `names` = candidatos, `count` = votos.
  - `compare`: dos vidas lado a lado (columna A y B con el nombre corto del grupo); `names: [textoA,
    textoB]` con `|` como salto de línea. **Renglones de ≤ 12 caracteres** (4 como máximo): el tamaño se
    ajusta solo, pero una línea larga queda ilegible.
  - `palaceShip`: siluetas de palacio y barco a escala (raíz del coste); `count: [palacio, barco]`.

  Paneles de la v2.5 (Exp 007):
  - `checks`: las 10 casillas de las dos islas en el mes del beat (`CHECKS` y `checksAt` en `sim.ts`); las que se
    marcan en ese beat aparecen con un salto, las que se pierden llevan una X roja parpadeante; `names` resalta
    filas (p. ej. `["GRANERO"]`). Sin `names` sirve de marcador («seis a seis»).
  - `sequence`: pasos numerados que aparecen uno tras otro con flechas (`names`, hasta 4; `fxSide` da el color).
    Útil para «primero una polea, luego una carretilla…» o «falla, desarma, repite».
  - `power`: dos medidores verticales de % con la línea de meta (`count: [A, B]`, `names: ["75"]`).

  Panel de la v2.6 (Exp 008):
  - `work`: hasta 3 medidores horizontales de «cuánto trabaja» con la marca «NORMAL = 100» (`names` y
    `count: [80, 13]` o `works`). Los valores ≤ 20 salen en rojo; `fxSide` fija el color del bando.
  Iconos nuevos para `chips`: coa, volcano, hammock, sword, ship y chain.
  v2.7: money, bank, card, voucher, up, briefcase, book. v2.8: brain, muscle, bridge, lever, blueprint.

  Los números de `bars`, `counter` y el HUD usan formato español (punto de miles, coma decimal: `fmtNum`).

  Para uno nuevo, añádelo en `hud/Fx.tsx`, en `FxKind` y en `LABELS.fx`.
- **Contadores en el HUD (genéricos desde v2.3):** junto a la barra de cada isla van los contadores de
  `HUD_STATS` en `sim.ts`: `{ key, icon, islands, hideZero?, alert?, suffix? }`, con su curva en `STATS[key]`
  (`suffix: "%"` desde la v2.5, p. ej. «% de gente con luz»).
  Ejemplo: enfermos con fiebre en `references/ejemplo-experimento-005/sim.ts`. El `sim.ts` del Exp 004
  usa el formato antiguo `{ kids, phone }`: pásalo a la lista si lo reutilizas.
- **`mark`:** efecto sobre un personaje, `{ id, kind }`:
  - `injury`: lesión; la cámara se aleja sola.
  - `tremble`: temblor.
  - `dizzy`: mareo.
  - `angry`: globo de enfado.
- **`label`:** cartel arriba. **`stamp`:** sello grande. El `label` va arriba al centro: si el personaje
  del plano tiene `tag`, se pisan; en ese beat quita el `tag` o mueve el texto al `label`.
- **Apuesta con tercera opción (v2.4):** `LABELS.betThird` (p. ej. `"NINGUNO"`) añade un tercer botón
  gris al popup y usa los nombres cortos; `LABELS.sweepTies` cambia el texto «EMPATES» del barrido.
- **`board`:** solo si la historia tiene una tabla (de ranking, de tareas, de votos…).
  - `mode`: `rank` o `check`.
  - Los textos y nombres están en `config.ts`.

## 6. Regla de oro: lo que se oye, se ve

Antes de presentar el guion, rellena esta tabla para cada beat y corrige lo que no cuadre:

| Frase | Personaje + pose + objeto | Objetos en el suelo | Gráfico/número |
|---|---|---|---|
| «Juan usa cocos para pescar» | juan · fish · coconut · tag JUAN | fishpile | ficha de Juan |
| «Tres murieron de fiebre» | 3 personajes `dead` | 3 `grave` | chip «−3» |

- **Nombres:** si se nombra a alguien, aparece con su etiqueta (`tag`) o su `ficha`.
- **Números:** si se dice un número, aparece como chip, contador, barra o gráfico.

## 7. Estructura narrativa y duración

Los 9 actos se mantienen. Su contenido es genérico; entre paréntesis, cómo se resolvió en el Experimento 001.

1. **Gancho (~20 s, 4–5 beats, todos de mapa, una sola toma continua):** el momento más contrastado y la
   promesa de un giro.
2. **Reglas y apuesta:** qué tienen igual y qué tienen distinto, cuál es la meta y la apuesta en
   comentarios (`popup`, `hold` de 5). Después, la suscripción y la tarjeta de inicio.
3. **Primeros días:** contraste entre los lados y presentación de los personajes con `ficha`. Siembra
   pistas que luego cuenten.
4. **Crisis:** un golpe del entorno (tormenta, plaga, sequía…) y cómo responde cada lado. A menudo un lado
   adopta un sistema que parece bueno (en el 001, el ranking).
5. **Alternativa:** el otro lado resuelve lo mismo de otra forma.
6. **Coste:** consecuencias humanas (enfermedad, muertes, peleas, protestas, miedo) y un estancamiento.
7. **Giro y final:** alguien cambia el rumbo y llega la carrera final (`sail` o `finish`). Diferencia pequeña.
8. **Los 100 experimentos:** «¿Fue suerte?», cuadrícula y resultado con `SWEEP_STATS`. Usa la palabra
   «experimentos».
9. **Moraleja y cierre:** un consejo justo para cada lado y la suscripción.

**Duración:**
- El narrador habla a unas 3,2 palabras por segundo.
- De referencia: 6 min ≈ 80 beats ≈ 1 150 palabras; 3 min ≈ 35–40 beats; 10 min ≈ 130 beats.
- Ajusta el número de beats por acto de forma proporcional.
- Si la duración pedida no encaja (por ejemplo, el gancho y la apuesta no caben en 1 minuto), propón la
  más cercana y explica por qué.

**Short:**
- Unos 12 beats y unos 45 s.
- Gancho, contraste, crisis, consecuencia y momento de máxima tensión.
- Termina con `popup` («¿Quién crees que…? El resultado te va a sorprender») y la tarjeta «VÍDEO COMPLETO».
- No reveles el desenlace.

## 8. Simulación y meta

**`config.ts` · `GOAL`** decide qué se construye y qué se mide:

```ts
export const GOAL = { kind: "tower", label: "ALTURA DE LA TORRE", unit: "%", max: 100 };
// población: { kind: "population", label: "POBLACIÓN", unit: "personas", max: 100 }
```

- La barra de arriba y el gráfico usan `unit` y `max`.
- Con `population`, `KEYS` guarda los habitantes vivos (empieza en 100 y baja o sube).

**`sim.ts`:**
- `KEYS.A` y `KEYS.B` son las curvas de cada isla por semana, escritas a mano para que coincidan con la
  narración: caídas por crisis, estancamientos, remontadas.
- `SAIL_WEEK` solo se usa con barco. `MAX_WEEK` es el final del gráfico.
- `HILL_WEEKS` (en `three/islandsLayout.ts`) solo se usa si el barco de B sube a la colina.
- `simulateIsland` es el modelo de los 100 experimentos. Ajusta sus parámetros para que dé un resultado
  creíble, no 100 a 0. Para comprobarlo, escribe un archivo `scripts/stats.ts` con
  `import { SWEEP_STATS } from "../src/sim"; console.log(SWEEP_STATS);` y ejecútalo con `npx tsx`
  (`npx tsx -e` se quedó colgado más de 2 minutos en Windows).

  Los parámetros publicados en la descripción tienen que ser los del código.

**Tiempo en meses (v2.3):** `WEEKS_PER_YEAR = 12` en `config.ts` convierte el campo `week` de cada beat
en meses (gráfico con un tick por año) y `timeLabel` decide el texto del contador («AÑO 4 · MES 44»).
Con `GOAL.min` la barra y el gráfico empiezan en ese valor (p. ej. 100 habitantes). `TEAM_COLORS` da el
color de cada bando.

**Números en la narración:** escríbelos con `num()` desde `SWEEP_STATS` para que nunca se desfasen. Ojo
al género: «cincuenta y uno casas» es una errata que se coló hasta el render final del Exp 005; usa
`numF()` (uno → una) delante de sustantivos femeninos y `numM()` (uno → un, veintiuno → veintiún) delante de
masculinos: «veintiún mundos», «treinta y un mundos». Revisa también los textos fijos («en el mes
cincuenta y dos», «doscientos setenta y cinco») con `scripts/revisar_numeros.py` (v2.5) antes del máster.
Con años en vez de semanas (`WEEKS_PER_YEAR = 1`, Exp 008), `timeLabel` muestra «AÑO 0 · DÍA n» en los primeros
días y «AÑO 1.000» con punto de miles; en los chips usa `dot(1100)` → «1.100».
Excepción: delante de «de cada», «de los»… el número es pronombre y va entero: «noventa y **uno** de cada cien
mundos», así que ahí usa `num()`, no `numM()`. En el Exp 007 se coló «noventa y un de cada cien» hasta la
prueba; el revisor ya lo detecta. Lee además la narración completa (`public/audio/guion.json`) una vez antes del
máster: el script solo encuentra los patrones que conoce.

**Meta de casillas (v2.5, Exp 007):** si la historia es «marcar una lista de requisitos», usa `GOAL.kind = "town"`
con `max: 10, min: 0` y haz que `progressAt` devuelva el número de casillas de `checksAt` (escalones). Cada casilla
es una lista de tramos `[mes en que se marca, mes en que se pierde?]`, así puede perderse con una tormenta y
recuperarse. El marcador de fin de año (`score`) y el gráfico leen lo mismo.

**`config.ts`, resto de valores:**
- `GROUPS.A/B`: short, island, hundred.
- `EXPERIMENT`.
- `LABELS`.
- `RANK_NAMES` y `TASKS`, solo si la historia los usa.
- `MAIN_LANGUAGE`: idioma, voz y velocidad del narrador.

## 9. Lecciones aprendidas

- **Cámara:** nunca planos quietos. La cámara ya se mueve sola.
- **Mundo vivo:** gente caminando, pájaros y peces. Ya están, no los quites.
- **Noches:** tienen que leerse bien. No oscurezcas más la iluminación nocturna.
- **Momentos:** cada uno con un gráfico propio; dos escenas distintas no pueden parecerse.
- **Personajes:** nunca los tapes con paneles. La tabla va a la derecha y los chips a la izquierda; las
  etiquetas de nombre ya se mantienen dentro del encuadre.
- **Revisión:** siempre con fotogramas a 1080p antes del render completo.
- **Semanas siempre crecientes:** el contador `SEMANA` del HUD sale de la semana de cada beat. Si un beat
  posterior tiene una semana menor, el contador retrocede y se nota. En el epílogo (vidas paralelas,
  100 experimentos) deja la semana final.
- **`ttsText`:** `guion.ts` tiene que terminar exportando `ttsText` (quita los `*` de énfasis antes de la
  voz); sin él, `npm run guion` falla.
- **Escenarios (feedback del usuario, Exp 004):** usar muchos lugares distintos de toda la isla; con 2–3
  decorados repetidos el vídeo se vuelve monótono.
- **Objetos pequeños:** un celular de tamaño real no se ve en plano medio. Los objetos clave se exageran.
- **Objeto hilo conductor (Exp 008):** si un objeto atraviesa siglos (el palo de Chencho), dale una versión por
  época: en la mano (`coa`), recargado en la pared (`coa` de suelo), en la sala del rey (`relic`) y de vuelta en
  la mano del último rey. Y una frase que vuelve: cada vez que se repite, `stamp` con la frase y quién la dice.
- **Paneles con medidor (Exp 008):** el panel `work` con una sola fila en un plano de mapa no muestra a quién se
  refiere; ponlo en un plano cercano con el personaje (Ciro sentado en el mercado, «trabaja dos»).
- **Bebés al final:** márcalos con `noCrew` para que no aparezcan de tripulación en el barco.
- **Apoyos visuales en cada beat (feedback del usuario, Exp 005):** además de variar los escenarios, cada
  plano lleva chip, panel, ficha o rótulo que refuerce lo narrado. `scripts/tabla_guion.ts` genera
  `guion_para_aprobar.md` (minuto, frase, escena, personajes y objetos, apoyo visual) para revisarlo y
  presentarlo; `scripts/check_guion.ts` avisa si los meses retroceden, cuenta palabras y combinaciones
  `set` + isla (máximo ~5 por combinación en 10 min; el Exp 005 usó 18 decorados distintos).
- **Narración en paralelo A/B:** si se alternan las islas en el mismo periodo, reparte los meses para que
  sigan creciendo (A 45–46.2, B 46.3–47.8…), o el contador retrocede.
- **Semanas como unidad (Exp 006):** con `WEEKS_PER_YEAR = 52` el HUD dice «AÑO n · SEMANA w» y la tabla
  de aprobación titula la columna «Semana». Un vídeo de ~12 min cubre bien 8–9 años.
- **Ajustar el modelo a cifras objetivo:** `references/ejemplo-experimento-006/tune.ts` hace una búsqueda
  en rejilla sobre los parámetros `T` de `sim.ts` hasta acercarse a los números que pide la historia (92 de
  100, el rey cae en ≤ 6…). Las constantes derivadas de `T` deben leerse dentro de las funciones, no
  copiarse al importar, o la búsqueda no las varía.
- **Variantes en el barrido:** `computeSweep()` puede correr el mismo modelo con otra regla (rey listo,
  asambleas dobles) y dar sus propias cifras para el epílogo.
- **`crouch` con casco:** visto de frente tapa la cara; para «mide con una cuerda» usa `hold` + `rope`.
- **El mismo personaje en dos vidas (Exp 007):** además de la ropa, dale a cada versión un objeto que la cuente
  (azadón/taza de café, cinturón de carpintero/overol de técnico, cayado/celular) y preséntala con su `ficha`.
- **Cifras que deben cuadrar entre sí:** en una meta de casillas, revisa que el marcador narrado («seis a seis
  al final del año cuatro») sale de `checksAt`; en el Exp 007 el primer borrador contaba dos veces el centro de
  salud del pueblo.
- **Una casilla que depende de un evento externo (Exp 009):** si la última casilla solo se marca con un barco
  (COMERCIO), el final se decide por quién tiene excedente cuando llega, no por quién va delante. En el barrido,
  si el barco llega cuando las dos islas ya han terminado, sale todo empate: adelanta su ventana (`shipMin`) y haz
  que el comercio tarde más sin excedente (3–6 meses) para que haya ganador.
- **Dinero en el HUD (Exp 009):** `HUD_STATS` con `money` y sufijo « M$»; mantenlo a 0 hasta que haya con quién
  gastarlo y que los saltos (cheque, venta) caigan en el mes exacto del beat que los narra.
- **Contadores grandes:** un `counter` con «4.000.000» se sale del panel; cuenta en millones (`[0, 4]`) y pon
  la unidad en el título («MILLONES DE $ QUEMADOS»).
- **Panel `compare` (Exp 010):** sus dos columnas llevan los nombres de las islas; para un «antes y después» de una sola
  persona o isla usa `counter` o dos chips («ANTES: …», «HOY: …»).
- **Unidades en `bars`:** con cifras de 4 dígitos («3.000 KG») el texto se corta; pon la unidad en `fxTitle`.
- **Empates en el barrido:** si los dos finales caen casi siempre a 1 mes, «empate = ≤ 1 mes» da demasiados; usa el
  mismo mes (Exp 010: 11 empates).
- **Accesorios y poses:** la cadena de oro queda rara con `sit`; quítasela a quien se sienta. Con `crouch`
  el objeto en la mano apenas se ve: usa `hold` si el objeto es lo que se narra.
