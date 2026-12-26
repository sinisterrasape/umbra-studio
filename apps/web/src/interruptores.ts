// Los interruptores (casillas) también se arrastran: a la derecha encienden, a la izquierda apagan.
let desde: { x: number; casilla: HTMLInputElement } | null = null;
let ignorar = 0;
addEventListener('pointerdown', (e) => {
  const c = e.target instanceof HTMLInputElement && e.target.type === 'checkbox' && !e.target.disabled ? e.target : null;
  desde = c && { x: e.clientX, casilla: c };
});
addEventListener('pointerup', (e) => {
  const d = desde;
  desde = null;
  if (!d || Math.abs(e.clientX - d.x) < 10) return;
  // El clic que llega tras arrastrar sobra: lo decide la dirección.
  ignorar = e.timeStamp;
  if (d.casilla.checked !== e.clientX > d.x) d.casilla.click();
});
addEventListener('pointercancel', () => { desde = null; });
addEventListener('click', (e) => {
  if (!e.isTrusted || !ignorar || e.timeStamp - ignorar > 80) return;
  ignorar = 0;
  e.preventDefault(); e.stopPropagation();
}, true);
export {};
