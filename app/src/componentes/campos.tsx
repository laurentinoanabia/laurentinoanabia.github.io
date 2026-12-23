import type { ReactNode, SelectHTMLAttributes, TextareaHTMLAttributes } from "react";
import { DIAS, diaDaSemana, escreverRegra, lerRegra, OPCOES_RECORRENCIA } from "../lib/recorrencia";
import { useCamada } from "../lib/foco";

const base = "block min-h-11 w-full rounded-lg border border-borda bg-fundo px-3 text-[15px] outline-none focus:border-destaque focus:ring-2 focus:ring-destaque/20";

export function Selecao({ rotulo, children, ...p }: SelectHTMLAttributes<HTMLSelectElement> & { rotulo: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-medium">{rotulo}</span>
      <select {...p} className={base}>{children}</select>
    </label>
  );
}

export function Texto({ rotulo, ...p }: TextareaHTMLAttributes<HTMLTextAreaElement> & { rotulo: string }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-medium">{rotulo}</span>
      <textarea {...p} className={`${base} min-h-24 py-2.5`} />
    </label>
  );
}

export function Abas({ abas, atual }: { abas: { rota: string; nome: string }[]; atual: string }) {
  return (
    <nav aria-label="Seções" className="flex gap-1 overflow-x-auto border-b border-borda">
      {abas.map((a) => (
        <a key={a.rota} href={"#" + a.rota} aria-current={a.rota === atual ? "page" : undefined}
           className={`-mb-px min-h-11 shrink-0 border-b-2 px-3 pt-3 text-[15px] ${a.rota === atual
             ? "border-destaque font-medium text-texto" : "border-transparent text-suave hover:text-texto"}`}>{a.nome}</a>
      ))}
    </nav>
  );
}

export function Vazio({ children }: { children: ReactNode }) {
  return <p className="rounded-xl border border-dashed border-borda px-5 py-8 text-center text-sm text-suave">{children}</p>;
}

/** Painel lateral (computador) ou tela cheia (celular) para editar um registro. */
export function Painel({ titulo, aoFechar, children }: { titulo: string; aoFechar: () => void; children: ReactNode }) {
  const ref = useCamada<HTMLDivElement>(aoFechar);
  return (
    <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label={titulo}>
      <button aria-label="Fechar" tabIndex={-1} className="absolute inset-0 bg-[rgb(40_20_30/0.45)]" onClick={aoFechar} />
      <div ref={ref} className="surgir absolute inset-y-0 right-0 flex w-full max-w-lg flex-col border-l border-borda bg-cartao pb-[env(safe-area-inset-bottom)] pt-[env(safe-area-inset-top)]">
        <div className="flex h-16 shrink-0 items-center justify-between border-b border-borda px-5">
          <h2 className="secao min-w-0 truncate">{titulo}</h2>
          <button onClick={aoFechar} className="min-h-11 rounded-lg px-3 text-sm text-suave hover:bg-lateral">Fechar</button>
        </div>
        <div className="flex-1 overflow-y-auto p-5">{children}</div>
      </div>
    </div>
  );
}

/** Seletor compacto de filtro ou ordem, com o rótulo dentro ("Organizar por  Prazo"). */
export function Escolha({ rotulo, valor, aoMudar, children }: { rotulo: string; valor: string; aoMudar: (v: string) => void; children: ReactNode }) {
  return (
    <label className="flex min-h-11 max-w-full shrink-0 items-center rounded-lg border border-borda bg-cartao pl-3 text-sm focus-within:border-destaque">
      <span className="shrink-0 text-suave">{rotulo}</span>
      <select value={valor} onChange={(e) => aoMudar(e.target.value)} className="min-h-11 min-w-0 max-w-44 bg-transparent px-2 font-semibold outline-none">{children}</select>
    </label>
  );
}

const LETRAS = ["S", "T", "Q", "Q", "S", "S", "D"], NOMES = ["segunda", "terça", "quarta", "quinta", "sexta", "sábado", "domingo"];

/** Repetição de tarefa ou evento. `data` é o dia de início; `comFim` mostra até quando repete. */
export function CampoRepeticao({ regra, data, aoMudar, comFim = false }: { regra: string | null; data: string | null; aoMudar: (r: string | null) => void; comFim?: boolean }) {
  const r = lerRegra(regra);
  // O que o seletor mostra é a regra sem os detalhes (dia do mês e fim), que têm campo próprio.
  const base = r ? escreverRegra({ ...r, diaDoMes: undefined, ate: undefined }) : "";
  const conhecida = OPCOES_RECORRENCIA.some((o) => o.valor === base);
  const escolher = (v: string) => {
    if (v === "dias") aoMudar(escreverRegra({ freq: "WEEKLY", intervalo: 1, dias: [DIAS[data ? diaDaSemana(data) : 0]], ate: r?.ate }));
    else { const n = lerRegra(v); aoMudar(n ? escreverRegra({ ...n, ate: r?.ate }) : null); }
  };
  return (
    <div className="space-y-3">
      <Selecao rotulo="Repetição" value={conhecida ? base : r?.dias ? "dias" : "outra"} onChange={(e) => escolher(e.target.value)}>
        {OPCOES_RECORRENCIA.map((o) => <option key={o.valor} value={o.valor}>{o.nome}</option>)}
        <option value="dias">Em dias da semana escolhidos</option>
        {!conhecida && !r?.dias && <option value="outra">Personalizada</option>}
      </Selecao>
      {r?.dias && (
        <div role="group" aria-label="Dias da semana" className="flex justify-between gap-1">
          {DIAS.map((d, i) => {
            const on = r.dias!.includes(d);
            return (
              <button type="button" key={d} aria-pressed={on} aria-label={NOMES[i]} disabled={on && r.dias!.length === 1}
                      onClick={() => aoMudar(escreverRegra({ ...r, dias: on ? r.dias!.filter((x) => x !== d) : [...r.dias!, d] }))}
                      className={`grid size-11 place-items-center rounded-full border text-sm font-semibold ${on ? "border-destaque bg-destaque text-sobre" : "border-borda text-suave hover:border-contorno"}`}>{LETRAS[i]}</button>
            );
          })}
        </div>
      )}
      {comFim && r && (
        <label className="block">
          <span className="mb-1.5 block text-sm font-medium">Repete até (vazio: sem fim)</span>
          <input type="date" min={data ?? undefined} value={r.ate ?? ""} onChange={(e) => aoMudar(escreverRegra({ ...r, ate: e.target.value || undefined }))}
                 className="min-h-11 w-full rounded-lg border border-borda bg-fundo px-3 text-[15px] outline-none focus:border-destaque" />
        </label>
      )}
    </div>
  );
}
