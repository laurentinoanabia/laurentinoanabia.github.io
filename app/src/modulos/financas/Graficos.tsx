import { reais } from "../../lib/dinheiro";
import type { GastoCategoria } from "./financas-logica";

/** Gasto por categoria, todas na mesma escala. O traço marca o limite do mês. */
export function BarrasCategoria({ itens }: { itens: GastoCategoria[] }) {
  const max = Math.max(...itens.map((i) => Math.max(i.gasto, i.limite ?? 0)), 0.01);
  return (
    <>
      <ul className="space-y-4">
        {itens.map((i) => {
          const passou = i.limite !== null && i.gasto > i.limite;
          return (
            <li key={i.categoria}>
              <p className="flex justify-between gap-3"><span className="min-w-0 truncate font-medium">{i.categoria}</span><span className="shrink-0 tabular-nums">{reais(i.gasto)}</span></p>
              <div aria-hidden="true" className="relative mt-1.5 h-2.5">
                <div className="h-full rounded-r bg-destaque" style={{ width: `${(i.gasto / max) * 100}%` }} />
                {i.limite !== null && <span className="absolute -inset-y-1 w-1 -translate-x-1/2 border-x border-cartao bg-contorno" style={{ left: `clamp(2px, ${(i.limite / max) * 100}%, calc(100% - 2px))` }} />}
              </div>
              {i.limite !== null && <p className={`mt-1.5 text-sm ${passou ? "font-semibold text-erro" : "text-suave"}`}>
                {passou ? `${reais(i.gasto - i.limite)} acima do limite de ${reais(i.limite)}` : `Restam ${reais(i.limite - i.gasto)} de ${reais(i.limite)}`}</p>}
            </li>
          );
        })}
      </ul>
      {itens.some((i) => i.limite !== null) && <p className="mt-4 text-sm text-suave">A barra é o gasto do mês; o traço é o limite.</p>}
    </>
  );
}

const nomeMes = (m: string) => new Intl.DateTimeFormat("pt-BR", { month: "short", timeZone: "UTC" }).format(new Date(`${m}-15`)).replace(".", "");

/** Entradas e saídas por mês, com o valor escrito em cada barra. */
export function EntradasSaidas({ meses }: { meses: { mes: string; entrou: number; saiu: number }[] }) {
  const max = Math.max(...meses.flatMap((m) => [m.entrou, m.saiu]), 0.01);
  const barra = (rotulo: string, v: number, cor: string) => (
    <div className="flex items-center gap-2 text-sm tabular-nums"><span className="sr-only">{rotulo}: </span>
      <span aria-hidden="true" className={`h-2.5 min-w-px rounded-r ${cor}`} style={{ width: `calc((100% - 6.8rem) * ${v / max})` }} />{reais(v)}</div>
  );
  return (
    <>
      <p aria-hidden="true" className="mb-3 flex gap-5 text-sm text-suave">
        <span className="flex items-center gap-2"><span className="size-2.5 rounded-sm bg-contorno" />Entrou</span>
        <span className="flex items-center gap-2"><span className="size-2.5 rounded-sm bg-destaque" />Saiu</span></p>
      <ul className="space-y-3">
        {meses.map((m, i) => (
          <li key={m.mes} className="grid grid-cols-[3.6rem_minmax(0,1fr)] items-center">
            <span className={`text-sm ${i === meses.length - 1 ? "font-semibold" : "text-suave"}`}>{nomeMes(m.mes)}{(i === 0 || m.mes.endsWith("-01")) && <span className="block text-[13px] font-normal">{m.mes.slice(0, 4)}</span>}</span>
            <div className="space-y-0.5">{barra("Entrou", m.entrou, "bg-contorno")}{barra("Saiu", m.saiu, "bg-destaque")}</div>
          </li>
        ))}
      </ul>
    </>
  );
}
