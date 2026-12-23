import { somarDias } from "../../lib/datas";
import type { Certificado } from "../../lib/tipos";

export const parte = (feitas: number, total: number | null) => ({ feitas, total: total ?? 0, pct: total ? Math.round((feitas / total) * 100) : null });

/** Número inteiro digitado; vazio = null; inválido = undefined. */
export function lerInteiro(s: string): number | null | undefined {
  const t = s.trim();
  return t === "" ? null : /^\d{1,6}$/.test(t) ? Number(t) : undefined;
}

/** Situação da validade: nada a dizer sem data de validade; avisa a partir de 60 dias antes. */
export function validade(c: Certificado, hoje: string): { texto: string; alerta: boolean } | null {
  if (!c.expires_on) return null;
  const data = c.expires_on.split("-").reverse().join("/");
  if (c.expires_on < hoje) return { texto: `venceu em ${data}`, alerta: true };
  return { texto: `vale até ${data}`, alerta: c.expires_on <= somarDias(hoje, 60) };
}

export const horas = (cs: Certificado[]) => cs.reduce((s, c) => s + Number(c.workload_hours ?? 0), 0);
export const escreverHoras = (h: number) => `${h.toLocaleString("pt-BR")} h`;
