import { Star } from "lucide-react";

/** Barra de progresso com o número escrito ao lado (`unidade` no singular). */
export function Progresso({ feitas, total, pct, unidade }: { feitas: number; total: number; pct: number | null; unidade: string }) {
  if (pct === null) return <p className="text-sm text-suave">Sem {unidade}s</p>;
  return (
    <div>
      <p className="flex justify-between gap-3 text-sm tabular-nums text-suave"><span>{feitas} de {total} {total === 1 ? unidade : `${unidade}s`}</span><span>{pct}%</span></p>
      <div className="mt-1.5 h-1.5 rounded-full bg-trilho"><div className="h-full rounded-full bg-destaque" style={{ width: `${pct}%` }} /></div>
    </div>
  );
}

export function Favorito({ ligado, nome, aoMudar }: { ligado: boolean; nome: string; aoMudar: () => void }) {
  return (
    <button type="button" aria-pressed={ligado} aria-label={ligado ? `Tirar ${nome} dos favoritos` : `Marcar ${nome} como favorito`} title="Favorito" onClick={aoMudar}
            className="grid size-11 shrink-0 place-items-center rounded-lg text-destaque hover:bg-lateral">
      <Star size={19} strokeWidth={1.7} fill={ligado ? "currentColor" : "none"} className={ligado ? "" : "text-contorno"} />
    </button>
  );
}
