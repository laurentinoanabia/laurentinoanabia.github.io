import type { ReactNode, SelectHTMLAttributes, TextareaHTMLAttributes } from "react";

const base = "block min-h-11 w-full rounded-lg border border-borda bg-fundo px-3 text-[15px] outline-none focus:border-azul focus:ring-2 focus:ring-azul/20";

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
             ? "border-azul font-medium text-texto" : "border-transparent text-suave hover:text-texto"}`}>{a.nome}</a>
      ))}
    </nav>
  );
}

export function Vazio({ children }: { children: ReactNode }) {
  return <p className="rounded-xl border border-dashed border-borda px-5 py-8 text-center text-sm text-suave">{children}</p>;
}

/** Painel lateral (computador) ou tela cheia (celular) para editar um registro. */
export function Painel({ titulo, aoFechar, children }: { titulo: string; aoFechar: () => void; children: ReactNode }) {
  return (
    <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label={titulo}
         onKeyDown={(e) => { if (e.key === "Escape") aoFechar(); }}>
      <button aria-label="Fechar" className="absolute inset-0 bg-black/30" onClick={aoFechar} />
      <div className="absolute inset-y-0 right-0 flex w-full max-w-lg flex-col border-l border-borda bg-cartao shadow-2xl">
        <div className="flex h-14 shrink-0 items-center justify-between border-b border-borda px-5">
          <h2 className="font-semibold">{titulo}</h2>
          <button onClick={aoFechar} className="min-h-11 rounded-lg px-3 text-sm text-suave hover:bg-lateral">Fechar</button>
        </div>
        <div className="flex-1 overflow-y-auto p-5">{children}</div>
      </div>
    </div>
  );
}
