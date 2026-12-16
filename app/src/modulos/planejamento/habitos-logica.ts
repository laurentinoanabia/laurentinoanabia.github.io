import { somarDias } from "../../lib/datas";
import type { Habito, RegistroHabito } from "../../lib/tipos";
import { segundaDaSemana } from "./calendario-logica";

export function feitosNoPeriodo(h: Habito, regs: RegistroHabito[], hoje: string): number {
  const ini = h.frequency === "diaria" ? hoje : h.frequency === "semanal" ? segundaDaSemana(hoje) : hoje.slice(0, 8) + "01";
  return regs.filter((r) => r.habit_id === h.id && r.date >= ini && r.date <= hoje).reduce((s, r) => s + r.count, 0);
}

/** Dias seguidos com registro, terminando hoje (ou ontem, se hoje ainda não foi marcado). Só para hábitos diários. */
export function sequencia(habitId: string, regs: RegistroHabito[], hoje: string): number {
  const dias = new Set(regs.filter((r) => r.habit_id === habitId).map((r) => r.date));
  let d = dias.has(hoje) ? hoje : somarDias(hoje, -1);
  let n = 0;
  while (dias.has(d)) { n++; d = somarDias(d, -1); }
  return n;
}
