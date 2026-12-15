import { useEffect, useState } from "react";

// Rotas por hash (#/configuracoes): funcionam no GitHub Pages sem configuração de servidor.
export function rotaAtual(): string {
  const h = window.location.hash.replace(/^#/, "");
  return h.startsWith("/") ? h : "/";
}

export function useRota(): string {
  const [r, setR] = useState(rotaAtual);
  useEffect(() => {
    const f = () => setR(rotaAtual());
    window.addEventListener("hashchange", f);
    return () => window.removeEventListener("hashchange", f);
  }, []);
  return r;
}

export const href = (rota: string) => "#" + rota;
