import { hojeISO, somarDias } from "../../lib/datas";
import { ocorrencias } from "../../lib/recorrencia";
import type { Evento } from "../../lib/tipos";

export type Visao = "mes" | "semana" | "dia";

/** Data local (AAAA-MM-DD) de um instante. */
export const diaLocal = (instante: string) => hojeISO(new Date(instante));
export const horaLocal = (instante: string) =>
  new Intl.DateTimeFormat("pt-BR", { hour: "2-digit", minute: "2-digit" }).format(new Date(instante));

/** Junta data e hora locais num instante ISO (o banco guarda em UTC). */
export const instante = (data: string, hora: string) => new Date(`${data}T${hora || "00:00"}`).toISOString();

export function segundaDaSemana(iso: string): string {
  const [a, m, d] = iso.split("-").map(Number);
  const dow = (new Date(a, m - 1, d).getDay() + 6) % 7; // segunda = 0
  return somarDias(iso, -dow);
}

/** Semanas do mês (segunda a domingo), com os dias de fora do mês incluídos para completar a grade. */
export function gradeDoMes(iso: string): string[][] {
  const primeiro = iso.slice(0, 8) + "01";
  let d = segundaDaSemana(primeiro);
  const mes = iso.slice(0, 7);
  const semanas: string[][] = [];
  do {
    semanas.push(Array.from({ length: 7 }, (_, i) => somarDias(d, i)));
    d = somarDias(d, 7);
  } while (d.slice(0, 7) === mes);
  return semanas;
}

export function diasDaVisao(visao: Visao, ref: string): string[] {
  if (visao === "dia") return [ref];
  if (visao === "semana") { const s = segundaDaSemana(ref); return Array.from({ length: 7 }, (_, i) => somarDias(s, i)); }
  return gradeDoMes(ref).flat();
}

export function mover(visao: Visao, ref: string, passo: 1 | -1): string {
  if (visao === "dia") return somarDias(ref, passo);
  if (visao === "semana") return somarDias(ref, 7 * passo);
  const [a, m] = ref.split("-").map(Number);
  const dt = new Date(Date.UTC(a, m - 1 + passo, 1));
  return dt.toISOString().slice(0, 10);
}

export function tituloDaVisao(visao: Visao, ref: string): string {
  const [a, m, d] = ref.split("-").map(Number);
  const dt = new Date(a, m - 1, d);
  if (visao === "mes") { const s = new Intl.DateTimeFormat("pt-BR", { month: "long", year: "numeric" }).format(dt); return s[0].toUpperCase() + s.slice(1); }
  if (visao === "dia") { const s = new Intl.DateTimeFormat("pt-BR", { weekday: "long", day: "numeric", month: "long" }).format(dt); return s[0].toUpperCase() + s.slice(1); }
  const ini = segundaDaSemana(ref), fim = somarDias(ini, 6);
  const f = (x: string) => `${x.slice(8)}/${x.slice(5, 7)}`;
  return `Semana de ${f(ini)} a ${f(fim)}`;
}

export function eventosDoDia<T extends Evento>(evs: T[], dia: string): T[] {
  return evs.filter((e) => {
    const ini = diaLocal(e.starts_at), fim = e.ends_at ? diaLocal(e.ends_at) : ini;
    return ini <= dia && dia <= fim;
  }).sort((a, b) => Number(b.all_day) - Number(a.all_day) || a.starts_at.localeCompare(b.starts_at));
}

const distancia = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 86_400_000);
const deslocar = (iso: string, dias: number) => { const d = new Date(iso); d.setDate(d.getDate() + dias); return d.toISOString(); };

/** Troca cada evento que repete pelas suas ocorrências entre `de` e `ate`; mantém o id do original e a hora local. */
export function expandir<T extends Evento>(evs: T[], de: string, ate: string): T[] {
  return evs.flatMap((e) => {
    if (!e.recurrence) return [e];
    const ini = diaLocal(e.starts_at), duracao = e.ends_at ? distancia(ini, diaLocal(e.ends_at)) : 0;
    return ocorrencias(ini, e.recurrence, ate).filter((d) => somarDias(d, duracao) >= de).map((d) => {
      const n = distancia(ini, d);
      return n ? { ...e, starts_at: deslocar(e.starts_at, n), ends_at: e.ends_at && deslocar(e.ends_at, n) } : e;
    });
  });
}
