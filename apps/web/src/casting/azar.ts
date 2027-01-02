// Personajes al azar, con partes que combinan, y las propuestas de color de Casting. No gasta IA.
import { alDia, COMPLEMENTOS, PARTES, tono, type Ficha, type Parte } from '../../../server/src/casting/rasgos';

const uno = <T,>(xs: readonly T[]) => xs[Math.floor(Math.random() * xs.length)];
/** Nombres que valen para cualquiera y oficios que no dicen si es hombre o mujer. */
const NOMBRES = ['Luma', 'Nilo', 'Ariel', 'Noa', 'Brisa', 'Cometa', 'Tango', 'Kai', 'Duna', 'Rumbo', 'Menta', 'Zafi'];
const OFICIOS = ['Vigía del faro', 'Detective de cosas perdidas', 'Astronauta de barrio', 'Periodista sin suerte', 'Piloto de globos', 'Guía de montaña', 'Artista de circo', 'Cazatormentas'];
const PIELES = ['#f6d3b3', '#e8b48a', '#c98a5e', '#8d5a3a', '#5f3b28'], PELAJES = ['#ee8136', '#a9aeb8', '#d9b48a', '#6b4a3a', '#f0e6d6'], PELOS = ['#2b2230', '#5a3524', '#b5532a', '#e6c25a', '#2f6f8f', '#d8d4cf'];
const OJOS = ['#4a3428', '#2b2230', '#3f6f9f', '#4f7f4a', '#7a5aa0'];
const TRAJES: [string, string, string][] = [['#e9a23b', '#33507e', '#d8342f'], ['#2f7d6b', '#4b3a33', '#f0c419'], ['#3566b8', '#2b2f45', '#ff8a3d'], ['#8a4fc0', '#3a2f55', '#ffd23e'], ['#d95f6a', '#3c4a5a', '#2a9d8f'], ['#f2f0ea', '#5a6b4a', '#2a7fd0']];
export function alAzar(): Ficha {
  const [ropa, pantalon, acento] = uno(TRAJES), animal = Math.random() < 0.25, parte = <K extends Parte>(k: K, ...raras: string[]) => uno(PARTES[k].filter(([x]) => !raras.includes(x)))[0] as Ficha[K];
  const orejas = animal ? parte('orejas', 'persona') : 'persona', pecho = animal ? 'liso' : parte('pecho'), proporcion = animal ? uno(['dibujos', 'cabezon'] as const) : parte('proporcion'), silueta = pecho === 'busto' ? parte('silueta', 'hombros') : parte('silueta');
  const lleva = [...COMPLEMENTOS].filter(([x]) => !['cicatriz', 'parche', 'pendientes'].includes(x) && !(animal && ['gafas', 'sombrero', 'gorra', 'cinta'].includes(x))).sort(() => Math.random() - 0.5).slice(0, uno([0, 1, 1, 2]));
  const complementos = Object.fromEntries(lleva.filter(([x], i) => !(x === 'gorra' && lleva.slice(0, i).some(([y]) => y === 'sombrero')) && !(x === 'sombrero' && lleva.slice(0, i).some(([y]) => y === 'gorra'))).map(([x]) => [x, x === 'gafas' ? '#2a2433' : x === 'pecas' ? '#a5603c' : acento]));
  return {
    nombre: uno(NOMBRES), oficio: uno(OFICIOS), caracter: parte('caracter'), complexion: parte('complexion'), silueta, pecho, facciones: pecho === 'liso' ? parte('facciones') : 'suaves', proporcion, estatura: parte('estatura'), peinado: animal ? 'calvo' : parte('peinado', 'calvo'), barba: !animal && pecho === 'liso' ? parte('barba') : 'nada', orejas,
    arriba: parte('arriba', 'nada', 'top'), abajo: parte('abajo'), calzado: parte('calzado', 'descalzo'), manos: parte('manos', 'vendas', 'guantes'), complementos,
    colores: { piel: uno(animal ? PELAJES : PIELES), pelo: uno(PELOS), ojos: uno(OJOS), ropa, pantalon, zapatos: tono(pantalon, -0.45), manos: '#efe9dc', acento }, rasgos: '', siempre: '',
  };
}
export const PROPUESTAS = { piel: [...PIELES, ...PELAJES.slice(0, 2)], pelo: PELOS, ojos: OJOS, ropa: TRAJES.map((t) => t[0]), pantalon: TRAJES.map((t) => t[1]), zapatos: ['#2b2230', '#5a3524', '#f2f0ea', '#d8342f', '#33507e'], manos: ['#efe9dc', '#2b2230', '#d8342f', '#3566b8'], acento: TRAJES.map((t) => t[2]) };
export const FICHA_NUEVA = alDia({ nombre: '', oficio: '', colores: { piel: PIELES[1], pelo: PELOS[1], ropa: TRAJES[0][0], pantalon: TRAJES[0][1], acento: TRAJES[0][2] }, rasgos: '', siempre: '' }) as unknown as Ficha;
