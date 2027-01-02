// Lo que comparten el panel del dueño en el PC y en el celular: cuántos vídeos hace cada persona. Solo números, nunca cuáles.
export interface Cuentas { marcha: number; mes: number; total: number }
interface Alguien { estado: string; terminados: number; cuentas?: Cuentas | null }

export function CifrasGente({ gente }: { gente: Alguien[] }) {
  const suma = (k: keyof Cuentas) => gente.reduce((n, p) => n + (p.cuentas?.[k] ?? 0), 0), marcha = suma('marcha');
  return <div className="cifras">
    <div><b>{gente.filter((p) => p.estado === 'activo').length}</b>con acceso</div>
    <div><b>{marcha}</b>{marcha === 1 ? 'vídeo en marcha' : 'vídeos en marcha'}</div>
    <div><b>{suma('mes')}</b>este mes</div>
    <div><b>{suma('total')}</b>en total</div>
  </div>;
}
/** Una Umbra anterior a la 1.14 todavía no cuenta: se dice lo que sabe la web. */
export function VideosDe({ de: p }: { de: Alguien }) {
  const c = p.cuentas;
  if (!c) return <span className="suave">{p.terminados} {p.terminados === 1 ? 'vídeo terminado' : 'vídeos terminados'} desde la web</span>;
  return <>
    {p.estado === 'activo' && <span>{c.marcha ? `${c.marcha} ${c.marcha === 1 ? 'vídeo' : 'vídeos'} en marcha` : 'Ningún vídeo en marcha'}</span>}
    <span className="suave">{p.estado === 'activo' ? `${c.mes} este mes, ${c.total} en total` : `${c.total} ${c.total === 1 ? 'vídeo' : 'vídeos'} en total`}</span>
  </>;
}
