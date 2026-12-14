# Ejemplo · «Eres una mantis… y un gusano te obliga a ahogarte»

Primer vídeo del estilo (2026-12-13/14). Referencia: https://youtu.be/CeQaYbZ9_DY (@faunatomia3d). Guion propio.

- **Resultado:** 22 planos, 2:25 (4.352 fotogramas a 30 fps), todo el 3D en Blender Cycles (~2 h en una RTX 5050 a
  960×540), Remotion para HUD, voz y cortes. Voz `es-MX-JorgeNeural`, rate por plano de +20 % a +45 %, ~4,3 pal/s.
- **Bloques:** gancho (e01–e03) → cómo entra (e04–e08) → dentro de ti (e09–e12) → el brillo (e13–e15) →
  el salto (e16–e21) → cierre (e22, canal ANIMATOMÍA).
- **Escenarios:** estudio, orilla con piedra al atardecer, fondo del río, bajo la superficie (ventana de Snell).
- **Animales:** mantis (GLB de Sketchfab + `blender/mantis.rig.json`), gusano gordiano (código), huevos (cordón
  gelatinoso por código), larva de quironómido (código), mosquito y trucha (GLB temporales de Sketchfab).
- **Datos:** Obayashi et al., Universidad de Kobe, Current Biology 2021 (atracción por la luz polarizada horizontal);
  Sato et al. 2011 (hasta el 60 % de la energía anual de las truchas en arroyos de Japón).
- **Archivos:** `guion.ts` (el guion tal como se renderizó), `narracion.json` (texto aprobado y fotogramas por plano),
  `tramos_fijos.json` (duraciones que se mantuvieron al cambiar la voz), `CREDITOS_modelos.md`.

## Lecciones
- three.js en el navegador se veía «generado»: el salto de calidad vino de renderizar en Blender (DOF, motion
  blur, HDRI, texturas PBR, SSS) con la misma cámara exportada fotograma a fotograma.
- Mallas de Sketchfab con agujeros: el pesado por «calor» de Blender falla; `rig_animal.py` usa caminos geodésicos.
- Convertir un gltf a glb: empaquetarlo tal cual (Blender lo descoloca). Modelos sin alas separadas (fotogrametría):
  se ocultan los trozos planos lejos del tórax y se dibujan alas que baten.
- Cambiar solo la voz: `tramos_fijos.json` + rate por plano en `gen_voz.py` evita volver a renderizar Blender.
