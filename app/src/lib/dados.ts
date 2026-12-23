import { useCallback, useEffect, useState } from "react";
import { supabase } from "./supabase";

/* Acesso às tabelas. Na versão publicada tudo vai para o Supabase (RLS garante que só voltam linhas da dona).
   Na prévia local sem banco (__PREVIA__, só em `npm run dev`), uma memória temporária faz o papel do banco
   para ver as telas; esse código é removido do build. */

type Linha = { id: string } & Record<string, unknown>;

const memoria: Record<string, Linha[]> = {};
export function semearPrevia(tabela: string, linhas: Linha[]) {
  if (__PREVIA__ && !memoria[tabela]) memoria[tabela] = linhas;
}

const ouvintes = new Map<string, Set<() => void>>();
/** Faz as telas abertas relerem a tabela. */
export function notificar(tabela: string) { avisar(tabela); }
function avisar(tabela: string) { ouvintes.get(tabela)?.forEach((f) => f()); }

/** A tabela ainda não existe no banco: falta rodar a migração. PGRST205 vem da API; 42P01, do Postgres. */
export class TabelaAusente extends Error {}
export const semTabela = (e: { code?: string }) => e.code === "PGRST205" || e.code === "42P01";

export async function listar<T>(tabela: string, ordem = "created_at"): Promise<T[]> {
  if (__PREVIA__ && !supabase) return [...(memoria[tabela] ?? [])] as T[];
  const todas: T[] = [];
  for (let de = 0; ; de += 1000) {
    const { data, error } = await supabase!.from(tabela).select("*").order(ordem).range(de, de + 999);
    if (error) throw semTabela(error) ? new TabelaAusente(error.message) : new Error(error.message);
    todas.push(...(data as T[]));
    if (data.length < 1000) return todas;
  }
}

export async function criar<T>(tabela: string, campos: Record<string, unknown>): Promise<T> {
  if (__PREVIA__ && !supabase) {
    const agora = new Date().toISOString();
    const nova = { id: crypto.randomUUID(), created_at: agora, updated_at: agora, ...campos } as Linha;
    (memoria[tabela] ??= []).push(nova); avisar(tabela);
    return nova as unknown as T;
  }
  const { data, error } = await supabase!.from(tabela).insert(campos).select().single();
  if (error) throw new Error(error.message);
  avisar(tabela);
  return data as T;
}

/** Linhas completas de uma tabela em que `coluna` vale `valor`. */
export async function lerOnde<T>(tabela: string, coluna: string, valor: string, ordem = "id"): Promise<T[]> {
  if (__PREVIA__ && !supabase) return (memoria[tabela] ?? []).filter((x) => x[coluna] === valor).map((x) => ({ ...x })) as T[];
  const todas: T[] = [];
  for (let de = 0; ; de += 1000) {
    const { data, error } = await supabase!.from(tabela).select("*").eq(coluna, valor).order(ordem).range(de, de + 999);
    if (error) throw new Error(error.message);
    todas.push(...(data as T[]));
    if (data.length < 1000) return todas;
  }
}

/** Grava várias linhas de uma vez, como vieram (usado para devolver o que foi apagado, com o mesmo id). */
export async function criarVarias(tabela: string, linhas: Record<string, unknown>[]): Promise<void> {
  if (__PREVIA__ && !supabase) { (memoria[tabela] ??= []).push(...(linhas as Linha[])); avisar(tabela); return; }
  for (let i = 0; i < linhas.length; i += 500) {
    const { error } = await supabase!.from(tabela).insert(linhas.slice(i, i + 500));
    if (error) throw new Error(error.message);
  }
  avisar(tabela);
}

export async function atualizar(tabela: string, id: string, campos: Record<string, unknown>): Promise<void> {
  if (__PREVIA__ && !supabase) {
    const l = memoria[tabela]?.find((x) => x.id === id);
    if (l) Object.assign(l, campos, { updated_at: new Date().toISOString() });
    avisar(tabela); return;
  }
  const { error } = await supabase!.from(tabela).update(campos).eq("id", id);
  if (error) throw new Error(error.message);
  avisar(tabela);
}

export async function apagar(tabela: string, id: string): Promise<void> {
  if (__PREVIA__ && !supabase) {
    memoria[tabela] = (memoria[tabela] ?? []).filter((x) => x.id !== id);
    avisar(tabela); return;
  }
  const { error } = await supabase!.from(tabela).delete().eq("id", id);
  if (error) throw new Error(error.message);
  avisar(tabela);
}

/** Apaga pelas colunas dadas: para a ligação nota-etiqueta, que não tem `id`. */
export async function apagarOnde(tabela: string, filtro: Record<string, string>): Promise<void> {
  if (!Object.keys(filtro).length) throw new Error("Filtro vazio.");
  if (__PREVIA__ && !supabase) {
    memoria[tabela] = (memoria[tabela] ?? []).filter((x) => !Object.entries(filtro).every(([c, v]) => x[c] === v));
    avisar(tabela); return;
  }
  const { error } = await supabase!.from(tabela).delete().match(filtro);
  if (error) throw new Error(error.message);
  avisar(tabela);
}

/** Lista reativa de uma tabela: recarrega quando qualquer tela grava nela. Tabela que ainda não foi criada no banco
    não é erro: volta vazia, com `ausente`, e só a página dela explica o que falta. */
export function useTabela<T>(tabela: string, ordem = "created_at") {
  const [itens, setItens] = useState<T[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);
  const [ausente, setAusente] = useState(false);
  const recarregar = useCallback(() => {
    listar<T>(tabela, ordem).then((l) => { setItens(l); setErro(null); setAusente(false); })
      .catch((e: Error) => { if (e instanceof TabelaAusente) setAusente(true); else setErro(e.message); }).finally(() => setCarregando(false));
  }, [tabela, ordem]);
  useEffect(() => {
    recarregar();
    const s = ouvintes.get(tabela) ?? new Set();
    s.add(recarregar); ouvintes.set(tabela, s);
    return () => { s.delete(recarregar); };
  }, [tabela, recarregar]);
  return { itens, carregando, erro, ausente, recarregar };
}
