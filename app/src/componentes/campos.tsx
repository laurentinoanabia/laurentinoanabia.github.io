import type { ReactNode, SelectHTMLAttributes, TextareaHTMLAttributes } from "react";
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
