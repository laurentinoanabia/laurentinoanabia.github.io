import { useEffect, useState, type FormEvent } from "react";
import { Trash2, X } from "lucide-react";
import { apagar, atualizar, criar } from "../../lib/dados";
import { OPCOES_RECORRENCIA } from "../../lib/recorrencia";
import { PRIORIDADE, STATUS, type Prioridade, type Status, type Subtarefa, type Tarefa } from "../../lib/tipos";
import { Aviso, Botao, Campo } from "../../componentes/ui";
import { Painel, Selecao, Texto } from "../../componentes/campos";

export function DetalheTarefa({ tarefa, subtarefas, aoFechar, aoApagar }:
  { tarefa: Tarefa; subtarefas: Subtarefa[]; aoFechar: () => void; aoApagar: () => void }) {
  const [f, setF] = useState(tarefa);
  const [nova, setNova] = useState("");
  const [msg, setMsg] = useState<{ tipo: "ok" | "erro"; texto: string } | null>(null);
  const [confirmar, setConfirmar] = useState(false);
  useEffect(() => setF(tarefa), [tarefa]);

  async function tentar(fn: () => Promise<unknown>, ok?: string) {
    try { await fn(); setMsg(ok ? { tipo: "ok", texto: ok } : null); } catch (e) { setMsg({ tipo: "erro", texto: (e as Error).message }); }
  }

  async function salvar(e: FormEvent) {
    e.preventDefault();
    if (!f.title.trim()) { setMsg({ tipo: "erro", texto: "A tarefa precisa de um título." }); return; }
    const concluida = f.status === "concluida";
    await tentar(() => atualizar("tasks", tarefa.id, {
      title: f.title.trim(), description: f.description?.trim() || null, status: f.status, priority: f.priority,
      due_date: f.due_date || null, due_time: f.due_time || null, recurrence: f.recurrence || null,
      completed_at: concluida ? (tarefa.completed_at ?? new Date().toISOString()) : null,
    }), "Tarefa salva.");
  }

  async function adicionarSub(e: FormEvent) {
    e.preventDefault();
    if (!nova.trim()) return;
    await tentar(() => criar("subtasks", { task_id: tarefa.id, title: nova.trim(), position: subtarefas.length }));
    setNova("");
  }

  return (
    <Painel titulo="Tarefa" aoFechar={aoFechar}>
      <form onSubmit={salvar} className="space-y-4">
        <Campo rotulo="Título" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} required />
        <div className="grid grid-cols-2 gap-3">
          <Selecao rotulo="Status" value={f.status} onChange={(e) => setF({ ...f, status: e.target.value as Status })}>
            {Object.entries(STATUS).map(([v, n]) => <option key={v} value={v}>{n}</option>)}
          </Selecao>
          <Selecao rotulo="Prioridade" value={f.priority} onChange={(e) => setF({ ...f, priority: e.target.value as Prioridade })}>
            {Object.entries(PRIORIDADE).map(([v, n]) => <option key={v} value={v}>{n}</option>)}
          </Selecao>
          <Campo rotulo="Prazo" type="date" value={f.due_date ?? ""} onChange={(e) => setF({ ...f, due_date: e.target.value || null })} />
          <Campo rotulo="Horário" type="time" value={f.due_time?.slice(0, 5) ?? ""} onChange={(e) => setF({ ...f, due_time: e.target.value || null })} />
        </div>
        <Selecao rotulo="Repetição" value={f.recurrence ?? ""} onChange={(e) => setF({ ...f, recurrence: e.target.value || null })}>
          {OPCOES_RECORRENCIA.map((o) => <option key={o.valor} value={o.valor}>{o.nome}</option>)}
        </Selecao>
        {f.recurrence && !f.due_date && <Aviso tipo="info">Para repetir, a tarefa precisa de um prazo.</Aviso>}
        <Texto rotulo="Descrição" value={f.description ?? ""} onChange={(e) => setF({ ...f, description: e.target.value })} />
        <div className="flex items-center gap-3">
          <Botao type="submit">Salvar</Botao>
          {msg && <Aviso tipo={msg.tipo}>{msg.texto}</Aviso>}
        </div>
      </form>

      <section className="mt-8 border-t border-borda pt-6">
        <h3 className="mb-3 text-sm font-semibold">Subtarefas</h3>
        <ul className="space-y-1">
          {subtarefas.map((s) => (
            <li key={s.id} className="flex items-center gap-2">
              <label className="flex min-h-11 flex-1 items-center gap-3">
                <input type="checkbox" checked={s.done} className="size-5 accent-[var(--color-destaque)]"
                       onChange={() => tentar(() => atualizar("subtasks", s.id, { done: !s.done }))} />
                <span className={s.done ? "text-suave line-through" : ""}>{s.title}</span>
              </label>
              <button aria-label={`Apagar subtarefa ${s.title}`} onClick={() => tentar(() => apagar("subtasks", s.id))}
                      className="grid size-11 place-items-center rounded-lg text-suave hover:bg-lateral"><X size={16} /></button>
            </li>
          ))}
        </ul>
        <form onSubmit={adicionarSub} className="mt-2 flex gap-2">
          <input aria-label="Nova subtarefa" placeholder="Nova subtarefa…" value={nova} onChange={(e) => setNova(e.target.value)}
                 className="min-h-11 flex-1 rounded-lg border border-borda bg-fundo px-3 text-[15px] outline-none focus:border-destaque" />
          <Botao type="submit" variante="secundario">Adicionar</Botao>
        </form>
      </section>

      <section className="mt-8 border-t border-borda pt-6">
        {confirmar ? (
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-sm">Apagar esta tarefa e as subtarefas? Não dá para desfazer.</span>
            <Botao variante="perigo" onClick={aoApagar}>Apagar</Botao>
            <Botao variante="secundario" onClick={() => setConfirmar(false)}>Cancelar</Botao>
          </div>
        ) : (
          <Botao variante="perigo" onClick={() => setConfirmar(true)}><Trash2 size={16} />Apagar tarefa</Botao>
        )}
      </section>
    </Painel>
  );
}
