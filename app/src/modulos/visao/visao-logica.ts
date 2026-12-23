import { hojeISO, somarDias } from "../../lib/datas";
import { ORDEM_PRIORIDADE, type Avaliacao, type Evento, type Habito, type Nota, type RegistroHabito, type SessaoEstudo, type Tarefa } from "../../lib/tipos";
import { diaLocal, eventosDoDia, horaLocal, segundaDaSemana } from "../planejamento/calendario-logica";
import { aberta } from "../planejamento/tarefas-logica";

/* Números da Visão geral. Tudo é calculado do que está no banco; nada é estimado. */

/** Tarefas abertas com prazo até hoje: atrasadas primeiro, depois por prioridade. */
export function tarefasDeHoje(ts: Tarefa[], hoje: string) {
  const lista = ts.filter((t) => aberta(t) && t.due_date !== null && t.due_date <= hoje)
    .sort((a, b) => a.due_date!.localeCompare(b.due_date!) || ORDEM_PRIORIDADE[a.priority] - ORDEM_PRIORIDADE[b.priority]);
  return { lista, atrasadas: lista.filter((t) => t.due_date! < hoje).length };
}

/** Eventos de hoje até `dias` à frente, cada um uma vez só (no primeiro dia em que aparece). */
export function agenda(evs: Evento[], hoje: string, dias = 7): { dia: string; evento: Evento }[] {
  const vistos = new Set<string>();
  const out: { dia: string; evento: Evento }[] = [];
  for (let i = 0; i < dias; i++) {
    const dia = somarDias(hoje, i);
    for (const e of eventosDoDia(evs, dia)) if (!vistos.has(e.id)) { vistos.add(e.id); out.push({ dia, evento: e }); }
  }
  return out;
}

/** Avaliações com data nos próximos `dias` dias e ainda sem nota. */
export function proximasAvaliacoes(avs: Avaliacao[], hoje: string, dias = 21): Avaliacao[] {
  const fim = somarDias(hoje, dias);
  return avs.filter((a) => a.date !== null && a.date >= hoje && a.date <= fim && a.grade === null)
    .sort((a, b) => a.date!.localeCompare(b.date!));
}

/** Hábitos diários ativos e se já foram marcados hoje. */
export function habitosDeHoje(hs: Habito[], regs: RegistroHabito[], hoje: string) {
  return hs.filter((h) => h.active && h.frequency === "diaria")
    .map((h) => ({ habito: h, registro: regs.find((r) => r.habit_id === h.id && r.date === hoje) ?? null }));
}

/** Minutos estudados de segunda-feira até hoje (pela data local da sessão). */
export function minutosDaSemana(ss: SessaoEstudo[], hoje: string): number {
  const ini = segundaDaSemana(hoje);
  return ss.filter((s) => { const d = diaLocal(s.started_at); return d >= ini && d <= hoje; }).reduce((t, s) => t + s.minutes, 0);
}

/* ---------- Página Hoje ---------- */

export const PRIORIZAR = (a: Tarefa, b: Tarefa) =>
  ORDEM_PRIORIDADE[a.priority] - ORDEM_PRIORIDADE[b.priority] || (a.due_date ?? "9999").localeCompare(b.due_date ?? "9999");

const n = (x: number, um: string, varios: string) => `${x} ${x === 1 ? um : varios}`;

/** Próximo evento com hora que ainda não começou hoje. */
export function proximoCompromisso(evs: Evento[], agora: Date): Evento | null {
  const hoje = hojeISO(agora);
  return evs.filter((e) => !e.all_day && diaLocal(e.starts_at) === hoje && new Date(e.starts_at) >= agora)
    .sort((a, b) => Date.parse(a.starts_at) - Date.parse(b.starts_at))[0] ?? null;
}

/** Frase de abertura do dia, só com o que está nos dados. */
export function resumoDoDia(tarefas: number, atrasadas: number, proximo: Evento | null): string {
  const t = tarefas ? `Você tem ${n(tarefas, "tarefa", "tarefas")} até hoje${atrasadas ? `, ${n(atrasadas, "atrasada", "atrasadas")}` : ""}.`
    : "Nenhuma tarefa pendente até hoje.";
  return `${t} ${proximo ? `O próximo compromisso é “${proximo.title}”, às ${horaLocal(proximo.starts_at)}.` : "Nenhum outro compromisso com hora marcada hoje."}`;
}

export type Bloco = { evento: Evento; ini: number; fim: number; col: number; cols: number };
/** Eventos com hora do dia, em minutos desde 0h, cortados nos limites do dia. Os que se sobrepõem dividem a largura.
    `minimo` é a duração visual mínima: um evento curto ainda precisa caber numa linha de texto. */
export function blocosDoDia(evs: Evento[], dia: string, minimo = 60): Bloco[] {
  const min = (iso: string) => { const d = new Date(iso); return d.getHours() * 60 + d.getMinutes(); };
  const bs: Bloco[] = eventosDoDia(evs, dia).filter((e) => !e.all_day).map((e) => {
    const ini = diaLocal(e.starts_at) < dia ? 0 : min(e.starts_at);
    const fim = !e.ends_at ? ini + 60 : diaLocal(e.ends_at) > dia ? 1440 : min(e.ends_at);
    return { evento: e, ini, fim: Math.min(1440, Math.max(fim, ini + minimo)), col: 0, cols: 1 };
  }).sort((a, b) => a.ini - b.ini || b.fim - a.fim);
  let grupo: Bloco[] = [], ate = -1;
  const fechar = () => { const c = Math.max(0, ...grupo.map((b) => b.col)) + 1; grupo.forEach((b) => { b.cols = c; }); grupo = []; };
  for (const b of bs) {
    if (b.ini >= ate) { fechar(); ate = -1; }
    const ocupadas = new Set(grupo.filter((x) => x.fim > b.ini).map((x) => x.col));
    while (ocupadas.has(b.col)) b.col++;
    grupo.push(b); ate = Math.max(ate, b.fim);
  }
  fechar();
  return bs;
}

/** Faixa de horas mostrada: das 7h às 22h, esticada quando há evento fora dela. */
export function faixaDeHoras(bs: Bloco[]): { de: number; ate: number } {
  return { de: Math.min(7, ...bs.map((b) => Math.floor(b.ini / 60))), ate: Math.max(22, ...bs.map((b) => Math.ceil(b.fim / 60))) };
}

/** Tarefas concluídas por semana (segunda a domingo, pela data local da conclusão), da mais antiga à atual. */
export function concluidasPorSemana(ts: Tarefa[], hoje: string, semanas = 8): { inicio: string; total: number }[] {
  const atual = segundaDaSemana(hoje);
  const r = Array.from({ length: semanas }, (_, i) => ({ inicio: somarDias(atual, -7 * (semanas - 1 - i)), total: 0 }));
  for (const t of ts) {
    if (t.status !== "concluida" || !t.completed_at) continue;
    const s = r.find((x) => x.inicio === segundaDaSemana(diaLocal(t.completed_at!)));
    if (s) s.total++;
  }
  return r;
}

/** Ideias soltas: notas que ainda não pertencem a disciplina nem a projeto, da mais nova à mais antiga. */
export function caixaDeEntrada(ns: Nota[]): Nota[] {
  return ns.filter((x) => x.kind === "nota" && !x.subject_id && !x.project_id).sort((a, b) => b.created_at.localeCompare(a.created_at));
}

/* ---------- Blocos que ela liga, desliga e ordena (user_preferences.dashboard_sections) ---------- */

export const SECOES = { semana: "Semana", ideias: "Caixa de entrada", evolucao: "Tarefas concluídas por semana",
                        estudo: "Estudo na semana", avaliacoes: "Próximas avaliações" } as const;
export type IdSecao = keyof typeof SECOES;
export type Secao = { id: IdSecao; visivel: boolean };

/** Lê o que está salvo: ignora o que não reconhece e põe no fim, visível, todo bloco novo que ainda não estava lá. */
export function lerSecoes(salvo: unknown): Secao[] {
  const r: Secao[] = [];
  for (const x of Array.isArray(salvo) ? salvo : []) {
    const id = (x as Secao | null)?.id;
    if (typeof id === "string" && Object.hasOwn(SECOES, id) && !r.some((s) => s.id === id)) r.push({ id, visivel: (x as Secao).visivel !== false });
  }
  for (const id of Object.keys(SECOES) as IdSecao[]) if (!r.some((s) => s.id === id)) r.push({ id, visivel: true });
  return r;
}
