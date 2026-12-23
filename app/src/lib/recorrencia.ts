import { somarDias } from "./datas";

/* Recorrência guardada como RRULE (RFC 5545): FREQ, INTERVAL, BYDAY (só semanal), BYMONTHDAY e UNTIL.
   Uma diferença da norma: "todo dia 31" cai no último dia nos meses curtos, em vez de pular o mês. */
export type Frequencia = "DAILY" | "WEEKLY" | "MONTHLY" | "YEARLY";
export type Regra = { freq: Frequencia; intervalo: number; dias?: string[]; diaDoMes?: number; ate?: string };

export const DIAS = ["MO", "TU", "WE", "TH", "FR", "SA", "SU"];
const UTEIS = "FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR";
export const OPCOES_RECORRENCIA: { valor: string; nome: string }[] = [
  { valor: "", nome: "Não repete" },
  { valor: "FREQ=DAILY", nome: "Todo dia" },
  { valor: UTEIS, nome: "Dias úteis" },
  { valor: "FREQ=WEEKLY", nome: "Toda semana" },
  { valor: "FREQ=WEEKLY;INTERVAL=2", nome: "A cada 2 semanas" },
  { valor: "FREQ=MONTHLY", nome: "Todo mês" },
  { valor: "FREQ=YEARLY", nome: "Todo ano" },
];

/** Posição na semana: segunda = 0. */
export const diaDaSemana = (iso: string) => (new Date(iso + "T12:00Z").getUTCDay() + 6) % 7;

export function lerRegra(r: string | null): Regra | null {
  if (!r) return null;
  const p = Object.fromEntries(r.split(";").map((x) => x.split("=") as [string, string]));
  const freq = p.FREQ as Frequencia;
  if (!["DAILY", "WEEKLY", "MONTHLY", "YEARLY"].includes(freq)) return null;
  const regra: Regra = { freq, intervalo: Math.max(1, Number(p.INTERVAL ?? 1) || 1) };
  const dias = freq === "WEEKLY" ? DIAS.filter((d) => p.BYDAY?.split(",").includes(d)) : [];
  if (dias.length) regra.dias = dias;
  if (Number(p.BYMONTHDAY) > 0) regra.diaDoMes = Number(p.BYMONTHDAY);
  if (/^\d{8}/.test(p.UNTIL ?? "")) regra.ate = `${p.UNTIL.slice(0, 4)}-${p.UNTIL.slice(4, 6)}-${p.UNTIL.slice(6, 8)}`;
  return regra;
}

export function escreverRegra(r: Regra): string {
  return [`FREQ=${r.freq}`, r.intervalo > 1 && `INTERVAL=${r.intervalo}`, r.dias?.length && `BYDAY=${DIAS.filter((d) => r.dias!.includes(d)).join(",")}`,
          r.diaDoMes && `BYMONTHDAY=${r.diaDoMes}`, r.ate && `UNTIL=${r.ate.replaceAll("-", "")}`].filter(Boolean).join(";");
}

/** Guarda na regra o dia original (29, 30 ou 31), para a repetição não escorregar: 31/01, 28/02, 31/03. */
export function fixarDia(data: string, regra: string | null): string | null {
  const r = lerRegra(regra), dia = Number(data.slice(8));
  if (!r || r.diaDoMes || dia <= 28 || (r.freq !== "MONTHLY" && r.freq !== "YEARLY")) return regra;
  return escreverRegra({ ...r, diaDoMes: dia });
}

/** Tira o dia guardado; usado quando ela escolhe outra data. */
export function soltarDia(regra: string | null): string | null {
  const r = lerRegra(regra);
  return r?.diaDoMes ? escreverRegra({ ...r, diaDoMes: undefined }) : regra;
}

/** Próxima data (AAAA-MM-DD) depois de `data` pela regra; null se não repete ou se a repetição terminou. */
export function proximaData(data: string, regra: string | null): string | null {
  const r = lerRegra(regra);
  if (!r) return null;
  let prox: string;
  if (r.freq === "DAILY") prox = somarDias(data, r.intervalo);
  else if (r.freq === "WEEKLY" && r.dias) {
    prox = data;
    do {
      prox = somarDias(prox, 1);
      if (diaDaSemana(prox) === 0) prox = somarDias(prox, 7 * (r.intervalo - 1)); // virou a semana
    } while (!r.dias.includes(DIAS[diaDaSemana(prox)]));
  } else if (r.freq === "WEEKLY") prox = somarDias(data, 7 * r.intervalo);
  else {
    const [a, m, d] = data.split("-").map(Number);
    const mes = m - 1 + (r.freq === "MONTHLY" ? 1 : 12) * r.intervalo;
    const ultimo = new Date(Date.UTC(a, mes + 1, 0)).getUTCDate();
    prox = new Date(Date.UTC(a, mes, Math.min(r.diaDoMes ?? d, ultimo))).toISOString().slice(0, 10);
  }
  return r.ate && prox > r.ate ? null : prox;
}

/** Todas as datas da repetição, de `inicio` (sempre incluído) até `limite`. */
export function ocorrencias(inicio: string, regra: string | null, limite: string): string[] {
  const fixa = fixarDia(inicio, regra), out: string[] = [];
  for (let d: string | null = inicio; d && d <= limite; d = proximaData(d, fixa)) out.push(d);
  return out;
}
