# Un solo proceso para todos los estilos

Todos siguen los mismos pasos y cambian solo sus herramientas (`apps/server/src/estilos/proceso.ts`, `PASOS`).

| Paso | Quién | Qué hace | Tiene que declarar |
|---|---|---|---|
| entrada | Bruno (código) | Reúne el material y crea la carpeta | nada: es de Umbra |
| analisis (opcional) | Leo | Estudia el vídeo de referencia | `documento`; se aprueba |
| guion | Vera, y voz | Escribe el guion y mide la voz | `documento`; se aprueba |
| prueba | Nico, y render en baja | Escenas y vídeo de prueba | `entregables`; se aprueba |
| entrega | Marta, y render final | Textos, vídeo final y comprobación | `verificar` y `entregables` |

## Cómo se arma un estilo

`estilos/<id>/estilo.json` dice solo lo suyo y `proceso` pone el resto:

```json
{ "id": "grabado", "nombre": "Grabado antiguo", "descripcion": "…", "grupo": "imprenta", "proceso": "biblioteca" }
```

- **Procesos** (`estilos/_comun/<proceso>/proceso.json`): `umbra` tiene los pasos, opciones y permisos comunes. `biblioteca` (dibuja en `escenas.js`) y `stickman` (en `escenas.py`) lo heredan con `hereda` y cambian la prueba.
- **Cambiar algo en un estilo:** se escribe solo ese campo. Los objetos se completan y las listas se cambian enteras. `opciones` como objeto cambia o añade por id (`{ "duracion": { "max": 300 } }`); `herramientas_extra` suma permisos.
- **Instrucciones comunes** (`_comun/umbra/fases/`): guion y entrega, con huecos `{{…}}` que rellena `textos`. Las rutas parten siempre de la carpeta del estilo.
- **Herramientas distintas** (Remotion, Blender, ffmpeg…): un proceso nuevo que hereda de `umbra` y cambia las órdenes `local` y `verificar`.
- Si algo falta o va fuera de orden, el estilo sale con el error escrito y no se puede usar.

## Un estilo nuevo de la biblioteca

Carpeta con `estilo.json` (como el de arriba), `ESTILO.md`, `estilo.js`, `ejemplo_escenas.js` y `miniatura.jpg`. Comprobarlo: `npx tsx test/proceso.test.ts` desde `apps/server` (sube el número de estilos).

## Pendiente

100 vs 100, Animatomía y Positive Music siguen con su ficha completa, que vale igual. Positive Music llama `preparar` a su guion. Pasarlos de uno en uno.
