export type Tema = "claro" | "escuro" | "sistema";
const CHAVE = "anaos.tema";

export function temaSalvo(): Tema {
  const t = localStorage.getItem(CHAVE);
  return t === "claro" || t === "escuro" ? t : "sistema";
}

export function escuroAtivo(t: Tema): boolean {
  return t === "escuro" || (t === "sistema" && matchMedia("(prefers-color-scheme: dark)").matches);
}

export function aplicarTema(t: Tema): void {
  localStorage.setItem(CHAVE, t);
  document.documentElement.classList.toggle("dark", escuroAtivo(t));
}

/** Acompanha a mudança do sistema quando o tema é "sistema". Devolve a função que para de acompanhar. */
export function seguirSistema(t: () => Tema): () => void {
  const mq = matchMedia("(prefers-color-scheme: dark)");
  const f = () => { if (t() === "sistema") aplicarTema("sistema"); };
  mq.addEventListener("change", f);
  return () => mq.removeEventListener("change", f);
}
