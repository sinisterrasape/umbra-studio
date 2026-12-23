"""B8 · Mitología griega en 3D. escenas.py se ejecuta dentro de Blender, una vez por formato. Metros y segundos; giro en grados (0 = mira a +X,
90 = al fondo +Y, 180 = a −X, -90 = a la cámara del ejemplo). La acción va cerca de (0, 0, 0), con el suelo en z = 0.

escenas.py define:
  PLANOS   = [Plano(inicio, fn, lugar, cielo='ocaso', entra='corte'), …, Rebobina(inicio, desde, hasta)]      el primero, en 0
             fn(s, u): coloca TODO lo que se ve en ese plano y pone la cámara. s = segundos desde el corte; u = 0…1. Lo que no se coloca no sale.
             Puede devolver dict(cielo=…, sol=grados, destello=0–1, negro=0–1).
             entra: 'corte' · 'latigo' (barrido) · 'zoom' · 'destello' · 'negro'. Cada uno trae ya su sonido.
             Rebobina: vuelve atrás como una cinta lo visto entre «hasta» y «desde» (dura .45–.6 s).
  EFECTOS  = [(segundo, id de recursos.md, volumen 0–1)]
  MUSICA   = [(desde, hasta, id, volumen ≈1)]      opcional: varias músicas; un hueco entre tramos es silencio
  ROTULOS  = [(desde, hasta, 'UNAS HORAS ANTES')]  opcional: texto grande arriba, 1–5 palabras
Ya definidos: T (tiempos de la voz de este formato: T[i].inicio, T[i].fin, T.palabra(i, 'oro'), T.duracion), VERTICAL (True en el Short), FORMATO.

PERSONAJES (créalos una vez, arriba del archivo)
  M = Figura('Midas', pelo='#c4511c', tunica='#fff0d8', banda='#c8322b', barba=.10, corona='corona', capa='#b3242c', escala=1)
      barba 0 (sin) · .10 corta · .26 larga   corona 'corona'|'laurel'|'diadema'|None   peinado 'melena'|'corto'|'largo'|'coletas'|'calvo'|'serpientes'
      casco='#c8322b' (color del penacho)   alas='#fff7e8'   cuernos=True, hocico=True (minotauro)   ciclope=True   piel=color
      escala: niño .72 · persona 1 · dios 1.2 · gigante 2–3
  M.pose(gesto('alegre', s), x=0, y=0, giro=-90, …)      junta varios dict y opciones; lo último manda
      x y z giro · incl (>0 hacia delante) · lado · alto (agacharse <0) · cab=(lado, abajo, izquierda) en radianes · mira=(x, y, z) la cabeza lo sigue
      boca 0–1 · habla=True · ojo 0–1 · susto 0–1 · ceja −1 pena … 1 enfado · viento 0–1 (capa) · alas · toca={'D': (x, y, z)} mano a un punto del lugar
      manos={'I': (delante, izquierda, alto), 'D': (…)} respecto al personaje · fijo=True (estatua: ni respira ni parpadea)
  gesto(nombre, s): quieto alegre horror triste furia orgullo piensa senala alza ofrece abraza empuja arrodilla caido sentado vuela cae lucha
      pies=False: solo de cintura para arriba, para juntarlo con caminar.   entre(gestoA, gestoB, k): mezcla de 0 a 1
  M.camina(s, (x0, y0), (x1, y1), duracion, corre=False)    → dict para pose: posición, giro y pasos.  Andar ≈ 1,2 m/s; correr ≈ 2,5 m/s
  M.cara() · M.mano('D') · M.mundo((x, y, z))               puntos del lugar (después de pose)
  M.onda.pon(radio, centro, 'oro'|'piedra'|'hielo'|'sombra'|'fuego')   se transforma desde ese punto; el radio crece con s (entera ≈ 3)

OBJETOS
  o = objeto('cofre'): rayo rayo_cielo lanza tridente espada escudo cofre tapa copa antorcha fuego brasero manzana roca pedestal anfora trono barca lira columna arbol
  o.pon(x, y, z, giro, incl, lado, esc) en este plano · o.en(M, 'D', giro=(0, 0, 0)) en la mano · o.fijo('terraza', x, y, …) siempre en ese lugar · o.onda.pon(…)
  Propio: Objeto('Cera', lambda: (malla(lambda b: bola(b, (0, 0, .2), .2), '#ffe9b0'), …)).  malla(fn, color, borde=.016, liso=True, funde=0, plano=False)
      dentro de fn(b): bola(b, centro, radio|(rx, ry, rz)) · caja(b, centro, medidas) · torno(b, [(radio, z), …]) · mechon(b, puntos, r0, r1) tubo curvo
      funde=.02 une las piezas en una forma suave (monstruos, animales, nubes)

LUGARES (zona libre alrededor de 0, 0)
  terraza  palacio abierto con columnas, mar y montañas (libre ±7 × −8…4)      sala  salón del trono: trono en (0, 5.7), braseros (±9 × −6…3)
  olimpo   disco de mármol sobre nubes, trono en (0, 5.2) (radio 6)             cueva  inframundo, río verde en y 5…9 (±9 × −6…4)
  costa    playa; el agua empieza en y ≈ 4, barca al fondo (±7 × −8…3)           bosque  claro entre árboles (radio 5)
  laberinto  cruce de pasillos de 4 m de ancho entre muros (cámara a menos de 1,7 m del centro del pasillo)
  SUELOS['terraza'].pon(radio, centro, 'oro')   transforma el suelo y las columnas de ese lugar
CIELOS  ocaso dia noche tormenta inframundo sangre · mezcla: cielo=('ocaso', 'tormenta', u)

CÁMARA (una por plano, después de colocar a los personajes)
  toma(tipo, M, u, s, lado=1|-1, cerca=1, mira=None, tiembla=0)       M: Figura, Objeto o punto
      'rostro' latigazo a la cara (usa s) · 'empuje' se acerca · 'orbita' gira alrededor · 'contra' desde abajo, poderoso · 'cenital' desde arriba, girando
      'rasante' a ras de suelo · 'seguir' cámara en mano delante de quien anda · 'grua' sube y se aleja (finales) · 'vertigo' el fondo se estira y la cara no
      'hombro' por encima del hombro hacia mira= · 'dos' los dos de perfil, con mira= · 'detalle' primerísimo plano de un objeto o punto · 'general' el lugar entero
  camara((x, y, z), (x, y, z), lente=26, roll=0, tiembla=0) · orbita(centro, grados, radio, alto)      a medida

AMBIENTE  motas('salta'|'helice'|'flota'|'sube'|'cae', punto, s, n, color, amplio) · monedas(punto, s) · lluvia(punto, s) · lumbre(punto, 60) luz de fuego
CURVAS  suave(a, b, x) 0→1 · mez(a, b, k) · v3(p, q, k) · sal(k) frena al final · ent(k) acelera
"""
try: import bpy
except ImportError: from estudio3d import *      # fuera de Blender: montaje, acabado y subtítulos
else: from mundo import *
