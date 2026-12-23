# Fase · Guion (Animatomía)

Equivale a la fase B de `PROTOCOLO.md` (léelo por rangos). Parte de `analisis.md` aprobado y de `ESTADO.md`
(aplica primero las «Notas del usuario pendientes»).

1. Copia el ejemplo más parecido de la skill (`references/ejemplo-*/guion.ts`) a `src/guiones/<id>.ts` y apúntalo
   en `src/guiones/activo.ts`. Lee `references/guia-guion.md` y, por rangos, los tipos de `src/guion.ts`.
2. Escribe los planos: texto propio en 2.ª persona con técnicas de enganche, cámara en movimiento, escenario,
   animal, actores, rayos X, etiquetas (ancla en el cuerpo o en un actor), rótulos, tarjetas, gráficos (cifras con
   `fuente`) e IMAGEN REAL. Calcula las palabras de cada plano: (segundos − 0,2) × 4,3.
3. **LEY de recursos:** cada recurso que pida el guion queda en «Recursos del guion» de `ESTADO.md` con su fuente.
   Si hace falta una pieza nueva del motor (otro escenario, otro tipo de animal, mapa, diorama…), anótala.
4. Si el animal es nuevo, rellena `MODELO` en `src/guion.ts` con lo previsto (archivo, orientación, crédito); la
   anatomía y el rig se miden en la prueba.
5. **Formatos elegidos** (`umbra_opciones.json`): con vídeo largo, `GUION`; con Short, `SHORT` en el mismo archivo
   (planos propios `s01`…, 30–60 s, gancho en el primer segundo; ver «Short vertical» en `SKILL.md`). Lo que no se
   eligió se queda vacío (`export const SHORT: Beat[] = []`, o un `GUION` mínimo si solo hay Short). Todo en el
   idioma elegido (narración y textos en pantalla); la voz la pone la plataforma.
6. **Cada plano tiene que verse lleno** (fallos de pruebas anteriores):
   - si ocultas el animal, pon en su lugar un actor, un gráfico, un rótulo o una IMAGEN REAL: nunca solo el fondo;
   - un gráfico o una IMAGEN REAL entra al menos 1,5 s antes del corte (si no, el panel sale vacío o a medio entrar);
   - el gráfico `ciclo` lleva siempre `pasos` (y `titulo`) de este vídeo: sin ellos salen los de la mantis;
   - cada IMAGEN REAL lleva `archivo` y `credito` (autor · fuente · licencia) del clip libre que se descargará.
7. Comprueba con `npx tsc --noEmit` (filtra con `tail`).

**No ejecutes `npm run preparar`:** al terminar tú, la plataforma genera la voz real y `guion_para_aprobar.md`
(duración, palabras/s y silencio al final de cada plano, del vídeo largo y del Short), que es lo que verá el usuario. Termina con un resumen de
5 líneas: duración prevista, planos, escenarios, recursos y piezas nuevas del motor.
