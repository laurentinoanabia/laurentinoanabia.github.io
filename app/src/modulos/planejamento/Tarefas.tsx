import { useEffect, useState, type FormEvent } from "react";
import { Check, Repeat, ListChecks, Plus } from "lucide-react";
import { criar, useTabela } from "../../lib/dados";
import { dataCurta, hojeISO } from "../../lib/datas";
import { PRIORIDADE, type Disciplina, type Prioridade, type Projeto, type Subtarefa, type Tarefa } from "../../lib/tipos";
import { apagarComVolta } from "../../lib/lixeira";
import { Aviso, Botao } from "../../componentes/ui";
import { Escolha, Vazio } from "../../componentes/campos";
import { DetalheTarefa } from "./DetalheTarefa";
import { alternarConclusao } from "./acoes";
import { aberta, agrupar, filtrar, FILTROS, ORDENS, type Filtro, type Ordem } from "./tarefas-logica";

const COR_PRIORIDADE: Record<Prioridade, string> = {
  urgente: "bg-destaque text-sobre", alta: "bg-rose text-sobre-rose", media: "ring-1 ring-inset ring-borda text-suave", baixa: "text-suave",
};
export function SeloPrioridade({ p }: { p: Prioridade }) {
  return <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-[13px] font-semibold ${COR_PRIORIDADE[p]}`}>{PRIORIDADE[p]}</span>;
}

/** Linha de tarefa das listas (Tarefas e página do projeto): concluir à esquerda, abrir no resto. */
export function LinhaTarefa({ t, subs, hoje, rotulos, aoAlternar, aoAbrir }:
  { t: Tarefa; subs: Subtarefa[]; hoje: string; rotulos: (string | false | null | undefined)[]; aoAlternar: () => void; aoAbrir: () => void }) {
  const s = subs.filter((x) => x.task_id === t.id), feita = !aberta(t);
  return (
    <li className="flex items-center gap-1 pr-3">
      <button onClick={aoAlternar} aria-label={feita ? `Reabrir ${t.title}` : `Concluir ${t.title}`} className="grid size-12 shrink-0 place-items-center">
        <span className={`grid size-5 place-items-center rounded-full border-[1.6px] ${feita ? "border-destaque bg-destaque text-sobre" : "border-contorno"}`}>
          {feita && <Check size={13} strokeWidth={3} />}
        </span>
      </button>
      <button onClick={aoAbrir} className="flex min-h-12 min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-1 py-2 text-left">
        <span className={`min-w-0 flex-1 basis-48 text-[15px] ${feita ? "text-suave line-through" : ""}`}>{t.title}</span>
        <span className="flex min-w-0 flex-wrap items-center gap-2 text-[13px] text-suave">
          {s.length > 0 && <span className="inline-flex items-center gap-1"><ListChecks size={14} />{s.filter((x) => x.done).length}/{s.length}</span>}
          {t.recurrence && <Repeat size={14} aria-label="Repete" />}
          {t.status === "em_andamento" && <span className="text-destaque">Em andamento</span>}
          {rotulos.map((r, i) => r && <span key={i} className="max-w-40 truncate">{r}</span>)}
          {t.status === "adiada" && <span>Adiada</span>}
          {t.due_date && <span className={!feita && t.due_date < hoje ? "font-medium text-erro" : ""}>{dataCurta(t.due_date, hoje)}{t.due_time ? `, ${t.due_time.slice(0, 5)}` : ""}</span>}
          <SeloPrioridade p={t.priority} />
        </span>
      </button>
    </li>
  );
}

// Filtro e ordem continuam os mesmos ao sair e voltar para a tela, até fechar o app.
let lembrado = { filtro: "abertas" as Filtro, ordem: "prazo" as Ordem, disciplina: "", projeto: "", prioridade: "" };

export function Tarefas({ abrir }: { abrir?: string }) {
  const { itens: tarefas, carregando, erro } = useTabela<Tarefa>("tasks");
  const { itens: subs } = useTabela<Subtarefa>("subtasks", "position");
  const { itens: disciplinas } = useTabela<Disciplina>("academic_subjects", "name");
  const { itens: projetos } = useTabela<Projeto>("projects", "title");
  const [v, setV] = useState(lembrado);
  const ver = (m: Partial<typeof lembrado>) => { lembrado = { ...v, ...m }; setV(lembrado); };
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
    await tentar(() => criar("tasks", { title: titulo.trim(), due_date: prazo || null, priority: prioridade, project_id: v.projeto || null, subject_id: v.disciplina || null }));
    setTitulo("");
  }

  const nomeDisc = new Map(disciplinas.map((d) => [d.id, d.name]));
  const nomeProj = new Map(projetos.map((p) => [p.id, p.title]));
  const projComTarefa = projetos.filter((p) => p.id === v.projeto || tarefas.some((t) => t.project_id === p.id));
  // Só oferece as disciplinas que têm tarefa (a escolhida continua na lista mesmo se ficar vazia).
  const comTarefa = disciplinas.filter((d) => d.id === v.disciplina || tarefas.some((t) => t.subject_id === d.id));
  const visiveis = filtrar(tarefas, v.filtro, hoje).filter((t) => (!v.disciplina || t.subject_id === v.disciplina) && (!v.projeto || t.project_id === v.projeto) && (!v.prioridade || t.priority === v.prioridade));
  const grupos = agrupar(visiveis, hoje, v.ordem, v.ordem === "projeto" ? nomeProj : nomeDisc);
  const filtrado = v.disciplina || v.projeto || v.prioridade;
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

      <div role="tablist" aria-label="Filtro" className="flex flex-wrap gap-2 max-sm:-mx-5 max-sm:flex-nowrap max-sm:overflow-x-auto max-sm:px-5 max-sm:py-1">
        {FILTROS.map((f) => (
          <button key={f.valor} role="tab" aria-selected={v.filtro === f.valor} onClick={() => ver({ filtro: f.valor })}
                  className={`min-h-10 shrink-0 rounded-full border px-4 text-sm ${v.filtro === f.valor
                    ? "border-destaque bg-destaque font-semibold text-sobre" : "border-borda text-suave hover:text-texto"}`}>{f.nome}</button>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-2 max-sm:-mx-5 max-sm:flex-nowrap max-sm:overflow-x-auto max-sm:px-5 max-sm:py-1">
        <Escolha rotulo="Organizar por" valor={v.ordem} aoMudar={(x) => ver({ ordem: x as Ordem })}>
          {ORDENS.map((o) => <option key={o.valor} value={o.valor}>{o.nome}</option>)}
        </Escolha>
        <Escolha rotulo="Prioridade" valor={v.prioridade} aoMudar={(x) => ver({ prioridade: x })}>
          <option value="">Todas</option>
          {Object.entries(PRIORIDADE).map(([p, n]) => <option key={p} value={p}>{n}</option>)}
        </Escolha>
        {comTarefa.length > 0 && (
          <Escolha rotulo="Disciplina" valor={v.disciplina} aoMudar={(x) => ver({ disciplina: x })}>
            <option value="">Todas</option>
            {comTarefa.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
          </Escolha>
        )}
        {projComTarefa.length > 0 && (
          <Escolha rotulo="Projeto" valor={v.projeto} aoMudar={(x) => ver({ projeto: x })}>
            <option value="">Todos</option>
            {projComTarefa.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}
          </Escolha>
        )}
        {filtrado && <button onClick={() => ver({ prioridade: "", disciplina: "", projeto: "" })} className="min-h-11 shrink-0 px-2 text-sm font-semibold text-destaque hover:underline">Limpar filtros</button>}
      </div>

      {(erro || falha) && <Aviso>{erro ?? falha}</Aviso>}
      {carregando ? <p className="text-sm text-suave" role="status">Carregando…</p>
        : grupos.length === 0 ? <Vazio>{tarefas.length ? "Nenhuma tarefa neste filtro." : "Nenhuma tarefa ainda. Escreva a primeira no campo acima."}</Vazio>
        : grupos.map((g) => (
          <section key={g.nome}>
            <h3 className={`mb-2 text-sm font-semibold ${g.nome === "Atrasadas" ? "text-erro" : "text-suave"}`}>{g.nome} · {g.tarefas.length}</h3>
            <ul className="divide-y divide-borda overflow-hidden rounded-xl border border-borda bg-cartao">
              {g.tarefas.map((t) => <LinhaTarefa key={t.id} t={t} subs={subs} hoje={hoje}
                rotulos={[v.ordem !== "disciplina" && t.subject_id && nomeDisc.get(t.subject_id), v.ordem !== "projeto" && t.project_id && nomeProj.get(t.project_id)]}
                aoAlternar={() => tentar(() => alternarConclusao(t, subs, tarefas))} aoAbrir={() => setAberto(t.id)} />)}
            </ul>
          </section>
        ))}
      {atual && (
        <DetalheTarefa key={atual.id} tarefa={atual} subtarefas={subs.filter((s) => s.task_id === atual.id)} todas={tarefas} disciplinas={disciplinas} projetos={projetos} aoFechar={fechar}
                       aoApagar={() => tentar(async () => { await apagarComVolta("tasks", atual.id, "Tarefa apagada"); fechar(); })} />
      )}
    </div>
  );
}
