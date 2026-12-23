// Dados de exemplo SÓ para a prévia local sem banco (npm run dev com VITE_PREVIA=1). Não entram no build.
import { semearPrevia } from "./lib/dados";
import { hojeISO, somarDias } from "./lib/datas";

export function semear() {
  const h = hojeISO(), id = () => crypto.randomUUID(), c = new Date().toISOString();
  const tarefas = [
    { title: "Exemplo: revisar lista de exercícios", due_date: somarDias(h, -1), priority: "alta" },
    { title: "Exemplo: ler capítulo 3", due_date: h, priority: "media", recurrence: "FREQ=WEEKLY" },
    { title: "Exemplo: enviar relatório", due_date: h, priority: "urgente", status: "em_andamento" },
    { title: "Exemplo: organizar arquivos", due_date: somarDias(h, 3), priority: "baixa" },
    { title: "Exemplo: pensar no tema do projeto", priority: "media" },
  ].map((t) => ({ id: id(), description: null, status: "nao_iniciada", due_date: null, due_time: null, recurrence: null,
                  project_id: null, subject_id: null, completed_at: null, created_at: c, updated_at: c, ...t }));
  semearPrevia("tasks", tarefas);
  semearPrevia("subtasks", [0, 1, 2].map((i) => ({ id: id(), task_id: tarefas[2].id, title: `Exemplo: parte ${i + 1}`, done: i === 0, position: i, created_at: c })));
  // Concluídas nas últimas semanas, para o gráfico da página Hoje ter o que mostrar na prévia.
  [3, 5, 2, 6, 4, 7, 5].forEach((q, s) => { for (let i = 0; i < q; i++) tarefas.push({ ...tarefas[4], id: id(), title: `Exemplo: concluída ${s}.${i}`,
    status: "concluida", completed_at: new Date(somarDias(h, -7 * (s + 1)) + "T12:00").toISOString() as never }); });
  const criarNotas: Record<string, unknown>[] = ["Exemplo: tema para o seminário", "Exemplo: curso de SQL para olhar"].map((title) => ({ id: id(), title, body: null, url: null,
    kind: "nota", favorite: false, project_id: null, subject_id: null, legacy_id: null, created_at: c }));
  semearPrevia("knowledge_notes", criarNotas as never);
  const proj = [
    { title: "Exemplo: boletim do setor", summary: "Publicar a análise do trimestre em equipe.", category: "profissionais", status: "em_andamento", ended_on: somarDias(h, 18), favorite: true },
    { title: "Exemplo: painel em Power BI", summary: null, category: "programacao", status: "em_andamento", ended_on: null, favorite: false },
    { title: "Exemplo: artigo de iniciação", summary: "Escolher tema e orientação.", category: "pesquisa", status: "ideia", ended_on: null, favorite: false },
  ].map((p) => ({ id: id(), started_on: somarDias(h, -20), url: null, legacy_id: null, created_at: c, ...p }));
  semearPrevia("projects", proj);
  [2, 3, 8, 9, 10].forEach((i, k) => Object.assign(tarefas[i], { project_id: proj[k === 1 ? 1 : 0].id }));
  const etq = ["leitura", "sql"].map((name) => ({ id: id(), name, created_at: c }));
  semearPrevia("knowledge_tags", etq);
  const n0 = { url: null, kind: "nota", favorite: false, project_id: null, subject_id: null, legacy_id: null, created_at: c };
  const comEtiqueta = { ...n0, id: id(), title: "Exemplo: resumo do capítulo 2", body: "Oferta e demanda agregadas no curto prazo.", favorite: true };
  criarNotas.push(comEtiqueta, { ...n0, id: id(), title: "Exemplo: fontes do boletim", body: "Relatórios trimestrais e teleconferências.", project_id: proj[0].id });
  semearPrevia("knowledge_note_tags", [{ note_id: comEtiqueta.id, tag_id: etq[0].id, created_at: c }] as never);
  const metas = [
    { title: "Exemplo: aprender SQL do zero", horizon: "trimestral", period_end: somarDias(h, 40), description: "Uma hora por dia, com exercício." },
    { title: "Exemplo: ler 12 livros", horizon: "anual", period_end: somarDias(h, 200), description: null },
  ].map((m) => ({ id: id(), period_start: somarDias(h, -30), status: "ativa", created_at: c, ...m }));
  semearPrevia("goals", metas);
  semearPrevia("goal_milestones", ["Exemplo: consultas básicas", "Exemplo: junções", "Exemplo: agregações", "Exemplo: projeto final"].map((title, position) => ({
    id: id(), goal_id: metas[0].id, title, due_date: position === 2 ? somarDias(h, 6) : null, done: position < 2, position, created_at: c })));
  const mes = (n: number, dia: string) => { const [a, m] = h.split("-").map(Number); return `${new Date(Date.UTC(a, m - 1 - n, 1)).toISOString().slice(0, 7)}-${dia}`; };
  const lanc = (date: string, kind: string, amount: number, category: string | null, description: string, recurrence: string | null = null) => ({ id: id(), date, kind, amount, category, description: `Exemplo: ${description}`, recurrence, notes: null, created_at: c });
  semearPrevia("transactions", [1, 2, 3, 4, 5].flatMap((n) => [lanc(mes(n, "05"), "receita", 1200, "Bolsa", "bolsa", "FREQ=MONTHLY"), lanc(mes(n, "10"), "despesa", 49.9, "Assinaturas", "streaming", "FREQ=MONTHLY"),
    lanc(mes(n, "12"), "despesa", 310 + n * 47, "Alimentação", "mercado"), lanc(mes(n, "18"), "despesa", 120 + n * 15, "Transporte", "transporte")]).concat([
    lanc(mes(0, "05"), "receita", 1200, "Bolsa", "bolsa", "FREQ=MONTHLY"), lanc(mes(0, "08"), "despesa", 342.75, "Alimentação", "mercado"), lanc(mes(0, "12"), "despesa", 186.4, "Lazer", "show"),
    lanc(mes(0, "15"), "despesa", 98, "Transporte", "transporte"), lanc(mes(0, "19"), "despesa", 64.5, "Educação", "livro usado"), lanc(mes(0, "21"), "receita", 150, "Renda extra", "aula particular")]));
  semearPrevia("budgets", ([["Alimentação", 450], ["Lazer", 150], ["Transporte", 160]] as const).map(([category, amount]) => ({ id: id(), month: mes(0, "01"), category, amount, created_at: c })));
  const v0 = { url: null, notes: null, created_at: c };
  const op = [
    { title: "Exemplo: estágio em análise de dados", organization: "Exemplo S.A.", kind: "estagio", status: "em_processo", deadline: somarDias(h, -12), applied_on: somarDias(h, -15), location: "Remoto" },
    { title: "Exemplo: programa de férias", organization: "Banco Exemplo", kind: "trainee", status: "interesse", deadline: somarDias(h, 5), applied_on: null, location: "São Paulo" },
    { title: "Exemplo: bolsa de pesquisa", organization: "UFPB", kind: "bolsa", status: "inscrita", deadline: null, applied_on: somarDias(h, -3), location: null },
    { title: "Exemplo: monitoria", organization: "UFPB", kind: "outro", status: "aprovada", deadline: null, applied_on: somarDias(h, -60), location: null },
  ].map((o) => ({ id: id(), ...v0, ...o }));
  semearPrevia("opportunities", op);
  semearPrevia("opportunity_steps", ([["Exemplo: teste on-line", -6, null, true], ["Exemplo: entrevista", 1, "15:00", false], ["Exemplo: resposta final", null, null, false]] as const).map(([title, d, time, done], position) =>
    ({ id: id(), opportunity_id: op[0].id, title, date: d === null ? null : somarDias(h, d), time, done, position, created_at: c })));
  const cur = [
    { title: "Exemplo: SQL para análise de dados", provider: "Plataforma Exemplo", status: "em_andamento", units_done: 18, units_total: 40, workload_hours: 30, started_on: somarDias(h, -25), finished_on: null },
    { title: "Exemplo: Excel intermediário", provider: "Escola Exemplo", status: "concluido", units_done: 20, units_total: 20, workload_hours: 20, started_on: null, finished_on: somarDias(h, -50) },
    { title: "Exemplo: Python e Pandas", provider: null, status: "planejado", units_done: 0, units_total: null, workload_hours: null, started_on: null, finished_on: null },
  ].map((x) => ({ id: id(), ...v0, ...x }));
  semearPrevia("courses", cur);
  semearPrevia("certificates", [{ course_id: cur[1].id, title: "Exemplo: Excel intermediário", issuer: "Escola Exemplo", issued_on: somarDias(h, -48), expires_on: null, workload_hours: 20 },
    { course_id: null, title: "Exemplo: inglês", issuer: "Exemplo", issued_on: somarDias(h, -700), expires_on: somarDias(h, 30), workload_hours: null }].map((x) => ({ id: id(), ...v0, ...x })));
  semearPrevia("readings", [{ title: "Exemplo: história do pensamento econômico", author: "Exemplo", kind: "livro", status: "lendo", page: 120, pages: 300, finished_on: null },
    { title: "Exemplo: relatório de inflação", author: null, kind: "relatorio", status: "quero_ler", page: 0, pages: 90, finished_on: null }].map((x) => ({ id: id(), ...v0, ...x })));
  const ev = (d: string, hi: string, hf: string, title: string) =>
    ({ id: id(), title, starts_at: new Date(`${d}T${hi}`).toISOString(), ends_at: new Date(`${d}T${hf}`).toISOString(),
       all_day: false, location: null, notes: null, recurrence: null, subject_id: null, project_id: null, created_at: c });
  semearPrevia("events", [{ ...ev(somarDias(h, -14), "16:00", "17:30", "Exemplo: inglês"), recurrence: "FREQ=WEEKLY;BYDAY=TU,TH" },
                          ev(h, "10:00", "12:00", "Exemplo: aula"), ev(somarDias(h, 2), "14:00", "15:00", "Exemplo: reunião"),
                          ev(somarDias(h, 6), "09:00", "10:00", "Exemplo: monitoria")]);
  const hab = [{ id: id(), name: "Exemplo: ler 20 minutos", frequency: "diaria", target_per_period: 1, active: true, created_at: c },
               { id: id(), name: "Exemplo: academia", frequency: "semanal", target_per_period: 3, active: true, created_at: c }];
  semearPrevia("habits", hab);
  semearPrevia("habit_logs", [0, 1, 2, 4].map((n) => ({ id: id(), habit_id: hab[0].id, date: somarDias(h, -n), count: 1 }))
    .concat([1, 3].map((n) => ({ id: id(), habit_id: hab[1].id, date: somarDias(h, -n), count: 1 }))));

  const disc = [
    { name: "Exemplo: Macroeconomia I", semester: "2026.2", status: "em_andamento", professor: "Exemplo", schedule: "ter e qui, 8h–10h" },
    { name: "Exemplo: Estatística II", semester: "2026.2", status: "em_andamento", professor: null, schedule: null },
  ].map((d) => ({ id: id(), kind: "disciplina", code: null, institution: "UFPB", workload_hours: 60, final_grade: null, url: null,
                  legacy_id: null, created_at: c, ...d }));
  semearPrevia("academic_subjects", disc);
  Object.assign(tarefas[0], { subject_id: disc[1].id }); Object.assign(tarefas[1], { subject_id: disc[0].id });
  semearPrevia("academic_assessments", [
    { title: "1ª prova", grade: 7.5, weight: 1, date: somarDias(h, -20) }, { title: "Trabalho", grade: 9, weight: 1, date: somarDias(h, -6) },
    { title: "2ª prova", grade: null, weight: 2, date: somarDias(h, 5) },
  ].map((a) => ({ id: id(), subject_id: disc[0].id, kind: "prova", max_grade: 10, notes: null, created_at: c, ...a })));
  semearPrevia("study_sessions", [[0, 90], [1, 45], [0, 60], [1, 120], [0, 75], [0, 90], [1, 60], [0, 150], [0, 45], [1, 180], [0, 90], [0, 60]].map(([i, m], k) => [i, m, k < 3 ? k : k * 4]).map(([i, m, n]) => ({ id: id(), subject_id: disc[i].id, project_id: null,
    started_at: new Date(somarDias(h, -n) + "T12:00").toISOString(), minutes: m, notes: null, created_at: c })));
}
