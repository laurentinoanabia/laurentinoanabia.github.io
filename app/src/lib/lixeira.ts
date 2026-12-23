import { recado } from "../componentes/Recado";
import { apagar, apagarOnde, atualizar, criarVarias, lerOnde, notificar } from "./dados";

/* Apagar com "Desfazer". O banco apaga junto o que depende do registro (FILHOS) e solta o que só apontava para ele
   (VINCULOS). Por isso tudo é lido do banco antes; se essa leitura falhar, nada é apagado. */
type Linha = { id: string } & Record<string, unknown>;
const FILHOS: Record<string, [string, string][]> = {
  tasks: [["subtasks", "task_id"]],
  habits: [["habit_logs", "habit_id"]],
  academic_subjects: [["academic_assessments", "subject_id"]],
  projects: [["project_tasks", "project_id"]],
  goals: [["goal_milestones", "goal_id"]],
  knowledge_notes: [["knowledge_note_tags", "note_id"]],
  opportunities: [["opportunity_steps", "opportunity_id"]],
};
const SEM_ID: Record<string, string> = { knowledge_note_tags: "tag_id" }; // chave composta: a leitura ordena por esta coluna
const VINCULOS: Record<string, [string, string][]> = {
  academic_subjects: [["tasks", "subject_id"], ["events", "subject_id"], ["study_sessions", "subject_id"], ["knowledge_notes", "subject_id"]],
  projects: [["tasks", "project_id"], ["events", "project_id"], ["study_sessions", "project_id"], ["knowledge_notes", "project_id"]],
  courses: [["certificates", "course_id"]],
};

export async function apagarComVolta(tabela: string, id: string, texto: string): Promise<void> {
  const ler = (l: [string, string][] = []) => Promise.all(l.map(async ([t, c]) => ({ t, c, linhas: await lerOnde<Linha>(t, c, id, SEM_ID[t]) })));
  const [principal, filhos, vinculos] = await Promise.all([lerOnde<Linha>(tabela, "id", id), ler(FILHOS[tabela]), ler(VINCULOS[tabela])]);
  if (!principal.length) throw new Error("Este registro não existe mais.");
  await apagar(tabela, id);
  if (__PREVIA__) { // no banco, a cascata faz isso
    for (const f of filhos) await apagarOnde(f.t, { [f.c]: id });
    for (const v of vinculos) for (const l of v.linhas) await atualizar(v.t, l.id, { [v.c]: null });
  }
  const avisarLigadas = () => [...filhos, ...vinculos].forEach((x) => notificar(x.t));
  avisarLigadas();
  recado(texto, async () => {
    await criarVarias(tabela, principal);
    for (const f of filhos) await criarVarias(f.t, f.linhas);
    for (const v of vinculos) for (const l of v.linhas) await atualizar(v.t, l.id, { [v.c]: id });
    avisarLigadas();
  });
}
