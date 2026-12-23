import { describe, expect, it } from "vitest";
import type { Etapa, Meta, Nota, NotaEtiqueta, Projeto, Tarefa } from "../lib/tipos";
import { periodoDe, porHorizonte, prazoDaMeta, progressoMeta } from "../modulos/metas/metas-logica";
import { caixaDeEntrada, diferencaEtiquetas, filtrarNotas, lerEtiquetas, SEM_FILTRO } from "../modulos/notas/notas-logica";
import { agrupar } from "../modulos/planejamento/tarefas-logica";
import { porStatus, progresso } from "../modulos/projetos/projetos-logica";

const T = (x: Partial<Tarefa>) => ({ id: "t", title: "", status: "nao_iniciada", priority: "media", due_date: null, due_time: null, project_id: null, subject_id: null, created_at: "", updated_at: "", ...x }) as Tarefa;
const P = (x: Partial<Projeto>) => ({ id: "p", title: "", status: "em_andamento", ended_on: null, favorite: false, ...x }) as Projeto;
const M = (x: Partial<Meta>) => ({ id: "m", title: "", horizon: "anual", status: "ativa", period_end: null, created_at: "", ...x }) as Meta;
const N = (x: Partial<Nota>) => ({ id: "n", title: "", body: null, url: null, kind: "nota", favorite: false, project_id: null, subject_id: null, created_at: "", ...x }) as Nota;

describe("projetos", () => {
  it("progresso ignora canceladas e não inventa percentual sem tarefas", () => {
    const ts = [T({ project_id: "p", status: "concluida" }), T({ project_id: "p" }), T({ project_id: "p", status: "cancelada" }), T({ project_id: "x" })];
    expect(progresso(ts, "p")).toEqual({ feitas: 1, total: 2, pct: 50 });
    expect(progresso(ts, "vazio").pct).toBeNull();
  });
  it("lista em andamento primeiro, com favoritos no topo e depois o prazo", () => {
    const g = porStatus([P({ id: "1", status: "ideia" }), P({ id: "2" }), P({ id: "3", ended_on: "2027-01-01" }), P({ id: "4", favorite: true })]);
    expect(g.map((x) => [x.status, x.projetos.map((p) => p.id)])).toEqual([["em_andamento", ["4", "3", "2"]], ["ideia", ["1"]]]);
  });
  it("agrupa tarefas por projeto, com as soltas no fim", () => {
    const g = agrupar([T({}), T({ project_id: "b" }), T({ project_id: "a" })], "2026-12-23", "projeto", new Map([["a", "Alfa"], ["b", "Beta"]]));
    expect(g.map((x) => x.nome)).toEqual(["Alfa", "Beta", "Sem projeto"]);
  });
});

describe("metas", () => {
  it("sugere o período corrente de cada horizonte", () => {
    expect(periodoDe("semanal", "2026-12-23")).toEqual({ inicio: "2026-12-21", fim: "2026-12-27" });
    expect(periodoDe("mensal", "2028-02-10")).toEqual({ inicio: "2028-02-01", fim: "2028-02-29" });
    expect(periodoDe("trimestral", "2026-12-23")).toEqual({ inicio: "2026-10-01", fim: "2026-12-31" });
    expect(periodoDe("semestral", "2026-06-30")).toEqual({ inicio: "2026-01-01", fim: "2026-06-30" });
    expect(periodoDe("anual", "2026-06-30")).toEqual({ inicio: "2026-01-01", fim: "2026-12-31" });
  });
  it("agrupa só as ativas e calcula o progresso pelas etapas", () => {
    expect(porHorizonte([M({ id: "a" }), M({ id: "b", horizon: "mensal" }), M({ status: "concluida" })]).map((g) => g.horizonte)).toEqual(["mensal", "anual"]);
    const e = [{ goal_id: "m", done: true }, { goal_id: "m", done: false }, { goal_id: "m", done: false }, { goal_id: "x", done: true }] as Etapa[];
    expect(progressoMeta(M({}), e)).toEqual({ feitas: 1, total: 3, pct: 33 });
    expect(progressoMeta(M({ id: "z" }), e).pct).toBeNull();
  });
  it("diz quanto falta e avisa quando o período acabou", () => {
    expect(prazoDaMeta("2026-12-23", "2026-12-23")).toEqual({ texto: "termina hoje", vencida: false });
    expect(prazoDaMeta("2026-12-22", "2026-12-23")).toEqual({ texto: "terminou há 1 dia", vencida: true });
    expect(prazoDaMeta("2027-01-02", "2026-12-23")!.texto).toBe("faltam 10 dias");
    expect(prazoDaMeta(null, "2026-12-23")).toBeNull();
  });
});

describe("notas", () => {
  const lig = [{ note_id: "2", tag_id: "e1" }] as NotaEtiqueta[];
  const ns = [N({ id: "1", title: "Solta" }), N({ id: "2", title: "Etiquetada", favorite: true }), N({ id: "3", title: "Do projeto", body: "Inflação", project_id: "p" })];
  it("a caixa de entrada só tem o que não foi organizado", () => {
    expect(caixaDeEntrada(ns, lig).map((n) => n.id)).toEqual(["1"]);
  });
  it("filtra por aba, etiqueta, projeto e texto sem acento", () => {
    const f = (x: object) => filtrarNotas(ns, { ...SEM_FILTRO, ...x }, lig).map((n) => n.id);
    expect(f({ ver: "favoritas" })).toEqual(["2"]);
    expect(f({ etiqueta: "e1" })).toEqual(["2"]);
    expect(f({ projeto: "p", texto: "inflacao" })).toEqual(["3"]);
    expect(f({})).toHaveLength(3);
  });
  it("lê etiquetas sem repetir e calcula só o que muda", () => {
    expect(lerEtiquetas(" Prova, leitura ,prova,, Banco  central")).toEqual(["prova", "leitura", "banco central"]);
    const et = [{ id: "e1", name: "prova", created_at: "" }, { id: "e2", name: "sql", created_at: "" }];
    expect(diferencaEtiquetas(["sql", "nova"], "2", et, lig)).toEqual({ criar: ["nova"], ligar: ["e2"], desligar: ["e1"] });
  });
});
