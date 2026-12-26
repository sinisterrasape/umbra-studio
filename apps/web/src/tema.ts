// Modo claro u oscuro: el del aparato, salvo que se elija otro en Ajustes. También lo usa la web (apps/nube).
import { useEffect, useState } from 'react';

export type Modo = 'auto' | 'claro' | 'oscuro';
const CLAVE = 'umbra-modo';
const sistema = matchMedia('(prefers-color-scheme: dark)');
const oyentes = new Set<(m: Modo) => void>();
const leer = (): Modo => { try { const m = localStorage.getItem(CLAVE); return m === 'claro' || m === 'oscuro' ? m : 'auto'; } catch { return 'auto'; } };
let modo = leer();

function aplicar() {
  const oscuro = modo === 'oscuro' || (modo === 'auto' && sistema.matches);
  document.documentElement.dataset.tema = oscuro ? 'oscuro' : 'claro';
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', oscuro ? '#000000' : '#f2f2f7');
}
aplicar();
sistema.addEventListener('change', aplicar);

export function useModo(): [Modo, (m: Modo) => void] {
  const [v, setV] = useState(modo);
  useEffect(() => { oyentes.add(setV); return () => { oyentes.delete(setV); }; }, []);
  return [v, (m) => {
    modo = m;
    try { localStorage.setItem(CLAVE, m); } catch { /* sin almacenamiento */ }
    aplicar();
    oyentes.forEach((f) => f(m));
  }];
}
