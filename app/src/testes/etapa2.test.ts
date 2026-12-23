import { describe, expect, it } from "vitest";
import { escreverRegra, fixarDia, lerRegra, ocorrencias, proximaData, soltarDia } from "../lib/recorrencia";
import type { Evento, SessaoEstudo, Tarefa } from "../lib/tipos";
import { estudoPorSemana } from "../modulos/faculdade/faculdade-logica";
import { diaLocal, eventosDoDia, expandir, horaLocal } from "../modulos/planejamento/calendario-logica";
import { agrupar, proximaOcorrencia } from "../modulos/planejamento/tarefas-logica";

const hoje = "2026-12-16"; // quarta-feira
const T = (p: Partial<Tarefa>): Tarefa => ({ id: Math.random().toString(), title: "x", description: null, status: "nao_iniciada", priority: "media",
  due_date: null, due_time: null, recurrence: null, project_id: null, subject_id: null, completed_at: null,
  created_at: "2026-12-01T00:00:00Z", updated_at: "2026-12-01T00:00:00Z", ...p });
const loc = (d: string, h: string) => new Date(`${d}T${h}`).toISOString();
const E = (p: Partial<Evento>): Evento => ({ id: "e", title: "aula", starts_at: loc(hoje, "10:00"), ends_at: loc(hoje, "12:00"), all_day: false,
  location: null, notes: null, recurrence: null, subject_id: null, project_id: null, created_at: "", ...p });

describe("regras de repetição", () => {
  it("lê e escreve sem perder nada", () => {
    for (const r of ["FREQ=WEEKLY;INTERVAL=2;BYDAY=MO,WE;UNTIL=20270630", "FREQ=MONTHLY;BYMONTHDAY=31", "FREQ=DAILY"]) expect(escreverRegra(lerRegra(r)!)).toBe(r);
  });
  it("dias úteis pulam o fim de semana", () => {
    expect(ocorrencias("2026-12-17", "FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR", "2026-12-22")).toEqual(["2026-12-17", "2026-12-18", "2026-12-21", "2026-12-22"]);
  });
  it("dias escolhidos a cada 2 semanas", () => {
    expect(ocorrencias("2026-12-14", "FREQ=WEEKLY;INTERVAL=2;BYDAY=MO,WE", "2027-01-01")).toEqual(["2026-12-14", "2026-12-16", "2026-12-28", "2026-12-30"]);
  });
  it("mensal no dia 31 não escorrega, e 29/02 volta no ano bissexto", () => {
    expect(ocorrencias("2027-01-31", "FREQ=MONTHLY", "2027-05-31")).toEqual(["2027-01-31", "2027-02-28", "2027-03-31", "2027-04-30", "2027-05-31"]);
    expect(ocorrencias("2028-02-29", "FREQ=YEARLY", "2032-12-31").at(-1)).toBe("2032-02-29");
    expect(soltarDia(fixarDia("2027-01-31", "FREQ=MONTHLY"))).toBe("FREQ=MONTHLY");
  });
  it("para na data final", () => {
    expect(proximaData("2026-12-16", "FREQ=WEEKLY;UNTIL=20261222")).toBeNull();
    expect(proximaData("2026-12-16", "FREQ=WEEKLY;UNTIL=20261223")).toBe("2026-12-23");
  });
});

describe("tarefas que repetem", () => {
  it("concluir, reabrir e concluir de novo não duplica a próxima (P1)", () => {
    const t = T({ due_date: hoje, recurrence: "FREQ=WEEKLY" });
    const prox = proximaOcorrencia(t, [t], hoje)!;
    const nova = T({ ...prox, created_at: "2026-12-16T10:00:00Z" });
    expect(proximaOcorrencia(t, [t, nova], hoje)).toBeNull();
    expect(proximaOcorrencia(t, [t, { ...nova, title: "outra" }], hoje)).not.toBeNull();
    expect(proximaOcorrencia(nova, [t, nova], "2026-12-23")!.due_date).toBe("2026-12-30");
  });
  it("guarda o dia 31 na ocorrência seguinte (P3)", () => {
    const fev = proximaOcorrencia(T({ due_date: "2027-01-31", recurrence: "FREQ=MONTHLY" }), [], "2027-01-31")!;
    expect(fev).toMatchObject({ due_date: "2027-02-28", recurrence: "FREQ=MONTHLY;BYMONTHDAY=31" });
    expect(proximaOcorrencia(T(fev), [], "2027-02-28")!.due_date).toBe("2027-03-31");
  });
  it("concluir com atraso não cria tarefa já vencida", () => {
    expect(proximaOcorrencia(T({ due_date: "2026-12-10", recurrence: "FREQ=DAILY" }), [], hoje)!.due_date).toBe(hoje);
  });
});

describe("organizar tarefas", () => {
  const ts = [T({ title: "a", priority: "baixa", due_date: hoje, subject_id: "d1" }), T({ title: "b", priority: "urgente", created_at: "2026-12-05T00:00:00Z" }),
    T({ title: "f1", status: "concluida", completed_at: "2026-12-10T00:00:00Z" }), T({ title: "f2", status: "concluida", completed_at: "2026-12-12T00:00:00Z" })];
  const ver = (o: Parameters<typeof agrupar>[2]) => agrupar(ts, hoje, o, new Map([["d1", "Macro"]])).map((g) => [g.nome, g.tarefas.map((t) => t.title).join()]);
  const fim = ["Concluídas e canceladas", "f2,f1"];
  it("por prioridade, disciplina e mais recentes; concluídas da última para a primeira", () => {
    expect(ver("prioridade")).toEqual([["Urgente", "b"], ["Baixa", "a"], fim]);
    expect(ver("disciplina")).toEqual([["Macro", "a"], ["Sem disciplina", "b"], fim]);
    expect(ver("recentes")).toEqual([["Mais recentes", "b,a"], fim]);
  });
});

describe("eventos que repetem", () => {
  it("aparecem no dia certo, na mesma hora local, com o id do original", () => {
    const l = expandir([E({ recurrence: "FREQ=WEEKLY" })], "2026-12-28", "2027-01-10");
    expect(l.map((e) => [e.id, diaLocal(e.starts_at), horaLocal(e.starts_at), horaLocal(e.ends_at!)])).toEqual([["e", "2026-12-30", "10:00", "12:00"], ["e", "2027-01-06", "10:00", "12:00"]]);
  });
  it("inclui a ocorrência de vários dias que começou antes do período", () => {
    const l = expandir([E({ recurrence: "FREQ=MONTHLY", all_day: true, starts_at: loc("2026-11-30", "00:00"), ends_at: loc("2026-12-02", "00:00") })], "2026-12-31", "2027-01-01");
    expect(eventosDoDia(l, "2027-01-01")).toHaveLength(1);
  });
  it("evento sem repetição passa como está", () => { const e = E({}); expect(expandir([e], hoje, hoje)[0]).toBe(e); });
});

it("estudo por semana soma pela data local", () => {
  const s = (d: string, minutes: number) => ({ id: d, subject_id: null, project_id: null, started_at: loc(d, "23:00"), minutes, notes: null, created_at: "" }) as SessaoEstudo;
  expect(estudoPorSemana([s("2026-12-13", 30), s("2026-12-14", 60), s(hoje, 15), s("2026-01-01", 99)], hoje, 2)).toEqual([{ inicio: "2026-12-07", total: 30 }, { inicio: "2026-12-14", total: 75 }]);
});
