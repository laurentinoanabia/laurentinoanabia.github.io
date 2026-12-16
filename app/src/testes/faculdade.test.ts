import { describe, expect, it } from "vitest";
import { disciplinasDoPortfolio, fmtHoras, fmtNota, mediaDa, porSemestre } from "../modulos/faculdade/faculdade-logica";
import type { Avaliacao, Disciplina } from "../lib/tipos";

const av = (p: Partial<Avaliacao>): Avaliacao => ({ id: "a", subject_id: "d", title: "P", kind: "prova", date: null, weight: null,
  grade: null, max_grade: 10, notes: null, created_at: "", ...p });

describe("média", () => {
  it("não existe sem nota lançada", () => { expect(mediaDa([av({}), av({ weight: 2 })])).toBeNull(); });
  it("é simples sem pesos e ignora avaliações sem nota", () => {
    expect(mediaDa([av({ grade: 6 }), av({ grade: 8 }), av({})])).toBe(7);
  });
  it("é ponderada quando há peso e converte para 0–10", () => {
    expect(mediaDa([av({ grade: 5, weight: 1 }), av({ grade: 20, max_grade: 25, weight: 3 })])).toBeCloseTo((5 + 8 * 3) / 4);
  });
  it("formata em português", () => { expect(fmtNota(7.25)).toBe("7,25"); expect(fmtNota(null)).toBe("—"); });
  it("formata horas", () => { expect(fmtHoras(45)).toBe("45 min"); expect(fmtHoras(120)).toBe("2 h"); expect(fmtHoras(95)).toBe("1 h 35 min"); });
});

describe("importação do portfólio", () => {
  const json = { registros: [
    { id: "disciplinas/microeconomia", entidade: "disciplinas", nome: "Microeconomia", codigo: "PSAE00265", semestre: "semestres/2026-1",
      carga_horaria: 60, status: "concluído", pagina: "/portfolio/formacao/disciplinas/microeconomia/" },
    { id: "disciplinas/macro", entidade: "disciplinas", nome: "Macroeconomia", semestre: "semestres/2026-2", status: "em andamento" },
    { id: "projetos/x", entidade: "projetos", nome: "Não é disciplina" },
  ] };
  it("traz só disciplinas, com semestre, status e link, sem inventar professor ou nota", () => {
    const ds = disciplinasDoPortfolio(json, "https://laurentinoanabia.github.io");
    expect(ds).toHaveLength(2);
    expect(ds[0]).toMatchObject({ name: "Microeconomia", code: "PSAE00265", semester: "2026.1", status: "concluida", workload_hours: 60,
      url: "https://laurentinoanabia.github.io/portfolio/formacao/disciplinas/microeconomia/", legacy_id: "disciplinas/microeconomia" });
    expect(ds[1]).toMatchObject({ semester: "2026.2", status: "em_andamento", code: null });
    expect(Object.keys(ds[0])).not.toContain("professor");
    expect(Object.keys(ds[0])).not.toContain("final_grade");
  });
});

describe("semestres", () => {
  it("ordena do mais recente e deixa 'sem semestre' por último", () => {
    const d = (name: string, semester: string | null) => ({ name, semester } as Disciplina);
    expect(porSemestre([d("A", "2026.1"), d("B", null), d("C", "2026.2")]).map((g) => g.semestre)).toEqual(["2026.2", "2026.1", "Sem semestre"]);
  });
});
