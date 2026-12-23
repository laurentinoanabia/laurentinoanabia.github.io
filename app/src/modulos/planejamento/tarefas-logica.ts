import { hojeISO, somarDias } from "../../lib/datas";
import { fixarDia, lerRegra, proximaData } from "../../lib/recorrencia";
import { ORDEM_PRIORIDADE, PRIORIDADE, type Prioridade, type Tarefa } from "../../lib/tipos";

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

const porPrazo = (a: Tarefa, b: Tarefa) =>
  (a.due_date ?? "9999").localeCompare(b.due_date ?? "9999") || (a.due_time ?? "99").localeCompare(b.due_time ?? "99")
  || ORDEM_PRIORIDADE[a.priority] - ORDEM_PRIORIDADE[b.priority] || a.created_at.localeCompare(b.created_at);
const porConclusao = (a: Tarefa, b: Tarefa) => (b.completed_at ?? b.updated_at).localeCompare(a.completed_at ?? a.updated_at);

export type Ordem = "prazo" | "prioridade" | "disciplina" | "projeto" | "recentes";
export const ORDENS: { valor: Ordem; nome: string }[] = [
  { valor: "prazo", nome: "Prazo" }, { valor: "prioridade", nome: "Prioridade" },
  { valor: "disciplina", nome: "Disciplina" }, { valor: "projeto", nome: "Projeto" }, { valor: "recentes", nome: "Mais recentes" },
];

/** Agrupa as abertas pela ordem escolhida (`nomes`: id e nome das disciplinas ou dos projetos); as concluídas ficam sempre no fim, da última para a primeira. */
export function agrupar(ts: Tarefa[], hoje = hojeISO(), ordem: Ordem = "prazo", nomes = new Map<string, string>()): Grupo[] {
  const abertas = ts.filter(aberta).sort(porPrazo);
  let grupos: Grupo[];
  if (ordem === "prioridade") {
    grupos = (Object.keys(ORDEM_PRIORIDADE) as Prioridade[]).map((p) => ({ nome: PRIORIDADE[p], tarefas: abertas.filter((t) => t.priority === p) }));
  } else if (ordem === "disciplina" || ordem === "projeto") {
    const sem = ordem === "projeto" ? "Sem projeto" : "Sem disciplina";
    const nome = (t: Tarefa) => nomes.get((ordem === "projeto" ? t.project_id : t.subject_id) ?? "") ?? sem;
    const titulos = [...new Set(abertas.map(nome))].sort((a, b) => Number(a === sem) - Number(b === sem) || a.localeCompare(b, "pt-BR"));
    grupos = titulos.map((n) => ({ nome: n, tarefas: abertas.filter((t) => nome(t) === n) }));
  } else if (ordem === "recentes") {
    grupos = [{ nome: "Mais recentes", tarefas: [...abertas].sort((a, b) => b.created_at.localeCompare(a.created_at)) }];
  } else {
    grupos = [
      { nome: "Atrasadas", tarefas: abertas.filter((t) => t.due_date !== null && t.due_date < hoje) },
      { nome: "Hoje", tarefas: abertas.filter((t) => t.due_date === hoje) },
      { nome: "Próximas", tarefas: abertas.filter((t) => t.due_date !== null && t.due_date > hoje) },
      { nome: "Sem prazo", tarefas: abertas.filter((t) => t.due_date === null) },
    ];
  }
  grupos.push({ nome: "Concluídas e canceladas", tarefas: ts.filter((t) => !aberta(t)).sort(porConclusao) });
  return grupos.filter((g) => g.tarefas.length);
}

/** Ao concluir uma tarefa que repete, a próxima nasce com o prazo seguinte que ainda não passou.
    Não cria nada se a próxima já existe em aberto (concluir, reabrir e concluir de novo não duplica). */
export function proximaOcorrencia(t: Tarefa, todas: Tarefa[] = [], hoje = hojeISO()): Record<string, unknown> | null {
  if (!t.recurrence || !t.due_date) return null;
  const regra = fixarDia(t.due_date, t.recurrence);
  let prazo = proximaData(t.due_date, regra);
  while (prazo && prazo < hoje) prazo = proximaData(prazo, regra);
  if (!prazo) return null;
  const freq = (r: string | null) => { const x = lerRegra(r); return x && `${x.freq}${x.intervalo}${x.dias ?? ""}`; };
  if (todas.some((x) => x.id !== t.id && aberta(x) && x.title === t.title && x.due_date !== null && x.due_date > t.due_date!
    && x.created_at > t.created_at && freq(x.recurrence) === freq(t.recurrence))) return null;
  return { title: t.title, description: t.description, priority: t.priority, due_date: prazo, due_time: t.due_time,
           recurrence: regra, project_id: t.project_id, subject_id: t.subject_id };
}
