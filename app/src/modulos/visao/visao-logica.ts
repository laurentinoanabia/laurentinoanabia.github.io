import { somarDias } from "../../lib/datas";
import { ORDEM_PRIORIDADE, type Avaliacao, type Evento, type Habito, type RegistroHabito, type SessaoEstudo, type Tarefa } from "../../lib/tipos";
import { diaLocal, eventosDoDia, segundaDaSemana } from "../planejamento/calendario-logica";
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
