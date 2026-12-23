import { combina } from "../../lib/busca";
import type { Etiqueta, Nota, NotaEtiqueta } from "../../lib/tipos";

export type FiltroNotas = { ver: "todas" | "entrada" | "favoritas"; texto: string; etiqueta: string; projeto: string; disciplina: string };
export const SEM_FILTRO: FiltroNotas = { ver: "todas", texto: "", etiqueta: "", projeto: "", disciplina: "" };

/** Caixa de entrada: o que ainda não foi organizado, isto é, sem disciplina, sem projeto e sem etiqueta. */
export function caixaDeEntrada(ns: Nota[], ligacoes: NotaEtiqueta[] = []): Nota[] {
  const com = new Set(ligacoes.map((l) => l.note_id));
  return ns.filter((n) => !n.subject_id && !n.project_id && !com.has(n.id)).sort((a, b) => b.created_at.localeCompare(a.created_at));
}

export function filtrarNotas(ns: Nota[], f: FiltroNotas, ligacoes: NotaEtiqueta[]): Nota[] {
  const entrada = f.ver === "entrada" ? new Set(caixaDeEntrada(ns, ligacoes).map((n) => n.id)) : null;
  return ns.filter((n) => (!entrada || entrada.has(n.id)) && (f.ver !== "favoritas" || n.favorite)
    && (!f.projeto || n.project_id === f.projeto) && (!f.disciplina || n.subject_id === f.disciplina)
    && (!f.etiqueta || ligacoes.some((l) => l.note_id === n.id && l.tag_id === f.etiqueta))
    && (!f.texto.trim() || combina(f.texto, n.title, n.body, n.url))).sort((a, b) => b.created_at.localeCompare(a.created_at));
}

/** "Macro, prova ,macro" vira ["macro", "prova"]. */
export const lerEtiquetas = (s: string) => [...new Set(s.split(",").map((x) => x.trim().replace(/\s+/g, " ").toLocaleLowerCase("pt-BR")).filter(Boolean))];

/** O que precisa mudar para a nota ficar com exatamente `nomes`. */
export function diferencaEtiquetas(nomes: string[], nota: string, etiquetas: Etiqueta[], ligacoes: NotaEtiqueta[]) {
  const atuais = ligacoes.filter((l) => l.note_id === nota).map((l) => l.tag_id);
  const id = (nome: string) => etiquetas.find((e) => e.name === nome)?.id;
  return {
    criar: nomes.filter((n) => !id(n)),
    ligar: nomes.map(id).filter((x): x is string => !!x && !atuais.includes(x)),
    desligar: atuais.filter((t) => !nomes.some((n) => id(n) === t)),
  };
}
