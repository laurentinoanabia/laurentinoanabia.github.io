import { useState, type FormEvent, type ReactNode } from "react";
import { ArrowLeft, ExternalLink, FileText, Trash2, Users } from "lucide-react";
import { criar, useTabela } from "../../lib/dados";
import { apagarComVolta } from "../../lib/lixeira";
import { dataCurta, hojeISO } from "../../lib/datas";
import { href } from "../../lib/rotas";
import type { AnotacaoEmpresa, Companhia } from "../../lib/tipos";
import { Aviso, Botao, Campo, Cartao } from "../../componentes/ui";
import { Abas, Texto, Vazio } from "../../componentes/campos";
import {
  contarStatus, fmtDataBR, fmtPct, fmtPreco, porSubsetor, ultimoBoletim, useSala, variacao, type DadosSala, type Empresa,
} from "./sala-logica";

const ABAS = [
  { rota: "/sala", nome: "Carteira" },
  { rota: "/sala/atividades", nome: "Atividades" },
];

const COR_STATUS: Record<string, string> = {
  publicado: "bg-ok/15 text-ok", enviado: "bg-rose text-sobre-rose", "revisão": "ring-1 ring-inset ring-contorno text-vinho",
  rascunho: "bg-lateral text-suave", "—": "bg-lateral text-suave",
};
function Selo({ status }: { status: string | null }) {
  const s = status || "—";
  return <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${COR_STATUS[s] ?? "bg-lateral text-suave"}`}>{s === "—" ? "não iniciado" : s}</span>;
}

function Var({ v }: { v: number | null }) {
  return <span className={`tabular-nums ${v == null ? "text-suave" : v >= 0 ? "text-ok" : "text-erro"}`}>{fmtPct(v)}</span>;
}

function Externo({ url, children }: { url: string; children: ReactNode }) {
  return <a href={url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-10 items-center gap-1.5 text-sm text-destaque hover:underline">{children}<ExternalLink size={13} /></a>;
}

/* Rotas: /sala (carteira), /sala/atividades, /sala/e/<TICKER> (empresa). */
export function Sala({ rota }: { rota: string }) {
  const { dados, erro } = useSala();
  const ticker = rota.match(/^\/sala\/e\/([A-Z0-9]+)$/)?.[1];
  const aba = rota === "/sala/atividades" ? rota : "/sala";

  return (
    <div className="space-y-6">
      <div>
        <h1 className="titulo">Sala de Ações</h1>
        <p className="mt-1 text-sm text-suave">Setor Básico · dados do repositório da Sala{dados?.atualizado_em && <>, atualizado em {fmtDataBR(dados.atualizado_em.slice(0, 10))}</>}.</p>
      </div>
      {erro && <Aviso>{erro}</Aviso>}
      {!dados ? !erro && <p className="text-sm text-suave" role="status">Carregando…</p>
        : ticker ? <DetalheEmpresa dados={dados} ticker={ticker} />
        : <>
            <Abas abas={ABAS} atual={aba} />
            {aba === "/sala/atividades" ? <Atividades dados={dados} /> : <Carteira dados={dados} />}
            <p className="text-xs text-suave">{dados.aviso}</p>
          </>}
    </div>
  );
}

function Carteira({ dados }: { dados: DadosSala }) {
  const status = contarStatus(dados.empresas);
  const comBoletim = dados.empresas.filter((e) => e.boletins.length).length;
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-xl border border-borda bg-cartao p-4">
          <p className="text-sm text-suave">Empresas</p><p className="mt-1 font-serif text-4xl leading-none">{dados.empresas.length}</p>
          <p className="text-xs text-suave">{dados.subsetores.length} subsetores</p>
        </div>
        <div className="rounded-xl border border-borda bg-cartao p-4">
          <p className="text-sm text-suave">Com boletim</p><p className="mt-1 font-serif text-4xl leading-none">{comBoletim}</p>
          <p className="text-xs text-suave">pelo menos um PDF publicado</p>
        </div>
        <div className="col-span-2 rounded-xl border border-borda bg-cartao p-4">
          <p className="text-sm text-suave">Status do boletim no painel</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {status.map((s) => <span key={s.status} className="inline-flex items-center gap-1.5 text-sm"><Selo status={s.status} /><span className="tabular-nums">{s.n}</span></span>)}
          </div>
        </div>
      </div>
      <p className="text-sm text-suave">
        Variação: do preço de entrada (31/12/2025) até a cotação de referência do último boletim de cada empresa, na data indicada. Não é a cotação de hoje.
      </p>
      {porSubsetor(dados).map((g) => (
        <section key={g.subsetor}>
          <h2 className="mb-2 text-sm font-semibold text-suave">{g.subsetor} · {g.empresas.length}</h2>
          <ul className="divide-y divide-borda overflow-hidden rounded-xl border border-borda bg-cartao">
            {g.empresas.map((e) => {
              const b = ultimoBoletim(e);
              return (
                <li key={e.ticker}>
                  <a href={href(`/sala/e/${e.ticker}`)} className="grid min-h-14 grid-cols-[5.5rem_1fr_auto] items-center gap-x-3 gap-y-0.5 px-4 py-2.5 hover:bg-lateral/60 sm:grid-cols-[6rem_1fr_9rem_7rem_6rem]">
                    <span className="font-semibold tabular-nums">{e.ticker}</span>
                    <span className="min-w-0 truncate text-[15px]">{e.empresa}</span>
                    <span className="hidden text-sm text-suave sm:block">
                      {b?.cotacao ? <>{fmtPreco(b.cotacao.preco)} <span className="text-xs">({fmtDataBR(b.cotacao.data).slice(0, 5)})</span></> : "sem boletim"}
                    </span>
                    <span className="text-right text-sm sm:text-left"><Var v={variacao(e.entrada, b?.cotacao ?? null)} /></span>
                    <span className="col-span-3 sm:col-span-1 sm:justify-self-end"><Selo status={e.status} />{b && <span className="ml-2 text-xs text-suave">{b.periodo}</span>}</span>
                  </a>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}

function Atividades({ dados }: { dados: DadosSala }) {
  const [area, setArea] = useState("todas");
  const areas = [...new Set(dados.atividades.map((a) => a.area))];
  const lista = dados.atividades.filter((a) => area === "todas" || a.area === area);
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {["todas", ...areas].map((a) => (
          <button key={a} onClick={() => setArea(a)} aria-pressed={area === a}
                  className={`min-h-10 rounded-full border px-4 text-sm ${area === a ? "border-destaque bg-destaque font-semibold text-sobre" : "border-borda text-suave hover:text-texto"}`}>
            {a === "todas" ? "Todas" : a}
          </button>
        ))}
      </div>
      <ul className="space-y-3">
        {lista.map((a) => (
          <li key={a.id} className="rounded-xl border border-borda bg-cartao p-4">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-suave">
              <span>{fmtDataBR(a.data)}</span><span>{a.area}</span><span>{a.tipo}</span>
              {a.equipe && <span className="inline-flex items-center gap-1"><Users size={13} />em equipe</span>}
              <span className={a.status === "concluída" ? "text-ok" : "text-vinho"}>{a.status}</span>
            </div>
            <h3 className="mt-1.5 text-[15px] font-semibold">{a.titulo}</h3>
            <p className="mt-1 text-sm text-suave">{a.resumo}</p>
            <Externo url={a.url}>Abrir no portfólio da Sala</Externo>
          </li>
        ))}
      </ul>
    </div>
  );
}

function DetalheEmpresa({ dados, ticker }: { dados: DadosSala; ticker: string }) {
  const e = dados.empresas.find((x) => x.ticker === ticker);
  if (!e) return <Vazio>Empresa {ticker} não está na carteira do Setor Básico. <a className="text-destaque" href={href("/sala")}>Voltar</a></Vazio>;
  const b = ultimoBoletim(e);
  return (
    <div className="space-y-5">
      <a href={href("/sala")} className="inline-flex min-h-10 items-center gap-1.5 text-sm text-suave hover:text-texto"><ArrowLeft size={16} />Carteira</a>
      <header>
        <p className="text-sm text-suave">{e.subsetor}{e.segmento && ` · ${e.segmento}`}</p>
        <h2 className="titulo">{e.ticker} · {e.empresa}</h2>
      </header>
      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        <Cartao titulo="Preços registrados" descricao="Só preços com data e fonte. Nada aqui é cotação de hoje.">
          <dl className="divide-y divide-borda text-sm">
            <div className="flex justify-between gap-3 py-2"><dt className="text-suave">Entrada na carteira (31/12/2025)</dt><dd className="tabular-nums">{e.entrada.preco ? fmtPreco(e.entrada.preco) : "—"}</dd></div>
            {e.boletins.filter((x) => x.cotacao).map((x) => (
              <div key={x.periodo} className="flex justify-between gap-3 py-2">
                <dt className="text-suave">Referência do boletim {x.periodo} ({fmtDataBR(x.cotacao!.data)})</dt>
                <dd className="text-right tabular-nums">{fmtPreco(x.cotacao!.preco)} <span className="ml-1"><Var v={variacao(e.entrada, x.cotacao)} /></span></dd>
              </div>
            ))}
          </dl>
        </Cartao>
        <Cartao titulo="Painel do Setor Básico">
          <dl className="space-y-2 text-sm">
            <div className="flex justify-between gap-3"><dt className="text-suave">Status do boletim</dt><dd><Selo status={e.status} /></dd></div>
            <div className="flex justify-between gap-3"><dt className="text-suave">Último resultado</dt><dd>{e.ultimo_resultado ?? "—"}</dd></div>
            <div className="flex justify-between gap-3"><dt className="text-suave">Próximo resultado</dt><dd>{e.proximo_resultado ?? "não informado"}</dd></div>
            {e.observacoes && <div><dt className="text-suave">Observações</dt><dd className="mt-0.5">{e.observacoes}</dd></div>}
          </dl>
        </Cartao>
        <Cartao titulo="Boletins executivos">
          {e.boletins.length === 0 ? <p className="text-sm text-suave">Nenhum boletim publicado.</p> : (
            <ul className="divide-y divide-borda">
              {e.boletins.map((x) => (
                <li key={x.periodo}>
                  <a href={x.url} target="_blank" rel="noopener noreferrer" className="flex min-h-11 items-center gap-3 py-1.5 hover:text-destaque">
                    <FileText size={17} className="shrink-0 text-destaque" /><span className="flex-1 text-[15px]">{e.ticker} · {x.periodo}</span>
                    {x.em_revisao && <span className="text-xs text-vinho">em revisão</span>}<ExternalLink size={13} className="text-suave" />
                  </a>
                </li>
              ))}
            </ul>
          )}
          {b && b.em_revisao && <p className="mt-2 text-xs text-suave">“Em revisão”: feito sem o release de RI; os pontos em aberto estão na ficha da empresa.</p>}
        </Cartao>
        <Cartao titulo="Links">
          <div className="flex flex-col items-start">
            <Externo url={e.pagina}>Página da empresa no portfólio da Sala</Externo>
            {e.ri && <Externo url={e.ri}>Relações com investidores</Externo>}
          </div>
        </Cartao>
      </div>
      <Anotacoes empresa={e} />
      <p className="text-xs text-suave">{dados.aviso}</p>
    </div>
  );
}

/** Anotações privadas por empresa: ficam só no banco (tabela investment_notes, ligada a companies). */
function Anotacoes({ empresa }: { empresa: Empresa }) {
  const { itens: comps } = useTabela<Companhia>("companies", "ticker");
  const { itens: notas, erro } = useTabela<AnotacaoEmpresa>("investment_notes", "date");
  const [titulo, setTitulo] = useState("");
  const [texto, setTexto] = useState("");
  const [data, setData] = useState(hojeISO());
  const [msg, setMsg] = useState<string | null>(null);
  const comp = comps.find((c) => c.ticker === empresa.ticker);
  const minhas = notas.filter((n) => comp && n.company_id === comp.id).sort((a, b) => b.date.localeCompare(a.date) || b.created_at.localeCompare(a.created_at));

  async function salvar(ev: FormEvent) {
    ev.preventDefault();
    if (!titulo.trim()) return;
    try {
      setMsg(null);
      const c = comp ?? await criar<Companhia>("companies", { ticker: empresa.ticker, name: empresa.empresa, sector: "Setor Básico", subsector: empresa.subsetor });
      await criar("investment_notes", { company_id: c.id, date: data, title: titulo.trim(), body: texto.trim() || null });
      setTitulo(""); setTexto("");
    } catch (e) { setMsg((e as Error).message); }
  }

  return (
    <Cartao titulo="Minhas anotações" descricao="Privadas: ficam só no seu banco, nunca no site.">
      <form onSubmit={salvar} className="space-y-3">
        <div className="grid gap-3 sm:grid-cols-[1fr_11rem]">
          <Campo rotulo="Título" value={titulo} onChange={(e) => setTitulo(e.target.value)} placeholder="Ex.: dúvida sobre o lucro ajustado" required />
          <Campo rotulo="Data" type="date" value={data} onChange={(e) => setData(e.target.value)} required />
        </div>
        <Texto rotulo="Anotação (opcional)" value={texto} onChange={(e) => setTexto(e.target.value)} />
        <Botao type="submit">Salvar anotação</Botao>
      </form>
      {(erro || msg) && <div className="mt-3"><Aviso>{erro ?? msg}</Aviso></div>}
      {minhas.length > 0 && (
        <ul className="mt-4 divide-y divide-borda border-t border-borda">
          {minhas.map((n) => (
            <li key={n.id} className="flex gap-3 py-3">
              <div className="min-w-0 flex-1">
                <p className="text-xs text-suave">{dataCurta(n.date)}</p>
                <p className="text-[15px] font-medium">{n.title}</p>
                {n.body && <p className="mt-0.5 whitespace-pre-wrap text-sm text-suave">{n.body}</p>}
              </div>
              <button aria-label={`Apagar ${n.title}`} onClick={() => apagarComVolta("investment_notes", n.id, "Anotação apagada").catch((e) => setMsg(e.message))}
                      className="grid size-11 shrink-0 place-items-center rounded-lg text-suave hover:bg-lateral hover:text-erro"><Trash2 size={16} /></button>
            </li>
          ))}
        </ul>
      )}
    </Cartao>
  );
}
