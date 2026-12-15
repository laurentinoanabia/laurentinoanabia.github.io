import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode } from "react";

export function Cartao({ titulo, descricao, children }: { titulo?: string; descricao?: string; children: ReactNode }) {
  return (
    <section className="rounded-xl border border-borda bg-cartao p-5 shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
      {titulo && <h2 className="text-[15px] font-semibold">{titulo}</h2>}
      {descricao && <p className="mt-1 text-sm text-suave">{descricao}</p>}
      <div className={titulo || descricao ? "mt-4" : ""}>{children}</div>
    </section>
  );
}

export function Botao({ variante = "primario", className = "", ...p }:
  ButtonHTMLAttributes<HTMLButtonElement> & { variante?: "primario" | "secundario" | "perigo" }) {
  const v = {
    primario: "bg-azul text-white hover:brightness-110 dark:text-[#0f1115]",
    secundario: "border border-borda bg-cartao hover:bg-lateral",
    perigo: "border border-borda bg-cartao text-erro hover:bg-lateral",
  }[variante];
  return <button {...p} className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-4 text-sm font-medium transition disabled:opacity-50 ${v} ${className}`} />;
}

export function Campo({ rotulo, ...p }: InputHTMLAttributes<HTMLInputElement> & { rotulo: string }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-medium">{rotulo}</span>
      <input {...p} className="block min-h-11 w-full rounded-lg border border-borda bg-fundo px-3 text-[15px] outline-none placeholder:text-suave focus:border-azul focus:ring-2 focus:ring-azul/20" />
    </label>
  );
}

export function Aviso({ tipo = "erro", children }: { tipo?: "erro" | "ok" | "info"; children: ReactNode }) {
  const c = { erro: "text-erro", ok: "text-ok", info: "text-suave" }[tipo];
  return <p role={tipo === "erro" ? "alert" : "status"} className={`text-sm ${c}`}>{children}</p>;
}

export function Marca({ pequena = false }: { pequena?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2.5 font-semibold tracking-tight">
      <span className={`grid place-items-center rounded-lg bg-gradient-to-br from-azul to-violeta text-white ${pequena ? "size-7 text-sm" : "size-9"}`}>A</span>
      {!pequena && <span>ANA OS</span>}
    </span>
  );
}
