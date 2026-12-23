import { recado } from "../componentes/Recado";
import { apagar, atualizar, criarVarias, lerOnde, notificar } from "./dados";

/* Apagar com "Desfazer". O banco apaga junto o que depende do registro (FILHOS) e solta o que só apontava para ele
   (VINCULOS). Por isso tudo é lido do banco antes; se essa leitura falhar, nada é apagado. */
type Linha = { id: string } & Record<string, unknown>;
const FILHOS: Record<string, [string, string][]> = {
  tasks: [["subtasks", "task_id"]],
  habits: [["habit_logs", "habit_id"]],
  academic_subjects: [["academic_assessments", "subject_id"]],
};
const VINCULOS: Record<string, [string, string][]> = {
  academic_subjects: [["tasks", "subject_id"], ["events", "subject_id"], ["study_sessions", "subject_id"], ["knowledge_notes", "subject_id"]],
};

export async function apagarComVolta(tabela: string, id: string, texto: string): Promise<void> {
  const ler = (l: [string, string][] = []) => Promise.all(l.map(async ([t, c]) => ({ t, c, linhas: await lerOnde<Linha>(t, c, id) })));
  const [principal, filhos, vinculos] = await Promise.all([lerOnde<Linha>(tabela, "id", id), ler(FILHOS[tabela]), ler(VINCULOS[tabela])]);
  if (!principal.length) throw new Error("Este registro não existe mais.");
  await apagar(tabela, id);
  if (__PREVIA__) for (const f of filhos) for (const l of f.linhas) await apagar(f.t, l.id); // no banco, a cascata faz isso
  const avisarLigadas = () => [...filhos, ...vinculos].forEach((x) => notificar(x.t));
  avisarLigadas();
  recado(texto, async () => {
    await criarVarias(tabela, principal);
    for (const f of filhos) await criarVarias(f.t, f.linhas);
    for (const v of vinculos) for (const l of v.linhas) await atualizar(v.t, l.id, { [v.c]: id });
    avisarLigadas();
  });
}
