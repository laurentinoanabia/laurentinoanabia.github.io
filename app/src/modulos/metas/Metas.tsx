import { useEffect, useState, type FormEvent } from "react";
import { Check, Plus, Trash2, X } from "lucide-react";
import { atualizar, criar, useTabela } from "../../lib/dados";
import { dataCurta, hojeISO } from "../../lib/datas";
import { apagarComVolta } from "../../lib/lixeira";
import { HORIZONTE, STATUS_META, type Etapa, type Horizonte, type Meta, type StatusMeta } from "../../lib/tipos";
import { Progresso } from "../../componentes/Progresso";
import { recado } from "../../componentes/Recado";
import { Aviso, Botao, Campo } from "../../componentes/ui";
import { Painel, Selecao, Texto, Vazio } from "../../componentes/campos";
import { periodoDe, porHorizonte, prazoDaMeta, progressoMeta } from "./metas-logica";

function FormMeta({ meta: m, aoFechar }: { meta?: Meta; aoFechar: () => void }) {
  const hoje = hojeISO(), ini = periodoDe("trimestral", hoje);
  const [f, setF] = useState({ title: m?.title ?? "", description: m?.description ?? "", horizon: m?.horizon ?? "trimestral" as Horizonte, status: m?.status ?? "ativa" as StatusMeta,
    period_start: m ? m.period_start ?? "" : ini.inicio, period_end: m ? m.period_end ?? "" : ini.fim });
  const [msg, setMsg] = useState<string | null>(null);
  async function salvar(e: FormEvent) {
    e.preventDefault();
    if (!f.title.trim()) { setMsg("A meta precisa de um nome."); return; }
    if (f.period_start && f.period_end && f.period_end < f.period_start) { setMsg("O fim não pode ser antes do início."); return; }
    const campos = { ...f, title: f.title.trim(), description: f.description.trim() || null, period_start: f.period_start || null, period_end: f.period_end || null };
    try { if (m) await atualizar("goals", m.id, campos); else await criar("goals", campos); aoFechar(); } catch (er) { setMsg((er as Error).message); }
  }
  return (
    <Painel titulo={m ? "Editar meta" : "Nova meta"} aoFechar={aoFechar}>
      <form onSubmit={salvar} className="space-y-4">
        <Campo rotulo="Meta" required placeholder="Ex.: terminar o curso de SQL" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} />
        <Texto rotulo="Por que importa (opcional)" value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} />
        <div className="grid grid-cols-2 gap-3">
          <Selecao rotulo="Horizonte" value={f.horizon} onChange={(e) => {
            const horizon = e.target.value as Horizonte, p = periodoDe(horizon, hoje);
            setF({ ...f, horizon, period_start: p.inicio, period_end: p.fim });
          }}>
            {/* Meta de um dia só não aparece para criar: para o que se repete todo dia existe Hábitos. */}
            {(Object.keys(HORIZONTE) as Horizonte[]).filter((h) => h !== "diaria" || f.horizon === "diaria").map((h) => <option key={h} value={h}>{HORIZONTE[h]}</option>)}
          </Selecao>
          <Selecao rotulo="Situação" value={f.status} onChange={(e) => setF({ ...f, status: e.target.value as StatusMeta })}>
            {Object.entries(STATUS_META).map(([v, n]) => <option key={v} value={v}>{n}</option>)}
          </Selecao>
          <Campo rotulo="De" type="date" value={f.period_start} onChange={(e) => setF({ ...f, period_start: e.target.value })} />
          <Campo rotulo="Até" type="date" value={f.period_end} onChange={(e) => setF({ ...f, period_end: e.target.value })} />
        </div>
        {msg && <Aviso>{msg}</Aviso>}
        <div className="flex flex-wrap gap-3">
          <Botao type="submit">Salvar</Botao>
          {m && <Botao type="button" variante="perigo" onClick={() => apagarComVolta("goals", m.id, "Meta e etapas apagadas").then(aoFechar, (er) => setMsg(er.message))}><Trash2 size={16} />Apagar</Botao>}
        </div>
      </form>
    </Painel>
  );
}

function ItemMeta({ meta: m, etapas, destacada, aoEditar, tentar }:
  { meta: Meta; etapas: Etapa[]; destacada: boolean; aoEditar: () => void; tentar: (f: () => Promise<unknown>) => Promise<boolean> }) {
  const [nova, setNova] = useState("");
  const [prazo, setPrazo] = useState("");
  const hoje = hojeISO(), falta = prazoDaMeta(m.period_end, hoje);
  const minhas = etapas.filter((e) => e.goal_id === m.id), prog = progressoMeta(m, etapas);
  async function adicionar(e: FormEvent) {
    e.preventDefault();
    if (nova.trim() && await tentar(() => criar("goal_milestones", { goal_id: m.id, title: nova.trim(), due_date: prazo || null, position: Math.max(-1, ...minhas.map((x) => x.position)) + 1 }))) { setNova(""); setPrazo(""); }
  }
  const concluir = () => tentar(async () => {
    await atualizar("goals", m.id, { status: "concluida" });
    recado("Meta concluída", () => atualizar("goals", m.id, { status: "ativa" }));
  });
  return (
    <li id={`meta-${m.id}`} className={`scroll-mt-6 rounded-xl border bg-cartao p-5 sm:p-6 ${destacada ? "border-destaque" : "border-borda"}`}>
      <div className="flex items-start gap-3">
        <button onClick={aoEditar} className="min-h-11 min-w-0 flex-1 text-left hover:text-destaque">
          <span className="block font-serif text-[1.6rem] leading-tight">{m.title}</span>
          {falta && <span className={`text-sm ${falta.vencida ? "font-semibold text-erro" : "text-suave"}`}>{falta.texto}</span>}
        </button>
        <Botao variante={prog.pct === 100 || falta?.vencida ? "primario" : "secundario"} onClick={concluir}><Check size={17} />Concluir</Botao>
      </div>
      {m.description && <p className="mt-2 max-w-[60ch] whitespace-pre-wrap text-[15px]">{m.description}</p>}
      {prog.pct !== null && <div className="mt-4"><Progresso {...prog} unidade="etapa" /></div>}
      <ul className="mt-3">
        {minhas.map((e) => (
          <li key={e.id} className="flex items-center gap-2">
            <label className="flex min-h-11 min-w-0 flex-1 items-center gap-3">
              <input type="checkbox" checked={e.done} className="size-5 shrink-0 accent-[var(--color-destaque)]" onChange={() => tentar(() => atualizar("goal_milestones", e.id, { done: !e.done }))} />
              <span className={`min-w-0 ${e.done ? "text-suave line-through" : ""}`}>{e.title}</span>
              {e.due_date && <span className={`ml-auto shrink-0 text-sm ${!e.done && e.due_date < hoje ? "font-semibold text-erro" : "text-suave"}`}>{dataCurta(e.due_date, hoje)}</span>}
            </label>
            <button aria-label={`Apagar etapa ${e.title}`} onClick={() => tentar(() => apagarComVolta("goal_milestones", e.id, "Etapa apagada"))} className="-mr-3 grid size-11 shrink-0 place-items-center rounded-lg text-suave hover:bg-lateral"><X size={16} /></button>
          </li>
        ))}
      </ul>
      <form onSubmit={adicionar} className="mt-2 flex flex-wrap items-center gap-x-2 border-t border-borda pt-2">
        <input aria-label={`Nova etapa de ${m.title}`} placeholder="Adicionar etapa" value={nova} onChange={(e) => setNova(e.target.value)} className="min-h-11 min-w-0 flex-1 basis-40 bg-transparent outline-none placeholder:text-suave" />
        {nova && <input type="date" aria-label="Prazo da etapa" value={prazo} onChange={(e) => setPrazo(e.target.value)} className="min-h-11 bg-transparent text-[15px] text-suave" />}
        <button type="submit" aria-label="Adicionar etapa" className="-mr-3 grid size-11 place-items-center rounded-lg text-destaque hover:bg-lateral"><Plus size={19} /></button>
      </form>
    </li>
  );
}

export function Metas({ rota }: { rota: string }) {
  const { itens: metas, carregando, erro } = useTabela<Meta>("goals");
  const { itens: etapas } = useTabela<Etapa>("goal_milestones", "position");
  const [edit, setEdit] = useState<Meta | "nova" | null>(null);
  const [falha, setFalha] = useState<string | null>(null);
  const alvo = rota.match(/^\/metas\/m\/([\w-]+)$/)?.[1];
  useEffect(() => { if (alvo && !carregando) document.getElementById(`meta-${alvo}`)?.scrollIntoView({ block: "start" }); }, [alvo, carregando]);
  const tentar = async (f: () => Promise<unknown>) => { try { setFalha(null); await f(); return true; } catch (e) { setFalha((e as Error).message); return false; } };
  const grupos = porHorizonte(metas), outras = metas.filter((m) => m.status !== "ativa").sort((a, b) => b.created_at.localeCompare(a.created_at));
  return (
    <div className="space-y-7">
      <h1 className="titulo">Metas</h1>
      <Botao onClick={() => setEdit("nova")}><Plus size={18} />Meta</Botao>
      {(erro || falha) && <Aviso>{erro ?? falha}</Aviso>}
      {carregando ? <p className="text-suave" role="status">Carregando…</p>
        : grupos.length === 0 && <Vazio>{metas.length ? "Nenhuma meta ativa agora." : "Nenhuma meta ainda. Comece por uma do trimestre e divida em etapas pequenas."}</Vazio>}
      {grupos.map(({ horizonte, metas: ms }) => (
        <section key={horizonte}>
          <h2 className="secao mb-3">{HORIZONTE[horizonte]}</h2>
          <ul className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2">
            {ms.map((m) => <ItemMeta key={m.id} meta={m} etapas={etapas} destacada={m.id === alvo} aoEditar={() => setEdit(m)} tentar={tentar} />)}
          </ul>
        </section>
      ))}
      {outras.length > 0 && (
        <section>
          <h2 className="secao mb-2">Concluídas e pausadas</h2>
          <ul className="divide-y divide-borda rounded-xl border border-borda bg-cartao">
            {outras.map((m) => {
              const p = progressoMeta(m, etapas);
              return (
                <li key={m.id} id={`meta-${m.id}`}><button onClick={() => setEdit(m)} className="flex min-h-13 w-full items-center gap-4 px-4 py-2 text-left hover:bg-lateral/60">
                  <span className="min-w-0 flex-1">{m.title}</span>
                  {p.total > 0 && <span className="shrink-0 text-sm tabular-nums text-suave">{p.feitas} de {p.total} etapas</span>}
                  <span className={`shrink-0 text-sm ${m.status === "concluida" ? "font-semibold text-ok" : "text-suave"}`}>{STATUS_META[m.status]}</span></button></li>
              );
            })}
          </ul>
        </section>
      )}
      {edit && <FormMeta meta={edit === "nova" ? undefined : edit} aoFechar={() => setEdit(null)} />}
    </div>
  );
}
