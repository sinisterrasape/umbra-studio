# Web de Umbra (Cloudflare)

Cada persona pide, revisa y descarga aquí los vídeos que hace su PC. Todo en planes gratuitos: Workers (página y API),
D1 (base de datos), R2 (vídeos, 10 GB) y Access (entrada con código al correo).

- **El PC llama a la web, nunca al revés**: `apps/server/src/nube/conector.ts` pregunta cada 10 s y, entre medias, escucha en `/api/nodo/espera` para contestar en un segundo o menos. Sin `datos/nube.json`, Umbra funciona como siempre.
- **Cada vídeo lo hace el PC de quien lo pidió, con su motor de IA** (Claude, Antigravity, ChatGPT o Gemini). Sale sin aprobación de nadie: `src/envio.ts` crea la orden al pedirlo o, si aún no hay PC, al conectarlo. El dueño ve los vídeos de todos y puede quitarlos de la web, pero no dar órdenes sobre ellos. `/api/nodo/*` solo deja a cada PC ver y cambiar lo de su dueño (`MIAS`): no quitar esa barrera, el Claude de una persona no puede atender a otra.
- **Entrada**: Access comprueba que el correo es de quien entra (código) y el Worker vuelve a comprobar su firma. **Quién tiene acceso lo decide la web**: cualquiera puede pedirlo y solo `ADMIN_CORREO` lo acepta, lo quita o elimina la cuenta (`src/usuarios.ts`). Todo lo que se registre en `index.ts` después de `exigirActivo` queda cerrado a quien no esté aceptado, y también su PC. Los PC necesitan además un token de servicio y su propia clave (la del dueño, `NODO_CLAVE`; las demás, guardadas como huella en `equipos`). Sin configurar, responde 503 a todos.
- **Desde la web** solo valen ideas y links https de YouTube, Instagram, Facebook o TikTok. Lo comprueban la web y el PC.
- **Espacio**: los vídeos se quedan en el PC de cada uno. A la web se sube sola la vista previa que hay que revisar (3 días); de la entrega, solo lo que se pide con «Traer» (1 día). Se reserva antes de subir (máximo 9,8 de 10 GB).
- **App del celular**: es esta misma web, instalable (`publico/`: ficha, iconos y `sw.js`, que solo muestra avisos y no guarda nada). El celular manda y descarga; el vídeo lo hace el PC.
- **Avisos**: `src/avisos.ts` los cifra y los manda a los aparatos de su dueño cuando toca revisar, termina, llega una copia o falla. Se firman con `AVISOS_CLAVE`; si se cambia, cada persona tiene que activarlos otra vez.

- **Publisher** (`src/publisher.ts`): el PC cuenta en `/sync` sus canales, publicaciones y vídeos listos, sin el permiso de YouTube ni rutas; el celular le deja órdenes en `pedidos_pc` y espera la respuesta. Todo va por `correo`: nadie ve lo de otro, tampoco el dueño. Con el PC apagado no se guarda ninguna orden. Las órdenes y los textos se borran al día siguiente; lo demás, a los 28 días sin noticias del PC. Las pantallas son las de `apps/web`, con `web/src/lugar.ts` en lugar de su `api.ts`.

- **Las pantallas del PC en el celular** (`src/pantallas.ts`; `DISEÑO.md`, «El celular, igual que el PC»): catálogo y proyectos salen de lo que guarda el PC en `equipos`; lo demás se le pregunta con un pedido `umbra`, que se borra al leerlo. El PC solo contesta lo que está en su lista `PERMITIDO`: no ampliarla con claves, conexiones, instalaciones ni borrados. Los proyectos empezados en el PC son privados (`solicitudes.privada`), también para el administrador.
- **El editor en el celular** (`DISEÑO.md`, «Editor», paso 8): las órdenes van por ese mismo canal y los archivos grandes por R2, en `editor/<proyecto>/<versión>/…`, 1 día y fuera de las listas. `npm run build` copia a `/capa/` el código y las fuentes que pintan los subtítulos: son los únicos que esa página puede ejecutar.

## Probar en local

`.dev.vars` (no va a git) con `MODO_LOCAL=1`, `ADMIN_CORREO` y `NODO_CLAVE` (32 caracteres o más). Después:

```
npm install
npm run dev      # http://localhost:8788/api/local/entrar?correo=<correo>
npm test         # pruebas con Workers, D1 y R2 locales
```

En `apps/server`: `npx tsx test/nube.test.ts`.

- **Versión de Umbra** (`src/version.ts`, `web/src/Umbra.tsx`): cada PC cuenta la suya en `/sync` y se compara con `version.json`, que va dentro del Worker: hay que desplegar con cada versión. El botón solo deja una orden en `equipos.actualizar`; el PC decide cuándo y de dónde se descarga. Nadie puede actualizar el PC de otra persona, tampoco el dueño.

## Publicada

`https://umbra-studio.shadowyield.workers.dev`. Con versión nueva, primero `node publicar.mjs` (sube el paquete de Umbra a R2). Tras un cambio: `npm run build` y `npx wrangler deploy` (con migraciones nuevas, antes `npx wrangler d1 migrations apply umbra --remote`).

- **Dar o quitar entrada a alguien:** en la web, Cuenta → Usuarios. Las solicitudes también se contestan en el Umbra del PC del dueño, en «Personas» (`/api/nodo/personas`): ese PC no pide código, así que desde ahí solo se ve y se responde a quien espera; quitar, eliminar o desconectar, solo en la web. En Access, «Umbra: personas» admite cualquier correo; el plan gratuito tiene 50 plazas y cada correo que entra, aunque no se le acepte, ocupa una (se libera sola a los 2 meses sin entrar).
- **Conectar este PC (o renovar su credencial):** crear un token de servicio en Zero Trust → Credenciales de servicio, permitirlo con una política «Autenticación de servicio» en la web y ejecutar `node conectar.mjs <carpeta datos>`. Crea `datos/nube.json`.
- **PC de los conocidos:** un segundo token de servicio en la misma política y `node conectar.mjs conocidos`. Cada persona crea su código en «Mi PC» y lo pega en Umbra → Ajustes. Para echar a alguien: Cuenta → Usuarios → «Quitar acceso».
- **Desconectar este PC:** borrar `datos/nube.json` y el token de servicio.
- Secretos en la web: `ADMIN_CORREO`, `NODO_CLAVE`, `NODO_ACCESO_ID`, `ACCESO_EQUIPO`, `ACCESO_AUD`, `CONOCIDOS_ACCESO_ID`, `CONOCIDOS_ACCESO_SECRETO`, `YOUTUBE_APP` (`npx wrangler secret put YOUTUBE_APP < ../../datos/youtube-app.json`) `AVISOS_CLAVE` y `PERMISO_CLAVE` (se crean sin mostrarlas con `node clave-avisos.mjs` y `node clave-permiso.mjs`; la segunda escribe además la clave pública que va en Umbra).
