import { describe, expect, it } from "vitest";
import { executar, lerBackup, planejar, resumo, type BackupMeuAno, type Existentes } from "../lib/meuano";

const vazio: Existentes = { disciplinas: [], avaliacoes: [], eventos: [], habitos: [], registros: [], notas: [], empresas: [], notasEmpresa: [], metas: [], lancamentos: [], limites: [], leituras: [] };

const backup: BackupMeuAno = {
  versao: 1,
  agenda: [
    { id: "a1", titulo: "Prova de Exemplo", tipo: "prova", data: "2026-12-07", hora: "", local: "", notas: "", feito: true },
    { id: "a2", titulo: "Reunião", tipo: "compromisso", data: "2026-12-18", hora: "14:00", local: "Sala 1", notas: "levar slides", feito: false },
    { id: "a3", titulo: "Sem data", data: "" },
  ],
  faculdade: {
    periodoAtual: "p2", instituicao: "UFPB",
    periodos: [{ id: "p1", nome: "2026.1" }, { id: "p2", nome: "2026.2" }],
    disciplinas: [
      { id: "d1", periodoId: "p1", codigo: "X1", nome: "Disciplina Antiga", avaliacoes: [] },
      { id: "d2", periodoId: "p2", codigo: "X2", nome: "Disciplina Atual", professor: "Pessoa", cargaHoraria: 60, sala: "B12", faltas: 4,
        horarios: [{ dia: 3, ini: "08:00", fim: "10:00" }], materiais: "https://exemplo.org/pasta",
        avaliacoes: [{ id: "v1", nome: "U1", tipo: "prova", data: "2026-12-07", peso: 1, nota: "7,5" }, { id: "v2", nome: "U2", tipo: "estranho", data: "", nota: null }] },
      { id: "d3", periodoId: "p2", nome: "Trancada", trancada: true },
    ],
  },
  habitos: [{ id: "h1", nome: "Ler 20 minutos", metaSemanal: 5, registros: { "2026-12-14": true, "2026-12-15": true, "2026-12-16": false, "lixo": true } },
            { id: "h2", nome: "Água", metaSemanal: 7, registros: {} }],
  acoes: { empresas: [{ ticker: "SBSP3", empresa: "Sabesp", subsetor: "Saneamento" }],
           noticias: [{ id: "n1", ticker: "SBSP3", data: "2026-12-10", texto: "JCP anunciado", link: "https://ri.exemplo" }, { id: "n2", ticker: "", data: "2026-12-11", texto: "Notícia do setor" }] },
  listas: { livros: [{ titulo: "Torto Arado", sub: "Itamar Vieira Junior", status: "concluido", data: "2027-02-10" }, { titulo: "" }], filmes: [{}] },
  metas: [{ id: "m1", titulo: "Guardar dinheiro", tipo: "numerica", atual: 1.5, alvo: 3, unidade: "mil", prazo: "2027-12-31" },
          { id: "m2", titulo: "Curso", tipo: "etapas", etapas: [{ texto: "Módulo 1", feito: true }, { texto: "", feito: true }, { texto: "Módulo 2" }] },
          { id: "m3", titulo: "Viajar", tipo: "simples", concluida: true }, {}],
  objetivos: [{ id: "o1", trimestre: 2, titulo: "Metade do curso", metaId: "m2", feito: false }, { titulo: "sem trimestre" }], diario: [{}], financas: { caixinhas: [{}], limites: { Lazer: 400, Compras: 0 },
    lancamentos: [{ id: "l1", tipo: "despesa", valor: 50.5, descricao: "", categoria: "Lazer", mes: "2027-03" }, { id: "l2", tipo: "receita", valor: 700, descricao: "Bolsa", mes: "2027-03" }, {}] },
};

describe("importar Meu Ano", () => {
  it("reconhece o backup e recusa o que não é", () => {
    expect(lerBackup(JSON.stringify(backup)).tipo).toBe("meuano");
    expect(lerBackup(JSON.stringify({ versao: 1, sessoes: [], ficha: {} })).tipo).toBe("treino");
    expect(() => lerBackup("não é json")).toThrow(/JSON/);
    expect(() => lerBackup("[1,2]")).toThrow();
  });

  it("monta o plano sem inventar nada", () => {
    const p = planejar(backup, vazio);
    expect(resumo(p)).toEqual({ disciplinas: 3, disciplinasCompletadas: 0, avaliacoes: 2, materiais: 2, eventos: 2, habitos: 2, registrosHabito: 2, notasSala: 2, metas: 4, lancamentos: 2, limites: 1, leituras: 1 });
    const [antiga, atual, trancada] = p.disciplinas.map((d) => d.criar!);
    expect(antiga).toMatchObject({ semester: "2026.1", status: "concluida", final_grade: null, professor: null });
    expect(atual).toMatchObject({ semester: "2026.2", status: "em_andamento", schedule: "Qua 08:00–10:00", workload_hours: 60, institution: "UFPB" });
    expect(trancada).toMatchObject({ status: "trancada", code: null });
    expect(p.avaliacoes.map((a) => a.campos)).toEqual([
      { title: "U1", kind: "prova", date: "2026-12-07", weight: 1, grade: 7.5, max_grade: 10 },
      { title: "U2", kind: "outro", date: null, weight: null, grade: null, max_grade: null },
    ]);
    expect(p.materiais.map((m) => m.campos)).toEqual([
      { title: "Materiais (do Meu Ano)", url: "https://exemplo.org/pasta", kind: "link" },
      { title: "Anotações (do Meu Ano)", body: "Sala: B12\nFaltas registradas: 4 h", kind: "nota" },
    ]);
    const [prova, reuniao] = p.eventos;
    expect(prova).toMatchObject({ title: "Prova de Exemplo", all_day: true, legacy_id: "meuano:agenda:a1" });
    expect(String(prova.notes)).toContain("feito");
    expect(reuniao).toMatchObject({ all_day: false, location: "Sala 1", starts_at: new Date("2026-12-18T14:00").toISOString() });
    expect(p.habitos[0]).toMatchObject({ criar: { name: "Ler 20 minutos", frequency: "semanal", target_per_period: 5 }, datas: ["2026-12-14", "2026-12-15"] });
    expect(p.habitos[1].criar).toMatchObject({ frequency: "diaria", target_per_period: 1 });
    expect(p.empresas).toEqual([{ ticker: "SBSP3", existenteId: null, criar: { ticker: "SBSP3", name: "Sabesp", sector: "Setor Básico", subsector: "Saneamento" } }]);
    expect(p.notasEmpresa.map((n) => n.ticker)).toEqual(["SBSP3", null]);
    expect(p.soArquivo).toEqual([{ secao: "Finanças (caixinhas)", itens: 1 }, { secao: "Filmes e viagens", itens: 1 }, { secao: "Diário", itens: 1 }]);
  });

  it("leva os livros, e os deixa no arquivo enquanto a tabela não existe", () => {
    expect(planejar(backup, vazio).leituras).toEqual([{ title: "Torto Arado", author: "Itamar Vieira Junior", kind: "livro", status: "lido", finished_on: "2027-02-10", notes: null }]);
    const sem = planejar(backup, { ...vazio, leituras: null });
    expect(sem.leituras).toEqual([]);
    expect(sem.soArquivo).toContainEqual({ secao: "Livros, filmes e viagens", itens: 3 });
  });

  it("leva metas com etapas e objetivos do trimestre, sem repetir", () => {
    const m = planejar(backup, vazio).metas;
    expect(m.map((x) => [x.campos.title, x.campos.horizon, x.campos.status, x.campos.period_start, x.campos.period_end])).toEqual([
      ["Guardar dinheiro", "anual", "ativa", null, "2027-12-31"], ["Curso", "anual", "ativa", null, null],
      ["Viajar", "anual", "concluida", null, null], ["Metade do curso", "trimestral", "ativa", "2027-04-01", "2027-06-30"]]);
    expect(m[0].campos.description).toBe("No Meu Ano: 1,5 de 3 mil");
    expect(m[1].etapas).toEqual([{ title: "Módulo 1", done: true, position: 0 }, { title: "Módulo 2", done: false, position: 1 }]);
    expect(m[3].campos.description).toBe("Parte da meta: Curso");
    expect(planejar(backup, { ...vazio, metas: m.map((x) => x.campos as never) }).metas).toEqual([]);
  });

  it("usa a disciplina que já existe (do portfólio) e só completa campos vazios", () => {
    const ex: Existentes = { ...vazio, disciplinas: [{ id: "s1", name: "disciplina atual", code: null, semester: "2026.2", legacy_id: "disciplinas/x", professor: null, schedule: null, workload_hours: 60 }] };
    const d = planejar(backup, ex).disciplinas[1];
    expect(d).toMatchObject({ existenteId: "s1", criar: null, completar: { professor: "Pessoa", schedule: "Qua 08:00–10:00", code: "X2" } });
  });

  it("executa ligando os registros e, rodando de novo, não repete nada", async () => {
    const banco: Record<string, Record<string, unknown>[]> = {};
    const g = {
      criar: async <T extends { id: string }>(t: string, c: Record<string, unknown>) => {
        const l = { id: `${t}-${(banco[t] ??= []).length + 1}`, ...c }; banco[t].push(l); return l as unknown as T;
      },
      atualizar: async (t: string, id: string, c: Record<string, unknown>) => { Object.assign(banco[t].find((x) => x.id === id)!, c); },
    };
    await executar(planejar(backup, vazio), g);
    expect(banco.academic_assessments.every((a) => a.subject_id === "academic_subjects-2")).toBe(true);
    expect(banco.habit_logs.map((r) => r.habit_id)).toEqual(["habits-1", "habits-1"]);
    expect(banco.investment_notes.map((n) => n.company_id)).toEqual(["companies-1", null]);
    expect(banco.transactions.map((l) => [l.date, l.kind, l.amount, l.description])).toEqual([["2027-03-01", "despesa", 50.5, "Lazer"], ["2027-03-01", "receita", 700, "Bolsa"]]);
    expect(banco.goal_milestones.map((e) => e.goal_id)).toEqual(["goals-2", "goals-2"]);

    const ex: Existentes = {
      disciplinas: banco.academic_subjects as never, avaliacoes: banco.academic_assessments as never, eventos: banco.events as never,
      habitos: banco.habits as never, registros: banco.habit_logs as never, notas: banco.knowledge_notes as never,
      empresas: banco.companies as never, notasEmpresa: banco.investment_notes as never, metas: banco.goals as never, lancamentos: banco.transactions as never, limites: banco.budgets as never, leituras: banco.readings as never,
    };
    const r = resumo(planejar(backup, ex));
    expect(Object.values(r).every((v) => v === 0)).toBe(true);
  });
});
