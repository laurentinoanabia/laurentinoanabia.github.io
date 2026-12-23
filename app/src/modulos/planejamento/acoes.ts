import { recado } from "../../componentes/Recado";
import { apagar, atualizar, criar } from "../../lib/dados";
import type { Subtarefa, Tarefa } from "../../lib/tipos";
import { aberta, proximaOcorrencia } from "./tarefas-logica";

/** Conclui a tarefa (gravando junto os `campos` editados, se houver). Se ela repete, cria a próxima com as subtarefas
    desmarcadas. O "Desfazer" devolve a situação anterior e apaga a próxima ocorrência criada. */
export async function concluir(t: Tarefa, subs: Subtarefa[], todas: Tarefa[], campos: Partial<Tarefa> = {}) {
  const antes = { status: t.status, completed_at: t.completed_at }; // guardado agora: `t` pode mudar depois
  await atualizar("tasks", t.id, { ...campos, status: "concluida", completed_at: new Date().toISOString() });
  const prox = proximaOcorrencia({ ...t, ...campos }, todas);
  let nova: Tarefa | null = null;
  if (prox) {
    nova = await criar<Tarefa>("tasks", prox);
    for (const s of subs.filter((s) => s.task_id === t.id)) {
      await criar("subtasks", { task_id: nova.id, title: s.title, position: s.position });
    }
  }
  recado(prox ? "Concluída; a próxima já está na lista" : "Tarefa concluída", async () => {
    if (nova) await apagar("tasks", nova.id);
    await atualizar("tasks", t.id, antes);
  });
}

export async function alternarConclusao(t: Tarefa, subs: Subtarefa[], todas: Tarefa[]) {
  if (aberta(t)) return concluir(t, subs, todas);
  const antes = { status: t.status, completed_at: t.completed_at };
  await atualizar("tasks", t.id, { status: "nao_iniciada", completed_at: null });
  recado("Tarefa reaberta", () => atualizar("tasks", t.id, antes));
}
