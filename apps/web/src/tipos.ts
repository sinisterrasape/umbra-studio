export interface EstiloResumen {
  id: string; nombre: string; descripcion: string; miniatura?: string; errores: string[];
  entrega?: { formatos?: string[] };
  /** "medio" = el estilo recibe una imagen o un clip corto en vez de un vídeo de referencia; "idea" = un tema o un guion escrito (o un link o vídeo) */
  entrada?: 'video' | 'medio' | 'idea';
  /** Grupo de la galería al que pertenece */
  grupo?: string;
  narrador?: boolean;
  /** Cómo entran los personajes de Casting; false = no salen. */
  personajes?: false | 'figura' | 'texto';
  opciones?: CampoOpcion[];
  /** Solo en la web y el celular: parte de imágenes o clips y se empieza en el PC. */
  soloPC?: boolean;
  fases: { id: string; titulo: string; modelo?: string; pausa: boolean }[];
}
export interface Grupo { id: string; nombre: string; descripcion: string; miniatura?: string; /** categoría de la biblioteca (si no, grupo de los originales) */ categoria?: boolean }
export interface CampoOpcion {
  id: string; titulo: string; tipo: 'seleccion' | 'numero' | 'reparto' | 'enlace'; ayuda?: string; por_defecto: string | number;
  valores?: { valor: string; texto: string }[];
  min?: number; max?: number; unidad?: string; sugerencias?: { valor: number; texto: string }[];
  total?: { de: { horizontal?: string; vertical?: string }; nombre: string; al_dia?: number };
  partes?: [string, string]; frases?: { hasta: number; texto: string }[];
}
export type EstadoFase = 'pendiente' | 'en_curso' | 'esperando' | 'hecha' | 'error' | 'limite' | 'sin_sesion' | 'interrumpida';
/** Imagen que el usuario genera fuera (Google Flow…) y sube. «cambiada» = su prompt es otro desde que se subió. */
export interface ImagenPedida {
  id: string; titulo: string; tipo: string; formato: string; uso: string; poses: string[]; prompt: string;
  referencias: { titulo: string; imagen?: string; archivo?: string }[];
  estado: 'falta' | 'lista' | 'cambiada'; original: string | null; archivos: string[]; avisos: string[]; subida: string | null;
}
export interface Fase {
  nombre: string; titulo: string; orden: number; estado: EstadoFase; sesion_id: string | null; mensaje: string | null;
  rondas: number; etapa: string | null; actualizado: string | null; documento: string | null; pausa: boolean; modelo: string | null;
  entregables: { ruta: string; existe: boolean }[];
  imagenes: ImagenPedida[] | null; imagenesEditables: boolean;
  /** Falta si el ordenador lleva una versión anterior de Umbra. */
  fallo?: FalloFase | null;
}
/** Lo que se puede hacer con el error de una fase (servidor: proyectos/soluciones.ts). */
export interface FalloFase {
  clase: string; titulo: string; explica: string; detalle: string; hechos: { que: string; texto: string; veces: number }[];
  soluciones: { que: string; titulo: string; texto: string; gasta?: boolean; hecha: number }[];
  voz: { codigo: string; idioma: string; id: string; nombre: string; doblaje: boolean; otras: Voz[] } | null;
}
export interface Proyecto {
  id: string; titulo: string; estilo: string; origen: string; tipo_origen: string; carpeta: string;
  fase_actual: string | null; estado: string; creado: string;
}
export interface Voz { id: string; nombre: string; acento: string; genero: string }
export interface Idioma { codigo: string; nombre: string; carpeta: string; velocidad: string; voces: Voz[] }
export interface Extra { horizontal: boolean; vertical: boolean; subtitulos: boolean; metadatos: boolean }
/** Un personaje de Casting en un vídeo. */
export interface PersonajeVideo { id: string; nombre: string; papel: 'auto' | 'protagonista' | 'presentador' | 'puntual'; modo: 'adaptar' | 'tal-cual' }
export interface OpcionesEntrega { personajes?: PersonajeVideo[]; idioma: string; voz: string; horizontal: boolean; vertical: boolean; extras: Record<string, Extra>; voces?: Record<string, string>; estilo?: Record<string, string | number>; recomendaciones?: string }
export interface VozCatalogo extends Voz { idiomas: string[]; tono: string; ritmo: string; entonacion: string; rasgos: string[]; hz: number }
export interface Clon { id: string; nombre: string; genero: string; idioma: string; texto: string; duracion: number; usado: number; limpieza: number; avisos: string[] }
export interface RespuestaVoces { voces: VozCatalogo[]; clones: Clon[]; clonacion: { instalada: boolean; comando: string } }
export interface Catalogo { idiomas: Idioma[]; porDefecto: OpcionesEntrega }
export interface Evento { id: number; fase: string | null; tipo: string; datos: Record<string, any>; ts: string }
export interface DetalleProyecto {
  proyecto: Proyecto; motor: { id: string; nombre: string }; estiloNombre: string; fases: Fase[]; trabajando: boolean; eventos: Evento[];
  opciones: OpcionesEntrega; opcionesEditables: boolean; opcionesMotivo: string | null; formatos: string[];
  /** Falta si el ordenador lleva una versión anterior de Umbra. */
  personajes?: false | 'figura' | 'texto';
  narrador: boolean; campos: CampoOpcion[]; entrada: 'video' | 'medio' | 'idea';
  /** Imagen o clip que usa el proyecto (entrada/medio.<ext>), solo con entrada «medio» */
  medio: string | null;
  /** No se pudo leer el vídeo del enlace: se puede subir el archivo o pegar su transcripción. Falta en versiones anteriores de Umbra. */
  puedeSubir?: boolean;
  /** Lo que falta para que Gemini vea ese vídeo por su enlace. */
  faltaGemini?: 'programa' | 'clave' | null;
  /** Gemini vio el vídeo por su enlace: hay escenas descritas (entrada/escenas.md) en vez de fotogramas. O se pegó la transcripción y solo hay texto. */
  sinFotogramas?: boolean;
  /** Gemini vio el vídeo a fondo (entrada/mirada.md). */
  mirada?: boolean;
  /** ¿Se puede editar la prueba? (editor/modelo.ts) */
  editor: 'listo' | 'viejo' | 'sin_prueba' | 'cerrado' | 'no'; editorPorAplicar: boolean;
  trabajos: { id: number; fase: string; nombre: string; recurso: string; estado: string; inicio: string | null; fin: string | null }[];
}

/** Lo que se rellena de un producto digital (Productos). */
export interface Capitulo { id: string; titulo: string; resumen: string }
export interface Indice { titulo: string; subtitulo: string; resultado: string; capitulos: Capitulo[]; otros: string[]; fuentes: { titulo: string; url: string }[]; por: string; aprobado: boolean }
export interface Ficha { titulo: string; idea: string; publico: string; extension: 'corta' | 'media' | 'larga'; canal: { id: string; nombre: string } | null; web: boolean; indice: Indice | null }
export interface Producto extends Ficha { id: string; revision: number; archivado: string | null; creado: string; actualizado: string }
export interface VersionProducto { numero: number; nota: string; creado: string }
export interface MaterialProducto { id: string; tipo: 'documento' | 'nota' | 'imagen' | 'video'; nombre: string; detalle: string; aviso: string | null }
export interface TareaProducto { estado: 'en_curso' | 'lista' | 'error' | 'cancelada'; paso: string | null; avance: number; avisos: string[] }
export interface DetalleProducto { producto: Producto; versiones: VersionProducto[]; material: MaterialProducto[]; tarea: TareaProducto | null; escritura: EscrituraLibro; imagenes: ImagenesLibro; revision: RevisionLibro }
/** Lo que ha encontrado Umbra. «grave»: cierra la descarga. Sin capítulo: es de todo el libro. */
export interface FalloLibro { grave: boolean; capitulo: string; bloque: string; que: string; detalle: string }
/** Lo que propone la IA. «despues» vacío: solo avisa. */
export interface HallazgoLibro { id: string; capitulo: string; bloque: string; tipo: 'errata' | 'repetido' | 'contradiccion' | 'confuso'; antes: string; despues: string; porque: string }
export interface RevisionLibro { hecha: { fallos: FalloLibro[]; paginas: number; alDia: boolean; creado: string } | null; tarea: TareaProducto | null; hallazgos: HallazgoLibro[]; hechos: number; por: string; gasto: EscrituraLibro['gasto'] }
export type AspectoDibujo = 'esquema' | 'plano' | 'mano';
export type TipoImagen = 'dibujo' | 'foto' | 'flow' | 'propia';
/** Una imagen que propone la IA. «puesta»: su bloque, si ya está en el libro, con la imagen «material». */
export interface ImagenPropuesta { id: string; capitulo: string; tras: string; tipo: TipoImagen; que: string; pie: string; busca: string; prompt: string; puesta: string; material: string }
/** «v» va en la dirección de las imágenes: cambia con el color y el aspecto de los dibujos. */
export interface ImagenesLibro { v: string; aspecto: AspectoDibujo; hayPexels: boolean; tarea: TareaProducto | null; gasto: EscrituraLibro['gasto']; lista: ImagenPropuesta[]; boceto: (TareaProducto & { que: string; hay: boolean; vez: number }) | null; imagenes: { id: string; nombre: string; origen: 'dibujo' | 'foto' | 'flow' | null; dibujo: boolean; usada: boolean }[] }
export interface FotoLibre { id: string; servicio: 'openverse' | 'pexels'; mini: string; ancho: number; alto: number; libre: boolean; credito: { titulo: string; autor: string; pagina: string; licencia: string } }
export interface BusquedaFotos { fotos: FotoLibre[]; pagina: number; hayMas: boolean; quedan: number | null }
export type Tono = 'cercano' | 'profesional' | 'directo';
/** Lo que ha escrito la IA. «huecos»: datos que ha dejado para la persona, como [FALTA: …]. */
export interface EscrituraLibro { tono: Tono; nota: string; muestra: string; aprobada: boolean; terminado: boolean; capitulos: { id: string; escrito: boolean; palabras: number; huecos: number }[]; tarea: (TareaProducto & { capitulo: string }) | null; gasto: { respuestas: number; segundos: number; usd: number; ias: string[] } | null }
export type Bloque = { id: string } & (
  | { tipo: 'apartado'; texto: string }
  | { tipo: 'texto'; texto: string }
  | { tipo: 'lista'; numerada: boolean; items: string[] }
  | { tipo: 'aviso'; titulo: string; texto: string }
  | { tipo: 'tabla'; filas: string[][]; pie: string }
  | { tipo: 'imagen'; material: string; pie: string });
export interface CapituloLibro extends Capitulo { bloques: Bloque[] }
export interface PropuestaBloque extends TareaProducto { capitulo: string; pide: string; antes: Bloque; despues: Bloque | null; por: string }
export interface EstadoTypst { instalado: boolean; instalando: string | null; error: string }
/** «color» vacío: el de la plantilla. */
export interface DisenoLibro { plantilla: string; portada: string; color: string; imagen: string | null; tamano: 'a5' | '15x23' | 'a4'; autor: string }
/** «de»: solo las que ha añadido la persona. «vez» cambia cada vez que cambia la plantilla. */
export interface PlantillaLibro { id: string; nombre: string; texto: string; grupo: string; color: string; de?: { paquete: string; autores: string; licencia: string }; por?: string; antes?: boolean; deshecho?: boolean; vez?: number }
export interface PlantillaLibre { paquete: string; nombre: string; texto: string; autores: string; licencia: string; tipo: 'libro' | 'guia'; mini: string; puesta: boolean }
export interface CatalogoLibro { plantillas: PlantillaLibro[]; portadas: { id: string; nombre: string; foto?: boolean }[]; tarea: (TareaProducto & { plantilla: string; nombre: string; pide: string }) | null }
export interface Libro { id: string; v: string; nombre: string; titulo: string; subtitulo: string; revision: number; aprobado: boolean; diseno: DisenoLibro; capitulos: CapituloLibro[]; imagenes: { id: string; nombre: string; dibujo: boolean }[]; versiones: VersionProducto[]; propuesta: PropuestaBloque | null; escribiendo: boolean; typst: EstadoTypst }
export interface IdeasProducto extends TareaProducto { ideas: { titulo: string; idea: string; publico: string; porque: string }[]; tema: string; canal: string; por: string }

export const ICONO: Record<EstadoFase, string> = {
  pendiente: '□', en_curso: '●', esperando: '‖', hecha: '✔', error: '✖', limite: '!', sin_sesion: '?', interrumpida: '!',
};
export const TEXTO_ESTADO: Record<string, string> = {
  pendiente: 'pendiente', en_curso: 'trabajando', esperando: 'espera tu aprobación', hecha: 'hecha', error: 'error',
  limite: 'límite de uso', sin_sesion: 'IA sin conectar', interrumpida: 'interrumpida', terminado: 'terminado', nuevo: 'nuevo',
};
