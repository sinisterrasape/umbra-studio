# Fase · Guion (Animatomía)

Equivale a la fase B de `PROTOCOLO.md` (léelo por rangos). Parte de `analisis.md` aprobado y de `ESTADO.md`
(aplica primero las «Notas del usuario pendientes»).

1. Copia el ejemplo más parecido de la skill (`references/ejemplo-*/guion.ts`) a `src/guiones/<id>.ts` y apúntalo
   en `src/guiones/activo.ts`. Lee `references/guia-guion.md` y, por rangos, los tipos de `src/guion.ts`.
2. **El vídeo se parece lo más posible a la referencia** (regla del usuario): abre `entrada/hoja_fotogramas.jpg` y
   `entrada/transcripcion.txt` y sigue su orden de ideas, sus ganchos y promesas, y sus recursos visuales. El texto es propio.
   Escribe los planos según `references/guia-guion.md`:
   - gancho con pérdida concreta, «¿POR QUÉ?», bucle abierto «al final» con sello, re-promesas y pago con «¿te acuerdas…?»;
   - **algo nuevo en pantalla cada 2–3 s**: 2–3 `camara.tomas` por plano con ángulos variados (detalle, contrapicado,
     pov, cenital…);
   - **lo que se nombra aparece al nombrarlo**: actores, etiquetas y sellos con `en: P("palabra")`;
   - etiquetas, sellos, cotas, enfoques, lupa, tarjetas `escala`/`porcentaje` e IMAGEN REAL (`pantalla: "completa"` como la referencia).

   Palabras de cada plano ≈ segundos × 2,7. La duración la marca la historia: no la comprimas.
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
7. Comprueba con `npx tsc --noEmit` (filtra con `tail`) y con `npx tsx scripts/comprobar.ts --solo-guion`. Sin voz todavía, el
   tiempo de cada palabra es una estimación; corrige todo lo que no sea «falta el clip» o «falta el modelo».

**No ejecutes `npm run preparar`:** al terminar tú, la plataforma genera la voz real y `guion_para_aprobar.md`
(duración, palabras/s y silencio al final de cada plano, del vídeo largo y del Short), que es lo que verá el usuario. Termina con un resumen de
5 líneas: duración prevista, planos, escenarios, recursos y piezas nuevas del motor.

<!-- umbra escribe: src/guiones/activo.ts -->
