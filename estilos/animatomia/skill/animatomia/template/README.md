# Animatomía · plantilla de un vídeo

Copia de trabajo de un vídeo del estilo Animatomía (la crea `scripts/nuevo_video.py` de la skill). Manual: `SKILL.md`
y `PROTOCOLO.md` de la skill; guías en `references/`.

## Comandos (desde esta carpeta)
```
npm run voz            # guion → public/audio/guion.json → voz edge-tts es-MX-JorgeNeural +20 % (public/audio/voz.json)
npm run preparar       # voz + efectos + guion_para_aprobar.md (tabla con duración real y palabras/s)
npm run rig            # (si el animal es nuevo) GLB estático → <animal>_anim.glb con esqueleto y clips (Blender)
npm run blender-baja   # escena.json + render de cada plano en Blender a 960×540 → public/blender/<beat>.mp4
npm run prueba         # Remotion: HUD, voz, música y cortes encima → out/prueba_baja.mp4
npm run fotogramas     # hoja de fotogramas (con three.js) para revisar encuadres sin renderizar Blender
npm run blender-hd     # render final del 3D a 1920×1080
npm run master         # out/video_master.mp4 (1080p30)
npm run limpiar-recursos -- --si   # borra modelos, HDRI, texturas y clips descargados (tras la entrega)
```
Blender: variable `BLENDER`, `blender` en el PATH o la instalación por defecto (cualquier 4.2+; probado con 5.3).

## Estructura
- `src/guion.ts` tipos del beat (cámara, escenario, animal, actores, rayos X, etiquetas, rótulo, tarjeta, gráficos,
  imagen real), colores del estilo, `MOTOR_3D` y `MODELO` (archivo, orientación, anatomía y crédito).
- `src/guiones/<id>.ts` guion del vídeo; `activo.ts` lo elige. Ejemplo: `mantis-gordiano.ts`.
- `src/tiempos.ts` duración de cada plano = voz + 0,15 s (narración continua), o la fija de `public/audio/tramos_fijos.json`.
- `src/escena/` cámara determinista, estado del animal, escenarios, actores, rayos X (three.js, para revisar y respaldo).
- `scripts/exportar_escena.ts` → `out/escena.json` (cámara, animal y actores por fotograma, la misma fuente que el HUD).
- `blender/planos/video.py` renderiza cada plano; `comun.py` estudio, luces, DOF, motion blur, generador de cuerpos
  segmentados; `globo.py`, `regla.py`, `larva_quironomido.py` recursos reutilizables; `rig_animal.py` esqueleto y clips.
- `src/hud/` etiquetas con corchetes, rótulos, tarjetas, gráficos e IMAGEN REAL.

## Lo que no va a git
Modelos (`public/modelos/*.glb`, `public/modelos/temp/`), HDRI y texturas (`blender/temp/`), clips reales
(`public/real/`), renders (`public/blender/`, `out/`) y voces. Se descargan para cada vídeo, se usan y se borran.
