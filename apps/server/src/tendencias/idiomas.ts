/** Idiomas del buscador. «palabras»: las más corrientes, para reconocer en qué lengua está escrito un título. */
export const IDIOMAS_YT: { codigo: string; nombre: string; ingles: string; palabras?: string; letras?: RegExp }[] = [
  { codigo: 'es', nombre: 'Español', ingles: 'Spanish', palabras: 'el la los las del que por una con para más cómo qué se su esto y en un lo al es' },
  { codigo: 'en', nombre: 'Inglés', ingles: 'English', palabras: 'the of and to in is that you what why how was with for this from are who when your it' },
  { codigo: 'pt', nombre: 'Portugués', ingles: 'Portuguese', palabras: 'o os do da dos das que não uma com para mais como você e em um no na é foi por seu' },
  { codigo: 'fr', nombre: 'Francés', ingles: 'French', palabras: 'le les des du une est pour qui dans avec sur pas ce cette et pourquoi comment plus au la un' },
  { codigo: 'de', nombre: 'Alemán', ingles: 'German', palabras: 'der die das und ist ein eine nicht mit wie warum was von zu den dem auf für im wenn' },
  { codigo: 'it', nombre: 'Italiano', ingles: 'Italian', palabras: 'il lo gli della di che non una con per più come perché e è nel del sono le la un' },
  { codigo: 'ru', nombre: 'Ruso', ingles: 'Russian', letras: /[а-яё]/i },
  { codigo: 'tr', nombre: 'Turco', ingles: 'Turkish', palabras: 've bir bu ne için neden nasıl ile en çok daha olan mi mı da de' },
  { codigo: 'ja', nombre: 'Japonés', ingles: 'Japanese', letras: /[\u3040-\u30ff]/ },
  { codigo: 'ko', nombre: 'Coreano', ingles: 'Korean', letras: /[\uac00-\ud7af]/ },
  { codigo: 'hi', nombre: 'Hindi', ingles: 'Hindi', letras: /[\u0900-\u097f]/ },
  { codigo: 'ar', nombre: 'Árabe', ingles: 'Arabic', letras: /[\u0600-\u06ff]/ },
  { codigo: 'id', nombre: 'Indonesio', ingles: 'Indonesian', palabras: 'yang dan di ini itu dari untuk dengan apa kenapa bagaimana adalah tidak pada jika' },
  { codigo: 'pl', nombre: 'Polaco', ingles: 'Polish', palabras: 'i w na nie to jest się z do dlaczego jak co czy od po który' },
];

/** ¿Están estos títulos en ese idioma? Ante la duda (títulos muy cortos, nombres propios) dice que sí. */
export function pareceIdioma(titulos: string[], codigo: string): boolean {
  const texto = titulos.join(' ').toLowerCase();
  const suyo = IDIOMAS_YT.find((i) => i.codigo === codigo)!;
  if (suyo.letras) return suyo.letras.test(texto);
  if (IDIOMAS_YT.some((i) => i.letras && (texto.match(new RegExp(i.letras.source, 'gi'))?.length ?? 0) > texto.length / 4)) return false;
  const voces = texto.match(/[\p{L}]+/gu) ?? [];
  const puntos = (p: string) => { const s = new Set(p.split(' ')); return voces.filter((v) => s.has(v)).length; };
  const propios = puntos(suyo.palabras!);
  return IDIOMAS_YT.every((i) => i.codigo === codigo || !i.palabras || puntos(i.palabras) <= propios + 2);
}
