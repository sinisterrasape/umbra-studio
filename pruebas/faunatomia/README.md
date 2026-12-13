# Prueba · estilo Faunatomía (30 s)

Escena de prueba antes de crear `estilos/faunatomia/`. No forma parte todavía de Umbra Studio.
Análisis de las referencias: `PLATAFORMA\faunatomia-analisis\ANALISIS_FAUNATOMIA.md` (fuera de git).

Guion propio: gancho en segunda persona («Eres una mantis…», etiqueta «TÚ»), «¿POR QUÉ?», corte seco a rayos X con
el gusano gordiano dentro del abdomen, ventana «● IMAGEN REAL» y tarjeta de dato. 7 planos (≈4-5 s cada uno).

## Pasos (Windows, desde esta carpeta)
```
npm install
npm run voz          # Piper es_ES-davefx-medium (se descarga si falta) → public/audio/voz/*.wav + voz.json
npm run sfx          # pop, ding, rayos y música sintetizados → public/audio/sfx/
npm run prueba       # out/prueba_baja.mp4 (960×540)
npm run fotogramas   # out/fotogramas/*.png + out/hoja_prueba.jpg (2 por plano)
node scripts/comparar.mjs <vídeo de referencia de la mantis>   # hoja lado a lado
```
Sin Piper: `python scripts/gen_voz.py --sin-voz` (duraciones estimadas, sin audio de voz).

## Archivos opcionales (no van a git)
- `public/modelos/mantis.glb`: modelo con licencia libre (CC0/CC-BY). Si falta se usa la mantis hecha por código.
  Ajustes en `MODELO` (`src/guion.ts`): `rotacion` para que la cabeza mire a +X, `largo`, `ajuste` y `credito`.
- `public/real/gordiano.mp4`: clip real con licencia libre para la ventana «IMAGEN REAL» (si falta, marcador).

## Estructura
- `src/guion.ts` beats (texto, cámara, rayos X, etiquetas, rótulo, tarjeta, imagen real), colores medidos y `MODELO`.
- `src/tiempos.ts` duración de cada plano = voz + 0,35 s. `src/escena/camara.ts` cámara determinista y proyección
  3D → pantalla para anclar las etiquetas.
- `src/escena/` fondo radial + bokeh con semilla, hoja, luces (cenital + contra cian), mantis por código o GLB,
  material de rayos X (Fresnel, corte seco) y órganos por código (intestino, gusano).
- `src/hud/` etiquetas con corchetes y línea guía (0,25 s), rótulo, tarjeta (cian/amarillo) e imagen real.

## v5 · Animación con Blender (gratis)
`npm run rig` (necesita `blender` en el PATH; vale cualquier Blender 4.2+ instalado en el PC, fuera del proyecto)
convierte el GLB estático en `public/modelos/mantis_anim.glb` con esqueleto y clips:
- `blender/rig_animal.py`: normaliza el modelo, crea los huesos de `blender/<animal>.rig.json`, pesa la malla
  por caminos sobre la superficie (el «calor» de Blender falla con mallas de Sketchfab), corrige la pose de
  reposo (`pose_base`), apoya las patas en el suelo y genera los clips `reposo`, `andar` (trípode) y `zarpazo`.
- `blender/mantis.rig.json`: articulaciones medidas una vez por modelo (vistas ortográficas + caminos geodésicos).
- Remotion reproduce el clip del plano con `AnimationMixer` fijando el tiempo de cada fotograma (determinista);
  los rayos X usan el mismo esqueleto (skinning en el shader).
Para otro animal: nuevo `<animal>.rig.json` (y, si es otro tipo de cuerpo, sus clips en `rig_animal.py`).
