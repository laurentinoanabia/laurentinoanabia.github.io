import { normalizar } from "../../lib/busca";
import { somar } from "../../lib/dinheiro";
import type { Lancamento, Limite, TipoLancamento } from "../../lib/tipos";

/* Tudo por mês ("AAAA-MM") e só com o que foi lançado: nada é previsto nem estimado. */

export const CATEGORIAS: Record<TipoLancamento, string[]> = {
  despesa: ["Moradia", "Alimentação", "Transporte", "Saúde", "Educação", "Lazer", "Compras", "Assinaturas", "Investimentos", "Doações", "Outros"],
  receita: ["Salário", "Bolsa", "Renda extra", "Rendimentos", "Presente", "Outros"],
};
export const SEM_CATEGORIA = "Sem categoria";
export const TODO_MES = "FREQ=MONTHLY";

export function somarMes(mes: string, n: number): string {
  const [a, m] = mes.split("-").map(Number);
  return new Date(Date.UTC(a, m - 1 + n, 1)).toISOString().slice(0, 7);
}
/** O mesmo dia, `n` meses depois; dia 31 vira o último dia dos meses mais curtos. */
export function somarMesData(data: string, n: number): string {
  const mes = somarMes(data.slice(0, 7), n), [a, m] = mes.split("-").map(Number);
  return `${mes}-${String(Math.min(Number(data.slice(8)), new Date(Date.UTC(a, m, 0)).getUTCDate())).padStart(2, "0")}`;
}

/** Categorias padrão mais as que ela já usou nesse tipo. */
export function categorias(ls: Lancamento[], tipo: TipoLancamento, limites: Limite[] = []): string[] {
  const usadas = [...ls.filter((l) => l.kind === tipo).map((l) => l.category), ...(tipo === "despesa" ? limites.map((l) => l.category) : [])];
  const novas = [...new Set(usadas)].filter((c): c is string => !!c && !CATEGORIAS[tipo].includes(c));
  return [...CATEGORIAS[tipo], ...novas.sort((a, b) => a.localeCompare(b, "pt-BR"))];
}
/** Aproveita a categoria que já existe quando só muda acento ou maiúscula. */
export const categoriaIgual = (nome: string, lista: string[]) => lista.find((c) => normalizar(c) === normalizar(nome.trim())) ?? nome.trim();

export const doMes = (ls: Lancamento[], mes: string) => ls.filter((l) => l.date.startsWith(mes));

export function totais(ls: Lancamento[]) {
  const de = (k: TipoLancamento) => somar(ls.filter((l) => l.kind === k).map((l) => l.amount));
  const entrou = de("receita"), saiu = de("despesa");
  return { entrou, saiu, saldo: somar([entrou, -saiu]) };
}

export type GastoCategoria = { categoria: string; gasto: number; limite: number | null };
/** Gasto do mês por categoria, do maior para o menor, com o limite do mês quando existe. */
export function porCategoria(ls: Lancamento[], limites: Limite[], mes: string): GastoCategoria[] {
  const g = new Map<string, number[]>();
  for (const l of doMes(ls, mes)) if (l.kind === "despesa") { const c = l.category ?? SEM_CATEGORIA; g.set(c, [...(g.get(c) ?? []), l.amount]); }
  const lim = new Map(limites.filter((l) => l.month.startsWith(mes)).map((l) => [l.category, Number(l.amount)]));
  return [...new Set([...g.keys(), ...lim.keys()])].map((c) => ({ categoria: c, gasto: somar(g.get(c) ?? []), limite: lim.get(c) ?? null }))
    .sort((a, b) => b.gasto - a.gasto || (b.limite ?? 0) - (a.limite ?? 0) || a.categoria.localeCompare(b.categoria, "pt-BR"));
}

export function evolucao(ls: Lancamento[], mes: string, n = 6) {
  return Array.from({ length: n }, (_, i) => somarMes(mes, i - n + 1)).map((m) => ({ mes: m, ...totais(doMes(ls, m)) }));
}

const chave = (l: Lancamento) => `${l.kind}|${normalizar(l.description)}`;
/** Fixos de meses anteriores que ainda não foram lançados em `mes`. Vale o último lançamento de cada um: se ele não
    estiver marcado como "todo mês", a repetição acabou. */
export function fixosPendentes(ls: Lancamento[], mes: string): Lancamento[] {
  const ultimo = new Map<string, Lancamento>();
  for (const l of ls) { const u = ultimo.get(chave(l)); if (!u || l.date > u.date) ultimo.set(chave(l), l); }
  return [...ultimo.values()].filter((l) => l.recurrence && l.date.slice(0, 7) < mes).sort((a, b) => a.date.slice(8).localeCompare(b.date.slice(8)));
}
/** O lançamento fixo copiado para `mes`, no mesmo dia. */
export function copiarFixo(l: Lancamento, mes: string): Record<string, unknown> {
  const n = (Number(mes.slice(0, 4)) - Number(l.date.slice(0, 4))) * 12 + Number(mes.slice(5)) - Number(l.date.slice(5, 7));
  return { date: somarMesData(l.date, n), description: l.description, kind: l.kind, amount: l.amount, category: l.category, recurrence: l.recurrence };
}

/** Compra parcelada: um lançamento por mês, com "(1/10)" na descrição. */
export function parcelar(campos: { date: string; description: string }, vezes: number): Record<string, unknown>[] {
  if (vezes <= 1) return [campos];
  return Array.from({ length: vezes }, (_, i) => ({ ...campos, date: somarMesData(campos.date, i), description: `${campos.description} (${i + 1}/${vezes})` }));
}

/** O que gravar para os limites do mês ficarem como em `novos` (null = sem limite). */
export function diferencaLimites(novos: Record<string, number | null>, limites: Limite[], mes: string) {
  const atual = new Map(limites.filter((l) => l.month.startsWith(mes)).map((l) => [l.category, l]));
  const r = { criar: [] as Record<string, unknown>[], mudar: [] as { id: string; amount: number }[], apagar: [] as string[] };
  for (const [category, amount] of Object.entries(novos)) {
    const a = atual.get(category);
    if (amount === null) { if (a) r.apagar.push(a.id); }
    else if (!a) r.criar.push({ month: `${mes}-01`, category, amount });
    else if (Number(a.amount) !== amount) r.mudar.push({ id: a.id, amount });
  }
  return r;
}
/** Limites do mês mais recente antes de `mes` que tenha algum. */
export function limitesAnteriores(limites: Limite[], mes: string): { mes: string; limites: Limite[] } | null {
  const m = [...new Set(limites.map((l) => l.month.slice(0, 7)))].filter((x) => x < mes).sort().pop();
  return m ? { mes: m, limites: limites.filter((l) => l.month.startsWith(m)) } : null;
}
