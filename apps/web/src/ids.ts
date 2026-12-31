// Los identificadores que llegan en la dirección se comprueban antes de usarlos: con «..\» llevarían a otra parte de Umbra.
export const esCanal = (x?: string): x is string => /^UC[\w-]{22}$/.test(x ?? '');
export const esVideo = (x?: string): x is string => /^[\w-]{11}$/.test(x ?? '');
