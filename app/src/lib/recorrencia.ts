// Recorrência guardada como RRULE simples (RFC 5545): FREQ=DAILY|WEEKLY|MONTHLY|YEARLY, com INTERVAL opcional.
export type Frequencia = "DAILY" | "WEEKLY" | "MONTHLY" | "YEARLY";

export const OPCOES_RECORRENCIA: { valor: string; nome: string }[] = [
  { valor: "", nome: "Não repete" },
  { valor: "FREQ=DAILY", nome: "Todo dia" },
  { valor: "FREQ=WEEKLY", nome: "Toda semana" },
  { valor: "FREQ=WEEKLY;INTERVAL=2", nome: "A cada 2 semanas" },
  { valor: "FREQ=MONTHLY", nome: "Todo mês" },
  { valor: "FREQ=YEARLY", nome: "Todo ano" },
];

export function lerRegra(r: string | null): { freq: Frequencia; intervalo: number } | null {
  if (!r) return null;
  const partes = Object.fromEntries(r.split(";").map((p) => p.split("=") as [string, string]));
  const freq = partes.FREQ as Frequencia;
  if (!["DAILY", "WEEKLY", "MONTHLY", "YEARLY"].includes(freq)) return null;
  const intervalo = Math.max(1, Number(partes.INTERVAL ?? 1) || 1);
  return { freq, intervalo };
}

/** Próxima data (AAAA-MM-DD) depois de `data` pela regra. Fim de mês é ajustado (31/01 + 1 mês = 28/02). */
export function proximaData(data: string, regra: string | null): string | null {
  const r = lerRegra(regra);
  if (!r) return null;
  const [a, m, d] = data.split("-").map(Number);
  if (r.freq === "DAILY" || r.freq === "WEEKLY") {
    const dt = new Date(Date.UTC(a, m - 1, d + r.intervalo * (r.freq === "WEEKLY" ? 7 : 1)));
    return dt.toISOString().slice(0, 10);
  }
  const meses = r.freq === "MONTHLY" ? r.intervalo : 12 * r.intervalo;
  const alvoMes = m - 1 + meses;
  const ultimo = new Date(Date.UTC(a, alvoMes + 1, 0)).getUTCDate();
  return new Date(Date.UTC(a, alvoMes, Math.min(d, ultimo))).toISOString().slice(0, 10);
}

export function nomeRecorrencia(r: string | null): string {
  return OPCOES_RECORRENCIA.find((o) => o.valor === (r ?? ""))?.nome ?? "Personalizada";
}
