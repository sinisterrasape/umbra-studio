# Web de Umbra (Cloudflare)

Cada persona pide, revisa y descarga aquí los vídeos que hace su PC. Todo en planes gratuitos: Workers (página y API),
D1 (base de datos), R2 (vídeos, 10 GB) y Access (entrada con código al correo).

- **El PC llama a la web, nunca al revés**: `apps/server/src/nube/conector.ts` pregunta cada 10 s. Sin `datos/nube.json`, Umbra funciona como siempre.
- **Cada vídeo lo hace el PC de quien lo pidió, con su Claude**. Sale sin aprobación de nadie: `src/envio.ts` crea la orden al pedirlo o, si aún no hay PC, al conectarlo. El dueño ve los vídeos de todos y puede quitarlos de la web, pero no dar órdenes sobre ellos. `/api/nodo/*` solo deja a cada PC ver y cambiar lo de su dueño (`MIAS`): no quitar esa barrera, el Claude de una persona no puede atender a otra.
- **Entrada**: Access filtra y el Worker vuelve a comprobar su firma. Los PC necesitan además un token de servicio y su propia clave (la del dueño, `NODO_CLAVE`; las demás, guardadas como huella en `equipos`). Sin configurar, responde 503 a todos.
- **Desde la web** solo valen ideas y links https de YouTube, Instagram, Facebook o TikTok. Lo comprueban la web y el PC.
- **Espacio**: se reserva antes de subir (máximo 9,8 de 10 GB). Los vídeos se borran a los 3 días; los originales siguen en el PC. Al terminar se sube el ZIP de entrega y se conserva la vista previa.

## Probar en local

`.dev.vars` (no va a git) con `MODO_LOCAL=1`, `ADMIN_CORREO` y `NODO_CLAVE` (32 caracteres o más). Después:

```
npm install
npm run dev      # http://localhost:8788/api/local/entrar?correo=<correo>
npm test         # pruebas con Workers, D1 y R2 locales
```

En `apps/server`: `npx tsx test/nube.test.ts`.

## Publicada

`https://umbra-studio.shadowyield.workers.dev`. Tras un cambio: `npm run build` y `npx wrangler deploy` (con migraciones nuevas, antes `npx wrangler d1 migrations apply umbra --remote`).

- **Dar o quitar entrada a alguien:** Cloudflare → Zero Trust → Controles de Access → Políticas → «Umbra: personas».
- **Conectar este PC (o renovar su credencial):** crear un token de servicio en Zero Trust → Credenciales de servicio, permitirlo con una política «Autenticación de servicio» en la web y ejecutar `node conectar.mjs <carpeta datos>`. Crea `datos/nube.json`.
- **PC de los conocidos:** un segundo token de servicio en la misma política y `node conectar.mjs conocidos`. Cada persona crea su código en «Mi PC» y lo pega en Umbra → Ajustes. Para echar a alguien: quitar su correo en Access y desconectar su PC en la web.
- **Desconectar este PC:** borrar `datos/nube.json` y el token de servicio.
- Secretos en la web: `ADMIN_CORREO`, `NODO_CLAVE`, `NODO_ACCESO_ID`, `ACCESO_EQUIPO`, `ACCESO_AUD`, `CONOCIDOS_ACCESO_ID` y `CONOCIDOS_ACCESO_SECRETO`.
