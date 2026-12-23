import { somarDias } from "../../lib/datas";
import { diaLocal, segundaDaSemana } from "../planejamento/calendario-logica";
import type { Avaliacao, Disciplina, SessaoEstudo, StatusDisciplina } from "../../lib/tipos";

/** Média só com o que foi lançado: avaliações com nota. Com pesos, ponderada; sem nenhum peso, simples.
    Notas em outra escala (max_grade) são levadas para 0–10. Sem nota lançada, não há média (null). */
export function mediaDa(avs: Avaliacao[]): number | null {
  const com = avs.filter((a) => a.grade != null);
  if (!com.length) return null;
  const na10 = (a: Avaliacao) => (a.max_grade && a.max_grade !== 10 ? (a.grade! / a.max_grade) * 10 : a.grade!);
  const usaPeso = com.some((a) => a.weight != null && a.weight > 0);
  const pesos = com.map((a) => (usaPeso ? a.weight ?? 0 : 1));
  const total = pesos.reduce((s, p) => s + p, 0);
  if (!total) return null;
  return com.reduce((s, a, i) => s + na10(a) * pesos[i], 0) / total;
}

export const fmtNota = (n: number | null | undefined) => (n == null ? "—" : n.toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 2 }));

export function minutosPorDisciplina(ss: SessaoEstudo[], desde?: string): Map<string | null, number> {
  const m = new Map<string | null, number>();
  for (const s of ss) if (!desde || s.started_at >= desde) m.set(s.subject_id, (m.get(s.subject_id) ?? 0) + s.minutes);
  return m;
}

export const fmtHoras = (min: number) => {
  const h = Math.floor(min / 60), m = min % 60;
  return h ? (m ? `${h} h ${m} min` : `${h} h`) : `${m} min`;
};

export function porSemestre(ds: Disciplina[]): { semestre: string; disciplinas: Disciplina[] }[] {
  const g = new Map<string, Disciplina[]>();
  for (const d of ds) { const k = d.semester || "Sem semestre"; g.set(k, [...(g.get(k) ?? []), d]); }
  return [...g.entries()].sort(([a], [b]) => (a === "Sem semestre" ? 1 : b === "Sem semestre" ? -1 : b.localeCompare(a)))
    .map(([semestre, disciplinas]) => ({ semestre, disciplinas: disciplinas.sort((a, b) => a.name.localeCompare(b.name, "pt-BR")) }));
}

/* Importação do portfólio público: só o que está publicado lá (nome, código, semestre, carga, status, link).
   Professor, horário e notas não existem no portfólio e ficam vazios. */
type RegistroHub = { id: string; entidade: string; nome?: string; codigo?: string; semestre?: string; carga_horaria?: number;
  status?: string; pagina?: string };

const STATUS_HUB: Record<string, StatusDisciplina> = { "concluído": "concluida", "concluida": "concluida",
  "em andamento": "em_andamento", "cursando": "em_andamento", "planejado": "planejada", "planejada": "planejada", "trancado": "trancada" };

export function disciplinasDoPortfolio(json: { registros: RegistroHub[] }, origem: string) {
  return json.registros.filter((r) => r.entidade === "disciplinas" && r.nome).map((r) => ({
    kind: "disciplina", name: r.nome!, code: r.codigo ?? null,
    semester: r.semestre ? r.semestre.replace("semestres/", "").replace("-", ".") : null,
    institution: "UFPB", workload_hours: r.carga_horaria ?? null,
    status: STATUS_HUB[(r.status ?? "").toLowerCase()] ?? "em_andamento",
    url: r.pagina ? origem + r.pagina : null, legacy_id: r.id,
  }));
}

/** Minutos de estudo por semana (segunda a domingo, data local), da mais antiga à atual. */
export function estudoPorSemana(ss: SessaoEstudo[], hoje: string, semanas = 8): { inicio: string; total: number }[] {
  const r = Array.from({ length: semanas }, (_, i) => ({ inicio: somarDias(segundaDaSemana(hoje), -7 * (semanas - 1 - i)), total: 0 }));
  for (const s of ss) {
    const alvo = r.find((x) => x.inicio === segundaDaSemana(diaLocal(s.started_at)));
    if (alvo) alvo.total += s.minutes;
  }
  return r;
}
