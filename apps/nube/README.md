# Web de Umbra (Cloudflare)

Cola de vídeos, decisiones del dueño del PC y vídeos descargables. Todo en planes gratuitos: Workers (página y API),
D1 (base de datos), R2 (vídeos, 10 GB) y Access (entrada con código al correo).

- **El PC llama a la web, nunca al revés**: `apps/server/src/nube/conector.ts` pregunta cada 10 s. Sin `datos/nube.json`, Umbra funciona como siempre.
- **Lo de otras personas no se procesa**: se guarda con `propia = 0` y `/api/nodo/sync` solo entrega lo que tiene `propia = 1`. No quitar esta barrera sin que cada uno use su propio Claude y el render esté aislado.
- **Entrada**: Access filtra y el Worker vuelve a comprobar su firma. El PC necesita además un token de servicio y `NODO_CLAVE`. Sin configurar, responde 503 a todos.
- **Desde la web** solo valen ideas y links https de YouTube, Instagram, Facebook o TikTok. Lo comprueban la web y el PC.
- **Espacio**: se reserva antes de subir (máximo 9,8 de 10 GB). Los vídeos se borran a los 3 días; los originales siguen en el PC. El ZIP de entrega no se sube.

## Probar en local

`.dev.vars` (no va a git) con `MODO_LOCAL=1`, `ADMIN_CORREO` y `NODO_CLAVE` (32 caracteres o más). Después:

```
npm install
npm run dev      # http://localhost:8788/api/local/entrar?correo=<correo>
npm test         # pruebas con Workers, D1 y R2 locales
```

En `apps/server`: `npx tsx test/nube.test.ts`.

## Publicada

`https://umbra-studio.jasinisterra2001.workers.dev`. Tras un cambio: `npm run build` y `npx wrangler deploy` (con migraciones nuevas, antes `npx wrangler d1 migrations apply umbra --remote`).

- **Dar o quitar entrada a alguien:** Cloudflare → Zero Trust → Controles de Access → Políticas → «Umbra: personas».
- **Conectar este PC (o renovar su credencial):** crear un token de servicio en Zero Trust → Credenciales de servicio, permitirlo con una política «Autenticación de servicio» en la web y ejecutar `node conectar.mjs <carpeta datos>`. Crea `datos/nube.json`.
- **Desconectar este PC:** borrar `datos/nube.json` y el token de servicio.
- Secretos en la web: `ADMIN_CORREO`, `NODO_CLAVE`, `NODO_ACCESO_ID`, `ACCESO_EQUIPO` y `ACCESO_AUD`.
