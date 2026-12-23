import type { Projeto, StatusProjeto, Tarefa } from "../../lib/tipos";
import { STATUS_PROJETO } from "../../lib/tipos";

/** Projeto que ainda recebe tarefas e notas novas. */
export const projetoAberto = (p: Projeto) => p.status !== "concluido" && p.status !== "cancelado";

/** Progresso pelas tarefas ligadas ao projeto. Canceladas não contam; sem tarefas, não há percentual (null). */
export function progresso(ts: Tarefa[], projeto: string): { feitas: number; total: number; pct: number | null } {
  const l = ts.filter((t) => t.project_id === projeto && t.status !== "cancelada");
  const feitas = l.filter((t) => t.status === "concluida").length;
  return { feitas, total: l.length, pct: l.length ? Math.round((feitas / l.length) * 100) : null };
}

/** Favoritos primeiro, depois o prazo mais próximo, depois o nome. */
export const ORDENAR_PROJETOS = (a: Projeto, b: Projeto) =>
  Number(b.favorite) - Number(a.favorite) || (a.ended_on ?? "9999").localeCompare(b.ended_on ?? "9999") || a.title.localeCompare(b.title, "pt-BR");

export function porStatus(ps: Projeto[]): { status: StatusProjeto; projetos: Projeto[] }[] {
  return (Object.keys(STATUS_PROJETO) as StatusProjeto[])
    .map((status) => ({ status, projetos: ps.filter((p) => p.status === status).sort(ORDENAR_PROJETOS) })).filter((g) => g.projetos.length);
}
