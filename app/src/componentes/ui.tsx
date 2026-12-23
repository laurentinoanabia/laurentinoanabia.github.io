import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode } from "react";

export function Cartao({ titulo, descricao, children }: { titulo?: string; descricao?: string; children: ReactNode }) {
  return (
    <section className="rounded-xl border border-borda bg-cartao p-5 sm:p-6">
      {titulo && <h2 className="secao">{titulo}</h2>}
      {descricao && <p className="mt-1 text-sm text-suave">{descricao}</p>}
      <div className={titulo || descricao ? "mt-4" : ""}>{children}</div>
    </section>
  );
}

export function Botao({ variante = "primario", className = "", ...p }:
  ButtonHTMLAttributes<HTMLButtonElement> & { variante?: "primario" | "secundario" | "perigo" }) {
  const v = {
    primario: "bg-destaque text-sobre hover:opacity-90",
    secundario: "border border-borda bg-cartao hover:bg-lateral",
    perigo: "border border-borda bg-cartao text-erro hover:bg-lateral",
  }[variante];
  return <button {...p} className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-4 text-[15px] font-semibold transition disabled:opacity-50 ${v} ${className}`} />;
}

export function Campo({ rotulo, ...p }: InputHTMLAttributes<HTMLInputElement> & { rotulo: string }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-medium">{rotulo}</span>
      <input {...p} className="block min-h-11 w-full rounded-lg border border-borda bg-fundo px-3 text-[15px] outline-none placeholder:text-suave focus:border-destaque focus:ring-2 focus:ring-destaque/20" />
    </label>
  );
}

export function Aviso({ tipo = "erro", children }: { tipo?: "erro" | "ok" | "info"; children: ReactNode }) {
  const c = { erro: "text-erro", ok: "text-ok", info: "text-suave" }[tipo];
  return <p role={tipo === "erro" ? "alert" : "status"} className={`text-sm ${c}`}>{children}</p>;
}

/** Nome do app. Na capa (barra lateral) é claro; nas páginas soltas usa o bordô. */
export function Marca({ pequena = false, naCapa = false }: { pequena?: boolean; naCapa?: boolean }) {
  return <span className={`font-serif text-[1.75rem] leading-none ${naCapa ? "text-white" : "text-destaque"}`}>{pequena ? "A" : "Ana OS"}</span>;
}
