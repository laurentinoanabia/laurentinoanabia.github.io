import { useEffect, useRef } from "react";

/** Prende o Tab dentro de uma camada (diálogo, painel), fecha com Esc e devolve o foco a quem a abriu. */
export function useCamada<T extends HTMLElement>(aoFechar: () => void) {
  const ref = useRef<T>(null);
  const fechar = useRef(aoFechar);
  fechar.current = aoFechar;
  useEffect(() => {
    const antes = document.activeElement as HTMLElement | null;
    const focaveis = () => [...(ref.current?.querySelectorAll<HTMLElement>(
      "a[href], button:not([disabled]):not([tabindex='-1']), input:not([disabled]), select, textarea") ?? [])];
    if (!ref.current?.contains(document.activeElement)) focaveis()[0]?.focus();
    const f = (e: KeyboardEvent) => {
      if (e.key === "Escape") { e.preventDefault(); fechar.current(); return; }
      if (e.key !== "Tab") return;
      const l = focaveis();
      if (!l.length) return;
      const a = document.activeElement;
      if (!ref.current?.contains(a) || (e.shiftKey && a === l[0])) { e.preventDefault(); l[e.shiftKey ? l.length - 1 : 0].focus(); }
      else if (!e.shiftKey && a === l[l.length - 1]) { e.preventDefault(); l[0].focus(); }
    };
    document.addEventListener("keydown", f);
    return () => { document.removeEventListener("keydown", f); antes?.focus?.(); };
  }, []);
  return ref;
}
