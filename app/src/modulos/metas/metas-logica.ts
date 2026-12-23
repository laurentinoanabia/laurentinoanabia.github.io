import { somarDias } from "../../lib/datas";
import type { Etapa, Horizonte, Meta } from "../../lib/tipos";
import { segundaDaSemana } from "../planejamento/calendario-logica";

/** Período corrente de cada horizonte: a semana, o mês, o trimestre, o semestre ou o ano de `hoje`. */
export function periodoDe(h: Horizonte, hoje: string): { inicio: string; fim: string } {
  if (h === "diaria") return { inicio: hoje, fim: hoje };
  if (h === "semanal") { const s = segundaDaSemana(hoje); return { inicio: s, fim: somarDias(s, 6) }; }
  const meses = { mensal: 1, trimestral: 3, semestral: 6, anual: 12 }[h];
  const [a, m] = hoje.split("-").map(Number), primeiro = Math.floor((m - 1) / meses) * meses;
  const iso = (d: number) => new Date(d).toISOString().slice(0, 10);
  return { inicio: iso(Date.UTC(a, primeiro, 1)), fim: iso(Date.UTC(a, primeiro + meses, 0)) };
}

/** Progresso pelas etapas; sem etapas, só a situação da meta diz algo (null). */
export function progressoMeta(m: Meta, etapas: Etapa[]): { feitas: number; total: number; pct: number | null } {
  const l = etapas.filter((e) => e.goal_id === m.id), feitas = l.filter((e) => e.done).length;
  return { feitas, total: l.length, pct: l.length ? Math.round((feitas / l.length) * 100) : null };
}

const ORDEM: Horizonte[] = ["diaria", "semanal", "mensal", "trimestral", "semestral", "anual"];
/** Metas ativas por horizonte, da semana ao ano; dentro de cada um, a que termina antes vem primeiro. */
export function porHorizonte(ms: Meta[]): { horizonte: Horizonte; metas: Meta[] }[] {
  const ord = (a: Meta, b: Meta) => (a.period_end ?? "9999").localeCompare(b.period_end ?? "9999") || a.created_at.localeCompare(b.created_at);
  return ORDEM.map((horizonte) => ({ horizonte, metas: ms.filter((m) => m.status === "ativa" && m.horizon === horizonte).sort(ord) })).filter((g) => g.metas.length);
}

/** Quanto falta para o fim do período, em palavras. */
export function prazoDaMeta(fim: string | null, hoje: string): { texto: string; vencida: boolean } | null {
  if (!fim) return null;
  const d = Math.round((Date.parse(fim) - Date.parse(hoje)) / 86_400_000);
  if (d < 0) return { texto: `terminou há ${-d} ${d === -1 ? "dia" : "dias"}`, vencida: true };
  return { texto: d === 0 ? "termina hoje" : d === 1 ? "termina amanhã" : `faltam ${d} dias`, vencida: false };
}
