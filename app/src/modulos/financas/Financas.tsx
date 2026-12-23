import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, Plus, Repeat, SlidersHorizontal } from "lucide-react";
import { apagar, criar, useTabela } from "../../lib/dados";
import { combina } from "../../lib/busca";
import { dataCurta, hojeISO } from "../../lib/datas";
import { reais, somar } from "../../lib/dinheiro";
import { href } from "../../lib/rotas";
import type { Lancamento, Limite, TipoLancamento } from "../../lib/tipos";
import { recado } from "../../componentes/Recado";
import { Aviso, Botao } from "../../componentes/ui";
import { Escolha, Vazio } from "../../componentes/campos";
import { copiarFixo, doMes, evolucao, fixosPendentes, porCategoria, SEM_CATEGORIA, somarMes, totais } from "./financas-logica";
import { FormLancamento, FormLimites } from "./Formularios";
import { BarrasCategoria, EntradasSaidas } from "./Graficos";

const nomeMes = (m: string) => new Intl.DateTimeFormat("pt-BR", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${m}-15`));

/* Rotas: /financas (mês atual), /financas/AAAA-MM e /financas/l/<id> (abre o lançamento, no mês dele). */
export function Financas({ rota }: { rota: string }) {
  const { itens: todos, carregando, erro } = useTabela<Lancamento>("transactions", "date");
  const lim = useTabela<Limite>("budgets", "month");
  const [aberto, setAberto] = useState<Lancamento | "novo" | null>(null);
  const [ajustando, setAjustando] = useState(false);
  const [tipo, setTipo] = useState<"" | TipoLancamento>("");
  const [cat, setCat] = useState("");
  const [texto, setTexto] = useState("");
  const [tudo, setTudo] = useState(false); // no celular, os gráficos vêm depois da lista: ela começa curta
  const [falha, setFalha] = useState<string | null>(null);
  const [lancando, setLancando] = useState(false);
  const hoje = hojeISO(), atual = hoje.slice(0, 7);
  const alvo = rota.match(/^\/financas\/l\/([\w-]+)$/)?.[1], doLink = todos.find((l) => l.id === alvo);
  const mes = rota.match(/^\/financas\/(\d{4}-(?:0[1-9]|1[0-2]))$/)?.[1] ?? doLink?.date.slice(0, 7) ?? atual;
  useEffect(() => { if (doLink) setAberto(doLink); }, [doLink?.id]);
  useEffect(() => setCat(""), [mes, tipo]);

  const ir = (m: string) => { location.hash = `#/financas/${m}`; };
  const fechar = (m?: string) => { setAberto(null); if (m ? m !== mes : alvo) ir(m ?? mes); };
  const doMesAtual = doMes(todos, mes), t = totais(doMesAtual);
  const futuros = doMesAtual.filter((l) => l.date > hoje);
  const cats = [...new Set(doMesAtual.filter((l) => !tipo || l.kind === tipo).map((l) => l.category ?? SEM_CATEGORIA))].sort((a, b) => a.localeCompare(b, "pt-BR"));
  const lista = doMesAtual.filter((l) => (!tipo || l.kind === tipo) && (!cat || (l.category ?? SEM_CATEGORIA) === cat) && (!texto.trim() || combina(texto, l.description, l.category, l.notes)))
    .sort((a, b) => b.date.localeCompare(a.date) || (b.created_at ?? "").localeCompare(a.created_at ?? ""));
  const gastos = porCategoria(todos, lim.itens, mes);
  const meses = evolucao(todos, mes);
  const fixos = mes <= atual ? fixosPendentes(todos, mes) : [];

  async function lancar(ls: Lancamento[]) {
    setLancando(true); setFalha(null);
    const ids: string[] = [];
    try { for (const l of ls) ids.push((await criar<Lancamento>("transactions", copiarFixo(l, mes))).id); } catch (e) { setFalha((e as Error).message); }
    if (ids.length) recado(ids.length === 1 ? "Lançamento salvo" : `${ids.length} lançamentos salvos`, async () => { for (const id of ids) await apagar("transactions", id); });
    setLancando(false);
  }

  const seta = "grid size-11 place-items-center rounded-lg hover:bg-lateral";
  return (
    <div className="space-y-7">
      <header>
        <h1 className="titulo">Finanças</h1>
        <div className="-ml-3 mt-1 flex flex-wrap items-center">
          <button className={seta} aria-label="Mês anterior" onClick={() => ir(somarMes(mes, -1))}><ChevronLeft size={20} /></button>
          <p aria-live="polite" className="min-w-44 text-center text-[17px] font-semibold">{nomeMes(mes)}</p>
          <button className={seta} aria-label="Próximo mês" onClick={() => ir(somarMes(mes, 1))}><ChevronRight size={20} /></button>
          {mes !== atual && <a href={href("/financas")} className="ml-2 inline-flex min-h-11 items-center text-[15px] font-semibold text-destaque hover:underline">Mês atual</a>}
        </div>
      </header>
      <div className="flex flex-wrap gap-2">
        <Botao onClick={() => setAberto("novo")}><Plus size={18} />Lançamento</Botao>
        <Botao variante="secundario" onClick={() => setAjustando(true)}><SlidersHorizontal size={17} />Limites</Botao>
      </div>
      {(erro || lim.erro || falha) && <Aviso>{erro ?? lim.erro ?? falha}</Aviso>}
      {carregando || lim.carregando ? <p className="text-suave" role="status">Carregando…</p> : (
        <>
          {alvo && !doLink && <Aviso tipo="info">Este lançamento não existe mais.</Aviso>}
          <section aria-label="Resumo do mês" className="border-y border-borda py-5">
            <dl className="grid grid-cols-2 gap-x-8 gap-y-4 sm:grid-cols-3">
              <div className="max-sm:col-span-2 sm:order-3"><dt className="text-sm text-suave">Saldo do mês</dt><dd className={`font-serif text-[2.6rem] leading-tight ${t.saldo < 0 ? "text-erro" : "text-destaque"}`}>{reais(t.saldo)}</dd></div>
              <div><dt className="text-sm text-suave">Entrou</dt><dd className="font-serif text-[1.8rem] leading-tight sm:text-[2.6rem]">{reais(t.entrou)}</dd></div>
              <div><dt className="text-sm text-suave">Saiu</dt><dd className="font-serif text-[1.8rem] leading-tight sm:text-[2.6rem]">{reais(t.saiu)}</dd></div>
            </dl>
            <p className="mt-3 text-sm text-suave">Só o que foi lançado neste mês, sem o que sobrou dos anteriores.{futuros.length > 0 && ` Inclui ${futuros.length} com data depois de hoje, somando ${reais(somar(futuros.map((l) => l.amount)))}.`}</p>
          </section>

          {fixos.length > 0 && (
            <section>
              <div className="mb-2 flex items-center justify-between gap-3"><h2 className="secao">Fixos a lançar</h2>
                {fixos.length > 1 && <button disabled={lancando} onClick={() => lancar(fixos)} className="min-h-11 text-[15px] font-semibold text-destaque hover:underline disabled:opacity-50">Lançar todos</button>}</div>
              <ul className="divide-y divide-borda rounded-xl border border-borda bg-cartao">
                {fixos.map((l) => (
                  <li key={l.id} className="flex min-h-14 items-center gap-3 px-4 py-1.5"><Repeat size={17} className="shrink-0 text-contorno" />
                    <span className="min-w-0 flex-1"><span className="block truncate">{l.description}</span><span className="block text-sm text-suave">{reais(l.amount)}, como em {nomeMes(l.date.slice(0, 7))}</span></span>
                    <Botao variante="secundario" disabled={lancando} aria-label={`Lançar ${l.description}`} onClick={() => lancar([l])}>Lançar</Botao></li>
                ))}
              </ul>
            </section>
          )}

          <div className="grid grid-cols-1 gap-x-12 gap-y-9 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
            <section className="min-w-0">
              <h2 className="secao mb-3">Lançamentos</h2>
              {doMesAtual.length === 0 ? <Vazio>Nenhum lançamento em {nomeMes(mes)}.</Vazio> : (
                <>
                  <div className="mb-3 flex flex-wrap items-center gap-2">
                    <Escolha rotulo="Tipo" valor={tipo} aoMudar={(v) => setTipo(v as typeof tipo)}><option value="">Todos</option><option value="despesa">Despesas</option><option value="receita">Receitas</option></Escolha>
                    {cats.length > 1 && <Escolha rotulo="Categoria" valor={cat} aoMudar={setCat}><option value="">Todas</option>{cats.map((c) => <option key={c} value={c}>{c}</option>)}</Escolha>}
                    <input type="search" aria-label="Filtrar lançamentos por texto" placeholder="Filtrar por texto" value={texto} onChange={(e) => setTexto(e.target.value)}
                           className="min-h-11 min-w-40 flex-1 rounded-lg border border-borda bg-cartao px-3 text-[15px] outline-none placeholder:text-suave focus:border-destaque" />
                  </div>
                  {lista.length === 0 ? <Vazio>Nenhum lançamento com esses filtros.</Vazio> : (
                    <ul className="divide-y divide-borda overflow-hidden rounded-xl border border-borda bg-cartao">
                      {(tudo ? lista : lista.slice(0, 12)).map((l) => (
                        <li key={l.id}><button onClick={() => setAberto(l)} className="flex min-h-14 w-full items-center gap-3 px-4 py-2 text-left hover:bg-lateral/60">
                          <span className="min-w-0 flex-1"><span className="block">{l.description}</span>
                            <span className="flex flex-wrap items-center gap-x-2 text-sm text-suave">{dataCurta(l.date, hoje)}, {l.category ?? SEM_CATEGORIA}{l.recurrence && <Repeat size={13} aria-label="Repete todo mês" />}</span></span>
                          <span className={`shrink-0 tabular-nums ${l.kind === "receita" ? "font-semibold text-ok" : ""}`}>{l.kind === "receita" ? "+" : "−"}{reais(l.amount)}</span></button></li>
                      ))}
                    </ul>
                  )}
                  {!tudo && lista.length > 12 && <button onClick={() => setTudo(true)} className="mt-1 min-h-11 text-[15px] font-semibold text-destaque hover:underline">Ver os {lista.length} lançamentos</button>}
                  {(tipo || cat || texto.trim()) && lista.length > 0 && <p className="mt-2 text-sm text-suave">{lista.length} {lista.length === 1 ? "lançamento" : "lançamentos"}, saldo de {reais(totais(lista).saldo)}.</p>}
                </>
              )}
            </section>
            <div className="min-w-0 space-y-9">
              <section>
                <h2 className="secao mb-3">Gastos por categoria</h2>
                {gastos.length === 0 ? <p className="text-[15px] text-suave">Nenhuma despesa nem limite neste mês.</p> : <BarrasCategoria itens={gastos} />}
              </section>
              {meses.some((m) => m.entrou || m.saiu) && <section><h2 className="secao mb-3">Entradas e saídas em 6 meses</h2><EntradasSaidas meses={meses} /></section>}
            </div>
          </div>
        </>
      )}
      {aberto && <FormLancamento key={aberto === "novo" ? "novo" : aberto.id} lancamento={aberto === "novo" ? undefined : aberto} dataInicial={mes === atual ? hoje : `${mes}-01`} todos={todos} limites={lim.itens} aoFechar={fechar} />}
      {ajustando && <FormLimites mes={mes} nomeMes={nomeMes} todos={todos} limites={lim.itens} aoFechar={() => setAjustando(false)} />}
    </div>
  );
}
