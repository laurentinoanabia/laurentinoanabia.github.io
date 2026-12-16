import { hojeISO, somarDias } from "../../lib/datas";
import { proximaData } from "../../lib/recorrencia";
import { ORDEM_PRIORIDADE, type Tarefa } from "../../lib/tipos";

export type Filtro = "abertas" | "hoje" | "semana" | "concluidas" | "todas";
export const FILTROS: { valor: Filtro; nome: string }[] = [
  { valor: "abertas", nome: "Abertas" }, { valor: "hoje", nome: "Hoje" }, { valor: "semana", nome: "7 dias" },
  { valor: "concluidas", nome: "Concluídas" }, { valor: "todas", nome: "Todas" },
];

export const aberta = (t: Tarefa) => t.status !== "concluida" && t.status !== "cancelada";

export function filtrar(ts: Tarefa[], f: Filtro, hoje = hojeISO()): Tarefa[] {
  switch (f) {
    case "abertas": return ts.filter(aberta);
    case "hoje": return ts.filter((t) => aberta(t) && t.due_date !== null && t.due_date <= hoje);
    case "semana": return ts.filter((t) => aberta(t) && t.due_date !== null && t.due_date <= somarDias(hoje, 7));
    case "concluidas": return ts.filter((t) => t.status === "concluida");
    default: return ts;
  }
}

export type Grupo = { nome: string; tarefas: Tarefa[] };

/** Agrupa por prazo e ordena por prioridade dentro do grupo. */
export function agrupar(ts: Tarefa[], hoje = hojeISO()): Grupo[] {
  const ord = (a: Tarefa, b: Tarefa) =>
    (a.due_date ?? "9999").localeCompare(b.due_date ?? "9999") || ORDEM_PRIORIDADE[a.priority] - ORDEM_PRIORIDADE[b.priority]
    || a.created_at.localeCompare(b.created_at);
  const grupos: Grupo[] = [
    { nome: "Atrasadas", tarefas: ts.filter((t) => aberta(t) && t.due_date !== null && t.due_date < hoje) },
    { nome: "Hoje", tarefas: ts.filter((t) => aberta(t) && t.due_date === hoje) },
    { nome: "Próximas", tarefas: ts.filter((t) => aberta(t) && t.due_date !== null && t.due_date > hoje) },
    { nome: "Sem prazo", tarefas: ts.filter((t) => aberta(t) && t.due_date === null) },
    { nome: "Concluídas e canceladas", tarefas: ts.filter((t) => !aberta(t)) },
  ];
  return grupos.map((g) => ({ ...g, tarefas: [...g.tarefas].sort(ord) })).filter((g) => g.tarefas.length);
}

/** Ao concluir uma tarefa que repete, a próxima ocorrência nasce com o prazo seguinte. */
export function proximaOcorrencia(t: Tarefa): Record<string, unknown> | null {
  if (!t.recurrence || !t.due_date) return null;
  const prazo = proximaData(t.due_date, t.recurrence);
  if (!prazo) return null;
  return { title: t.title, description: t.description, priority: t.priority, due_date: prazo, due_time: t.due_time,
           recurrence: t.recurrence, project_id: t.project_id, subject_id: t.subject_id };
}
