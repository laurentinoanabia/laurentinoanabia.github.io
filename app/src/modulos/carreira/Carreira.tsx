import { useEffect, useState, type FormEvent } from "react";
import { ExternalLink, Plus, Trash2, X } from "lucide-react";
import { atualizar, criar, useTabela } from "../../lib/dados";
import { dataCurta, hojeISO } from "../../lib/datas";
import { apagarComVolta } from "../../lib/lixeira";
import { STATUS_OPORTUNIDADE, TIPO_OPORTUNIDADE, type Fase, type Oportunidade, type StatusOportunidade, type TipoOportunidade } from "../../lib/tipos";
import { FaltaInstalar, MIGRACAO_CARREIRA } from "../../componentes/FaltaInstalar";
import { Aviso, Botao, Campo } from "../../componentes/ui";
import { Painel, Selecao, Texto, Vazio } from "../../componentes/campos";
import { ativa, fasesDe, porSituacao } from "./carreira-logica";

function Fases({ o, fases }: { o: Oportunidade; fases: Fase[] }) {
  const [titulo, setTitulo] = useState(""), [data, setData] = useState(""), [hora, setHora] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const hoje = hojeISO();
  const tentar = async (f: () => Promise<unknown>) => { try { await f(); setMsg(null); return true; } catch (e) { setMsg((e as Error).message); return false; } };
  async function adicionar(e: FormEvent) {
    e.preventDefault();
    if (!titulo.trim()) return;
    if (hora && !data) { setMsg("Escolha a data dessa hora."); return; }
    if (await tentar(() => criar("opportunity_steps", { opportunity_id: o.id, title: titulo.trim(), date: data || null, time: hora || null, done: false, position: Math.max(-1, ...fases.map((x) => x.position)) + 1 }))) { setTitulo(""); setData(""); setHora(""); }
  }
  const mini = "min-h-11 min-w-0 rounded-lg border border-borda bg-fundo px-2 text-[15px]";
  return (
    <section className="mt-8 border-t border-borda pt-6">
      <h3 className="secao">Fases</h3>
      <p className="text-sm text-suave">Prova, dinâmica, entrevista. As que têm data aparecem em Hoje e no Calendário.</p>
      <ul className="mt-2">
        {fases.map((f) => (
          <li key={f.id} className="flex items-center gap-2">
            <label className="flex min-h-11 min-w-0 flex-1 items-center gap-3">
              <input type="checkbox" checked={f.done} className="size-5 shrink-0 accent-[var(--color-destaque)]" onChange={() => tentar(() => atualizar("opportunity_steps", f.id, { done: !f.done }))} />
              <span className={`min-w-0 ${f.done ? "text-suave line-through" : ""}`}>{f.title}</span></label>
            <input type="date" aria-label={`Data de ${f.title}`} value={f.date ?? ""} onChange={(e) => tentar(() => atualizar("opportunity_steps", f.id, { date: e.target.value || null, ...(e.target.value ? {} : { time: null }) }))}
                   className={`min-h-11 w-34 shrink-0 bg-transparent text-sm ${!f.done && f.date && f.date < hoje ? "font-semibold text-erro" : "text-suave"}`} />
            {f.time && <span className="shrink-0 text-sm text-suave">{f.time.slice(0, 5)}</span>}
            <button aria-label={`Apagar fase ${f.title}`} onClick={() => tentar(() => apagarComVolta("opportunity_steps", f.id, "Fase apagada"))} className="-mr-3 grid size-11 shrink-0 place-items-center rounded-lg text-suave hover:bg-lateral"><X size={16} /></button>
          </li>
        ))}
      </ul>
      <form onSubmit={adicionar} className="mt-2 flex flex-wrap gap-2">
        <input aria-label="Nova fase" placeholder="Nova fase" value={titulo} onChange={(e) => setTitulo(e.target.value)} className={`${mini} basis-full px-3`} />
        <input type="date" aria-label="Data da fase" value={data} onChange={(e) => setData(e.target.value)} className={mini} />
        <input type="time" aria-label="Hora da fase" value={hora} onChange={(e) => setHora(e.target.value)} className={mini} />
        <Botao type="submit" variante="secundario" aria-label="Adicionar fase"><Plus size={18} /></Botao>
      </form>
      {msg && <div className="mt-2"><Aviso>{msg}</Aviso></div>}
    </section>
  );
}

function PainelOportunidade({ oportunidade: o, fases, aoFechar }: { oportunidade?: Oportunidade; fases: Fase[]; aoFechar: (criada?: string) => void }) {
  const [f, setF] = useState({ title: o?.title ?? "", organization: o?.organization ?? "", kind: o?.kind ?? "estagio" as TipoOportunidade, status: o?.status ?? "interesse" as StatusOportunidade,
    deadline: o?.deadline ?? "", applied_on: o?.applied_on ?? "", location: o?.location ?? "", url: o?.url ?? "", notes: o?.notes ?? "" });
  const [msg, setMsg] = useState<{ tipo: "ok" | "erro"; texto: string } | null>(null);
  const erro = (texto: string) => setMsg({ tipo: "erro", texto });
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  async function salvar(e: FormEvent) {
    e.preventDefault();
    const n = (s: string) => s.trim() || null, url = n(f.url);
    if (!f.title.trim()) { erro("Escreva o nome da vaga ou do programa."); return; }
    if (url && !/^https?:\/\//.test(url)) { erro("O link precisa começar com http:// ou https://"); return; }
    const campos = { title: f.title.trim(), organization: n(f.organization), kind: f.kind, status: f.status, deadline: n(f.deadline), applied_on: n(f.applied_on), location: n(f.location), url, notes: n(f.notes) };
    try {
      if (o) { await atualizar("opportunities", o.id, campos); setMsg({ tipo: "ok", texto: "Processo salvo." }); }
      else aoFechar((await criar<Oportunidade>("opportunities", campos)).id);
    } catch (er) { erro((er as Error).message); }
  }
  return (
    <Painel titulo={o ? "Processo" : "Novo processo"} aoFechar={() => aoFechar()}>
      <form onSubmit={salvar} className="space-y-4">
        <Campo rotulo="Vaga ou programa" required value={f.title} onChange={set("title")} />
        <Campo rotulo="Empresa ou instituição" value={f.organization} onChange={set("organization")} />
        <div className="grid grid-cols-2 gap-3">
          <Selecao rotulo="Tipo" value={f.kind} onChange={set("kind")}>{Object.entries(TIPO_OPORTUNIDADE).map(([v, n]) => <option key={v} value={v}>{n}</option>)}</Selecao>
          <Selecao rotulo="Situação" value={f.status} onChange={(e) => {
            const status = e.target.value as StatusOportunidade;
            setF({ ...f, status, applied_on: status === "inscrita" && !f.applied_on ? hojeISO() : f.applied_on });
          }}>{Object.entries(STATUS_OPORTUNIDADE).map(([v, n]) => <option key={v} value={v}>{n}</option>)}</Selecao>
          <Campo rotulo="Inscrição até" type="date" value={f.deadline} onChange={set("deadline")} />
          <Campo rotulo="Inscrição feita em" type="date" value={f.applied_on} onChange={set("applied_on")} />
        </div>
        <Campo rotulo="Local ou formato" placeholder="João Pessoa, remoto…" value={f.location} onChange={set("location")} />
        <Campo rotulo="Link" placeholder="https://" inputMode="url" value={f.url} onChange={set("url")} />
        {o?.url && <a href={o.url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-1.5 text-[15px] font-semibold text-destaque hover:underline">Abrir link<ExternalLink size={15} /></a>}
        <Texto rotulo="Anotações" placeholder="Requisitos, contatos, o que estudar" value={f.notes} onChange={set("notes")} />
        <div className="flex flex-wrap items-center gap-3">
          <Botao type="submit">Salvar</Botao>
          {o && <Botao type="button" variante="perigo" onClick={() => apagarComVolta("opportunities", o.id, "Processo apagado").then(() => aoFechar(), (er) => erro(er.message))}><Trash2 size={16} />Apagar</Botao>}
          {msg && <Aviso tipo={msg.tipo}>{msg.texto}</Aviso>}
        </div>
      </form>
      {o ? <Fases o={o} fases={fases} /> : <p className="mt-4 text-sm text-suave">Depois de salvar, você adiciona as fases.</p>}
    </Painel>
  );
}

/* Rotas: /carreira e /carreira/o/<id> (abre o processo). */
export function Carreira({ rota }: { rota: string }) {
  const { itens: os, carregando, erro, ausente } = useTabela<Oportunidade>("opportunities");
  const { itens: fases } = useTabela<Fase>("opportunity_steps", "position");
  const alvo = rota.match(/^\/carreira\/o\/([\w-]+)$/)?.[1];
  const [aberto, setAberto] = useState<string | null>(alvo ?? null);
  useEffect(() => setAberto(alvo ?? null), [alvo]);
  const hoje = hojeISO(), atual = os.find((o) => o.id === aberto);
  const encerrados = os.filter((o) => !ativa(o)).sort((a, b) => b.created_at.localeCompare(a.created_at));
  const fechar = (criada?: string) => { setAberto(criada ?? null); if (alvo) location.hash = "#/carreira"; };
  if (ausente) return <div className="space-y-7"><h1 className="titulo">Processos seletivos</h1><FaltaInstalar arquivo={MIGRACAO_CARREIRA} /></div>;
  return (
    <div className="space-y-7">
      <h1 className="titulo">Processos seletivos</h1>
      <Botao onClick={() => setAberto("novo")}><Plus size={18} />Processo</Botao>
      {erro && <Aviso>{erro}</Aviso>}
      {carregando ? <p className="text-suave" role="status">Carregando…</p> : (
        <>
          {alvo && !atual && <Aviso tipo="info">Este processo não existe mais.</Aviso>}
          {!os.some(ativa) && <Vazio>{os.length ? "Nenhum processo aberto agora." : "Nenhum processo ainda. Anote o primeiro estágio, bolsa ou programa que interessa, com o prazo de inscrição."}</Vazio>}
          {porSituacao(os, fases).map(({ status, itens }) => (
            <section key={status}>
              <h2 className="secao mb-2">{STATUS_OPORTUNIDADE[status]}</h2>
              <ul className="divide-y divide-borda rounded-xl border border-borda bg-cartao">
                {itens.map(({ o, proximo: p }) => {
                  const minhas = fasesDe(fases, o.id), feitas = minhas.filter((f) => f.done).length;
                  return (
                    <li key={o.id}><button onClick={() => setAberto(o.id)} className="grid w-full gap-x-8 gap-y-1 px-4 py-4 text-left hover:bg-lateral/60 sm:px-5 md:grid-cols-[minmax(0,1fr)_16rem] md:items-center">
                      <span className="min-w-0"><span className="block text-[17px] font-semibold leading-snug">{o.title}</span>
                        <span className="block text-sm text-suave">{[o.organization, TIPO_OPORTUNIDADE[o.kind], o.location].filter(Boolean).join(", ")}</span></span>
                      <span className="text-sm">{p ? <span className={p.data < hoje ? "font-semibold text-erro" : ""}>{p.titulo}: {dataCurta(p.data, hoje).toLowerCase()}{p.hora && `, ${p.hora}`}</span> : <span className="text-suave">Sem próximo passo com data</span>}
                        {minhas.length > 0 && <span className="block text-suave">{feitas} de {minhas.length} {minhas.length === 1 ? "fase" : "fases"}</span>}</span>
                    </button></li>
                  );
                })}
              </ul>
            </section>
          ))}
          {encerrados.length > 0 && (
            <section>
              <h2 className="secao mb-2">Encerrados</h2>
              <ul className="divide-y divide-borda rounded-xl border border-borda bg-cartao">
                {encerrados.map((o) => (
                  <li key={o.id}><button onClick={() => setAberto(o.id)} className="flex min-h-13 w-full items-center gap-4 px-4 py-2 text-left hover:bg-lateral/60 sm:px-5">
                    <span className="min-w-0 flex-1">{o.title}{o.organization && <span className="block text-sm text-suave">{o.organization}</span>}</span>
                    <span className={`shrink-0 text-sm ${o.status === "aprovada" ? "font-semibold text-ok" : "text-suave"}`}>{STATUS_OPORTUNIDADE[o.status]}</span></button></li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}
      {(atual || aberto === "novo") && <PainelOportunidade key={aberto} oportunidade={atual} fases={atual ? fasesDe(fases, atual.id) : []} aoFechar={fechar} />}
    </div>
  );
}
