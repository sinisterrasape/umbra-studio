// Vista previa del editor: deja a mano lo que pinta la capa y avisa cuando las fuentes están listas.
import * as capa from './capa.js';
window.capa = capa;
document.fonts.ready.then(() => parent.postMessage('capa-lista', location.origin));
