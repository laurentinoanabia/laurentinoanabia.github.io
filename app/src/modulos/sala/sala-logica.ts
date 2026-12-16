import { useEffect, useState } from "react";

/* Dados públicos da Sala de Ações, gerados a cada publicação a partir do repositório Sala_de_acoes
   (ferramentas/hub/sala.py → /dados/sala.json). Não há preço "atual": só o de entrada (31/12/2025)
   e a cotação de referência de cada boletim, sempre com a data. */

export type Cotacao = { preco: number; data: string };
export type Boletim = { periodo: string; url: string; em_revisao: boolean; cotacao: Cotacao | null };
export type Empresa = {
  ticker: string; empresa: string; subsetor: string; segmento: string | null; entrada: Cotacao; ri: string | null; pagina: string;
  ultimo_resultado: string | null; proximo_resultado: string | null; status: string | null; observacoes: string | null; boletins: Boletim[];
};
export type Atividade = { id: string; titulo: string; area: string; tipo: string; data: string | null; status: string; resumo: string; equipe: boolean; url: string };
export type DadosSala = {
  fonte: string; versao: string | null; atualizado_em: string | null; gerado_em: string; site: string; aviso: string;
  subsetores: string[]; empresas: Empresa[]; atividades: Atividade[];
};

let cache: Promise<DadosSala> | null = null;
export function carregarSala(): Promise<DadosSala> {
  cache ??= fetch("/dados/sala.json", { cache: "no-cache" }).then((r) => {
    if (!r.ok) throw new Error(`Não consegui ler os dados da Sala de Ações (erro ${r.status}).`);
    return r.json() as Promise<DadosSala>;
  });
  cache.catch(() => { cache = null; });
  return cache;
}

export function useSala() {
  const [dados, setDados] = useState<DadosSala | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  useEffect(() => { carregarSala().then(setDados, (e: Error) => setErro(e.message)); }, []);
  return { dados, erro };
}

/** Variação % entre o preço de entrada e a cotação de referência; null se faltar algum dos dois. */
export function variacao(entrada: Cotacao | null, ref: Cotacao | null): number | null {
  if (!entrada?.preco || !ref?.preco) return null;
  return (ref.preco / entrada.preco - 1) * 100;
}

export const ultimoBoletim = (e: Empresa): Boletim | null => e.boletins[0] ?? null;

export function porSubsetor(d: DadosSala): { subsetor: string; empresas: Empresa[] }[] {
  return d.subsetores.map((s) => ({ subsetor: s, empresas: d.empresas.filter((e) => e.subsetor === s) })).filter((g) => g.empresas.length);
}

export const fmtPreco = (v: number) => "R$ " + v.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const fmtPct = (v: number | null) =>
  v == null ? "—" : `${v > 0 ? "+" : v < 0 ? "−" : ""}${Math.abs(v).toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`;
export const fmtDataBR = (iso: string | null) => (iso ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}` : "—");

/** Contagem de status do painel (revisão, publicado…), na ordem do fluxo do boletim. */
const ORDEM_STATUS = ["—", "rascunho", "revisão", "enviado", "publicado"];
export function contarStatus(es: Empresa[]): { status: string; n: number }[] {
  const m = new Map<string, number>();
  for (const e of es) m.set(e.status || "—", (m.get(e.status || "—") ?? 0) + 1);
  return [...m].map(([status, n]) => ({ status, n }))
    .sort((a, b) => (ORDEM_STATUS.indexOf(a.status) + 99) % 99 - (ORDEM_STATUS.indexOf(b.status) + 99) % 99);
}
