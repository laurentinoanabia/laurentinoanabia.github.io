import type { EventoExibido } from "../../lib/agendaGoogle";
import { STATUS_OPORTUNIDADE, type Fase, type Oportunidade, type StatusOportunidade } from "../../lib/tipos";

export const ATIVOS: StatusOportunidade[] = ["em_processo", "inscrita", "interesse"];
export const ativa = (o: Oportunidade) => ATIVOS.includes(o.status);

export type Passo = { oportunidade: Oportunidade; titulo: string; data: string; hora: string | null; id: string };

const ORDEM_FASE = (a: Fase, b: Fase) => a.position - b.position || a.created_at.localeCompare(b.created_at);
export const fasesDe = (fs: Fase[], id: string) => fs.filter((f) => f.opportunity_id === id).sort(ORDEM_FASE);

/** Tudo o que tem data e ainda não aconteceu: fim da inscrição (só se ela ainda não se inscreveu) e fases em aberto. */
export function passos(os: Oportunidade[], fs: Fase[]): Passo[] {
  const r: Passo[] = [];
  for (const o of os.filter(ativa)) {
    if (o.status === "interesse" && o.deadline) r.push({ oportunidade: o, titulo: "Fim da inscrição", data: o.deadline, hora: null, id: `prazo-${o.id}` });
    for (const f of fs) if (f.opportunity_id === o.id && !f.done && f.date) r.push({ oportunidade: o, titulo: f.title, data: f.date, hora: f.time?.slice(0, 5) ?? null, id: f.id });
  }
  return r.sort((a, b) => a.data.localeCompare(b.data) || (a.hora ?? "99").localeCompare(b.hora ?? "99"));
}

/** Primeiro as que têm passo com data mais próxima; sem data, as mais novas. */
export function porSituacao(os: Oportunidade[], fs: Fase[]): { status: StatusOportunidade; itens: { o: Oportunidade; proximo: Passo | null }[] }[] {
  const ps = passos(os, fs), prox = (o: Oportunidade) => ps.find((p) => p.oportunidade.id === o.id) ?? null;
  return ATIVOS.map((status) => ({ status, itens: os.filter((o) => o.status === status).map((o) => ({ o, proximo: prox(o) }))
    .sort((a, b) => (a.proximo?.data ?? "9999").localeCompare(b.proximo?.data ?? "9999") || b.o.created_at.localeCompare(a.o.created_at)) })).filter((g) => g.itens.length);
}

/** Os passos no formato do calendário, só para leitura (a edição é no processo). */
export function comoEventos(ps: Passo[]): EventoExibido[] {
  return ps.map((p) => ({ id: p.id, title: `${p.titulo}: ${p.oportunidade.title}`, starts_at: new Date(`${p.data}T${p.hora ?? "00:00"}`).toISOString(), ends_at: null, all_day: !p.hora,
    location: p.oportunidade.location, notes: null, recurrence: null, subject_id: null, project_id: null, created_at: p.oportunidade.created_at, origem: "carreira", rota: `/carreira/o/${p.oportunidade.id}` } as EventoExibido));
}

export const nomeStatus = (s: StatusOportunidade) => STATUS_OPORTUNIDADE[s];
