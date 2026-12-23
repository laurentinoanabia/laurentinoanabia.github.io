import { useEffect, useState, type FormEvent } from "react";
import { Check, Repeat, ListChecks, Plus } from "lucide-react";
import { apagar, atualizar, criar, useTabela } from "../../lib/dados";
import { dataCurta, hojeISO } from "../../lib/datas";
import { PRIORIDADE, type Prioridade, type Subtarefa, type Tarefa } from "../../lib/tipos";
import { recado } from "../../componentes/Recado";
import { Aviso, Botao } from "../../componentes/ui";
import { Vazio } from "../../componentes/campos";
import { DetalheTarefa } from "./DetalheTarefa";
import { aberta, agrupar, filtrar, FILTROS, proximaOcorrencia, type Filtro } from "./tarefas-logica";

const COR_PRIORIDADE: Record<Prioridade, string> = {
  urgente: "bg-destaque text-sobre", alta: "bg-rose text-sobre-rose", media: "ring-1 ring-inset ring-borda text-suave", baixa: "text-suave",
};
export function SeloPrioridade({ p }: { p: Prioridade }) {
  return <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-[13px] font-semibold ${COR_PRIORIDADE[p]}`}>{PRIORIDADE[p]}</span>;
}

/** Concluir (ou reabrir) uma tarefa; se ela repete, cria a próxima com as subtarefas desmarcadas.
    Mostra o recado com "Desfazer", que devolve a tarefa como estava e apaga a próxima ocorrência criada. */
export async function alternarConclusao(t: Tarefa, subs: Subtarefa[]) {
  const antes = { status: t.status, completed_at: t.completed_at }; // guardado agora: `t` pode mudar depois
  const voltar = () => atualizar("tasks", t.id, antes);
  if (!aberta(t)) {
    await atualizar("tasks", t.id, { status: "nao_iniciada", completed_at: null });
    recado("Tarefa reaberta", voltar);
    return;
  }
  await atualizar("tasks", t.id, { status: "concluida", completed_at: new Date().toISOString() });
  const prox = proximaOcorrencia(t);
  let nova: Tarefa | null = null;
  if (prox) {
    nova = await criar<Tarefa>("tasks", prox);
    for (const s of subs.filter((s) => s.task_id === t.id)) {
      await criar("subtasks", { task_id: nova.id, title: s.title, position: s.position });
    }
  }
  recado(prox ? "Concluída; a próxima já está na lista" : "Tarefa concluída", async () => {
    if (nova) await apagar("tasks", nova.id);
    await voltar();
  });
}

export function Tarefas({ abrir }: { abrir?: string }) {
  const { itens: tarefas, carregando, erro } = useTabela<Tarefa>("tasks");
  const { itens: subs } = useTabela<Subtarefa>("subtasks", "position");
  const [filtro, setFiltro] = useState<Filtro>("abertas");
  const [aberto, setAberto] = useState<string | null>(abrir ?? null);
  useEffect(() => setAberto(abrir ?? null), [abrir]);
  // Fechar uma tarefa aberta por link (busca, Visão geral) volta para a lista.
  const fechar = () => { setAberto(null); if (abrir) location.hash = "#/planejamento"; };
  const [titulo, setTitulo] = useState("");
  const [prazo, setPrazo] = useState("");
  const [prioridade, setPrioridade] = useState<Prioridade>("media");
  const [falha, setFalha] = useState<string | null>(null);
  const hoje = hojeISO();

  async function tentar(f: () => Promise<unknown>) {
    try { setFalha(null); await f(); } catch (e) { setFalha((e as Error).message); }
  }

  async function adicionar(e: FormEvent) {
    e.preventDefault();
    if (!titulo.trim()) return;
    await tentar(() => criar("tasks", { title: titulo.trim(), due_date: prazo || null, priority: prioridade }));
    setTitulo("");
  }

  const grupos = agrupar(filtrar(tarefas, filtro, hoje), hoje);
  const atual = tarefas.find((t) => t.id === aberto) ?? null;

  return (
    <div className="space-y-5">
      <form onSubmit={adicionar} className="flex flex-col gap-2 rounded-xl border border-borda bg-cartao p-3 sm:flex-row sm:items-center">
        <input aria-label="Nova tarefa" placeholder="Nova tarefa…" value={titulo} onChange={(e) => setTitulo(e.target.value)}
               className="min-h-11 flex-1 rounded-lg bg-transparent px-2 text-[15px] outline-none placeholder:text-suave" />
        <div className="flex gap-2">
          <input type="date" aria-label="Prazo" value={prazo} onChange={(e) => setPrazo(e.target.value)}
                 className="min-h-11 rounded-lg border border-borda bg-fundo px-2 text-sm" />
          <select aria-label="Prioridade" value={prioridade} onChange={(e) => setPrioridade(e.target.value as Prioridade)}
                  className="min-h-11 rounded-lg border border-borda bg-fundo px-2 text-sm">
            {Object.entries(PRIORIDADE).map(([v, n]) => <option key={v} value={v}>{n}</option>)}
          </select>
          <Botao type="submit" aria-label="Adicionar tarefa"><Plus size={18} /><span className="hidden sm:inline">Adicionar</span></Botao>
        </div>
      </form>

      <div role="tablist" aria-label="Filtro" className="flex flex-wrap gap-2">
        {FILTROS.map((f) => (
          <button key={f.valor} role="tab" aria-selected={filtro === f.valor} onClick={() => setFiltro(f.valor)}
                  className={`min-h-10 rounded-full border px-4 text-sm ${filtro === f.valor
                    ? "border-destaque bg-destaque font-semibold text-sobre" : "border-borda text-suave hover:text-texto"}`}>{f.nome}</button>
        ))}
      </div>

      {(erro || falha) && <Aviso>{erro ?? falha}</Aviso>}
      {carregando ? <p className="text-sm text-suave" role="status">Carregando…</p>
        : grupos.length === 0 ? <Vazio>{tarefas.length ? "Nenhuma tarefa neste filtro." : "Nenhuma tarefa ainda. Escreva a primeira no campo acima."}</Vazio>
        : grupos.map((g) => (
          <section key={g.nome}>
            <h3 className={`mb-2 text-sm font-semibold ${g.nome === "Atrasadas" ? "text-erro" : "text-suave"}`}>{g.nome} · {g.tarefas.length}</h3>
            <ul className="divide-y divide-borda overflow-hidden rounded-xl border border-borda bg-cartao">
              {g.tarefas.map((t) => {
                const s = subs.filter((x) => x.task_id === t.id);
                const feita = !aberta(t);
                return (
                  <li key={t.id} className="flex items-center gap-1 pr-3">
                    <button onClick={() => tentar(() => alternarConclusao(t, subs))}
                            aria-label={feita ? `Reabrir ${t.title}` : `Concluir ${t.title}`}
                            className="grid size-12 shrink-0 place-items-center">
                      <span className={`grid size-5 place-items-center rounded-full border-[1.6px] ${feita ? "border-destaque bg-destaque text-sobre" : "border-contorno"}`}>
                        {feita && <Check size={13} strokeWidth={3} />}
                      </span>
                    </button>
                    <button onClick={() => setAberto(t.id)} className="flex min-h-12 min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-1 py-2 text-left">
                      <span className={`min-w-0 flex-1 basis-48 text-[15px] ${feita ? "text-suave line-through" : ""}`}>{t.title}</span>
                      <span className="flex items-center gap-2 text-xs text-suave">
                        {s.length > 0 && <span className="inline-flex items-center gap-1"><ListChecks size={14} />{s.filter((x) => x.done).length}/{s.length}</span>}
                        {t.recurrence && <Repeat size={14} aria-label="Repete" />}
                        {t.status === "em_andamento" && <span className="text-destaque">Em andamento</span>}
                        {t.status === "adiada" && <span>Adiada</span>}
                        {t.due_date && <span className={aberta(t) && t.due_date < hoje ? "font-medium text-erro" : ""}>{dataCurta(t.due_date, hoje)}</span>}
                        <SeloPrioridade p={t.priority} />
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      {atual && (
        <DetalheTarefa tarefa={atual} subtarefas={subs.filter((s) => s.task_id === atual.id)} aoFechar={fechar}
                       aoApagar={async () => { await tentar(() => apagar("tasks", atual.id)); fechar(); }} />
      )}
    </div>
  );
}
