# Un solo proceso para todos los estilos

Todos siguen los mismos pasos y cambian solo sus herramientas (`apps/server/src/estilos/proceso.ts`, `PASOS`).

| Paso | Quién | Qué hace | Tiene que declarar |
|---|---|---|---|
| entrada | Bruno (código) | Reúne el material y crea la carpeta | nada: es de Umbra |
| analisis | Leo, y Gemini | Entiende a fondo la referencia, o la idea si no hay vídeo | `documento`; se aprueba |
| guion | Vera, y voz | Escribe el guion y mide la voz | `documento`; se aprueba |
| prueba | Nico, y render en baja | Escenas y vídeo de prueba | `entregables`; se aprueba |
| entrega | Marta, y render final | Textos, vídeo final y comprobación | `verificar` y `entregables` |

## Cómo mira Leo

Antes de que la IA escriba `analisis.md`, Gemini ve el vídeo de YouTube por su enlace (`apps/server/src/ingest/referencia.ts`, `mirarAFondo`):

1. El vídeo entero, en una pasada: historia, personajes, voces, cámara, luz, brillos, color, escenarios, movimiento, montaje, sonido y textos.
2. El primer minuto plano a plano: 4 imágenes por segundo y alta calidad.
3. Hasta 3 momentos clave de después, de 15 segundos: 6 imágenes por segundo y alta calidad.

Queda en `entrada/mirada.md`. Lo visto se guarda (`mirada.json`): si se corta, sigue por lo que falte. Si a Gemini se le acaba el
uso, sigue sola otra IA, con hojas de fotogramas (24 a 96 de todo el vídeo y hasta 60 del primer minuto); lo que Gemini ya vio se aprovecha. Si falla por
otra cosa (falta la clave, no hay programa, está saturado), la fase espera a la persona: reintentar o seguir con otra IA.

**Lo que no está en YouTube** (archivos propios, TikTok, Instagram, Facebook): Umbra sube sin preguntar, con un aviso al elegir el vídeo, una copia ligera (hasta 1280 px, 12 imágenes por segundo, sin los datos del original) a los archivos
temporales de la cuenta de esa persona, con `gemini-api files upload`, y la borra al acabar, también si falla o se cancela. Si no se puede borrar, Google lo
hace a las 48 horas. No gasta las horas diarias de YouTube. Sabiendo que no queda uso, no sube nada durante una hora.

Se copia cómo está hecho el original; el dibujo es el del estilo, y texto, personajes y marcas son propios.

## Cómo se arma un estilo

`estilos/<id>/estilo.json` dice solo lo suyo y `proceso` pone el resto:

```json
{ "id": "grabado", "nombre": "Grabado antiguo", "descripcion": "…", "grupo": "imprenta", "proceso": "biblioteca" }
```

- **Procesos** (`estilos/_comun/<proceso>/proceso.json`): `umbra` tiene los pasos, opciones y permisos comunes. `biblioteca` (dibuja en `escenas.js`), `stickman` (en `escenas.py`) y `remotion` lo heredan con `hereda`.
- **Cambiar algo en un estilo:** se escribe solo ese campo. Los objetos se completan y las listas se cambian enteras. `opciones` como objeto cambia o añade por id (`{ "duracion": { "max": 300 } }`); `herramientas_extra` suma permisos.
- **Instrucciones comunes** (`_comun/umbra/fases/`): guion y entrega, con huecos `{{…}}` que rellena `textos`. Las rutas parten siempre de la carpeta del estilo.
- **Herramientas distintas** (Remotion, Blender, ffmpeg…): un proceso nuevo que hereda de `umbra` y cambia las órdenes `local` y `verificar`.
- Si algo falta o va fuera de orden, el estilo sale con el error escrito y no se puede usar.

## Un estilo nuevo de la biblioteca

Carpeta con `estilo.json` (como el de arriba), `ESTILO.md`, `estilo.js`, `ejemplo_escenas.js` y `miniatura.jpg`. Comprobarlo: `npx tsx test/proceso.test.ts` desde `apps/server` (sube el número de estilos). Leo: `npx tsx test/leo.test.ts` y `test/musica.test.ts`.

## Los que usan otras herramientas

- **100 vs 100 y Animatomía** heredan de `remotion`: Remotion, render en la GPU, sin opciones propias. Leo usa las instrucciones comunes y cada uno añade su encuesta con el texto `propio`. Guion, prueba y entrega siguen con sus `fases/`.
- **Positive Music** hereda de `umbra` y no tiene guion: `"sin": { "guion": "motivo" }` (solo se pueden saltar `analisis` y `guion`). Leo solo analiza la música: con `"escuchar": "referencia"`, Gemini oye el primer minuto del enlace elegido, sin imagen, y lo deja en `entrada/musica_referencia.md`. Sin enlace no se usa Gemini.
- `null` en la ficha quita lo heredado. `"antes": { "preparar": "analisis" }` cambia el nombre de una fase en los vídeos ya empezados.
