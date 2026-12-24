import { describe, expect, it } from "vitest";
import { proximaData, lerRegra } from "../lib/recorrencia";
import { dataCurta, hojeISO, somarDias } from "../lib/datas";
import { agrupar, filtrar, proximaOcorrencia } from "../modulos/planejamento/tarefas-logica";
import { gradeDoMes, mover, segundaDaSemana } from "../modulos/planejamento/calendario-logica";
import { feitosNoPeriodo, sequencia } from "../modulos/planejamento/habitos-logica";
import type { Habito, RegistroHabito, Tarefa } from "../lib/tipos";

const t = (p: Partial<Tarefa>): Tarefa => ({ id: Math.random().toString(), title: "x", description: null, status: "nao_iniciada",
  priority: "media", due_date: null, due_time: null, recurrence: null, project_id: null, subject_id: null, completed_at: null,
  created_at: "2026-12-01T00:00:00Z", updated_at: "2026-12-01T00:00:00Z", ...p });

describe("recorrência", () => {
  it("soma dia, semana, quinzena, mês e ano", () => {
    expect(proximaData("2026-12-31", "FREQ=DAILY")).toBe("2027-01-01");
    expect(proximaData("2026-12-16", "FREQ=WEEKLY")).toBe("2026-12-23");
    expect(proximaData("2026-12-16", "FREQ=WEEKLY;INTERVAL=2")).toBe("2026-12-30");
    expect(proximaData("2027-01-31", "FREQ=MONTHLY")).toBe("2027-02-28");
    expect(proximaData("2028-02-29", "FREQ=YEARLY")).toBe("2029-02-28");
  });
  it("ignora regra inválida", () => {
    expect(lerRegra("FREQ=HOURLY")).toBeNull();
    expect(proximaData("2026-12-16", null)).toBeNull();
  });
});

describe("datas", () => {
  it("usa a data local, não UTC", () => {
    expect(hojeISO(new Date(2026, 11, 15, 23, 30))).toBe("2026-12-15");
  });
  it("escreve prazos curtos", () => {
    expect(dataCurta("2026-12-16", "2026-12-16")).toBe("Hoje");
    expect(dataCurta("2026-12-17", "2026-12-16")).toBe("Amanhã");
    expect(dataCurta("2027-03-02", "2026-12-16")).toBe("02/03/2027");
  });
});

describe("tarefas", () => {
  const hoje = "2026-12-16";
  const ts = [t({ title: "atrasada", due_date: "2026-12-10" }), t({ title: "hoje urgente", due_date: hoje, priority: "urgente" }),
    t({ title: "hoje baixa", due_date: hoje, priority: "baixa" }), t({ title: "sem prazo" }),
    t({ title: "feita", status: "concluida", due_date: hoje }), t({ title: "mês que vem", due_date: "2027-01-20" })];
  it("agrupa por prazo e ordena por prioridade", () => {
    const g = agrupar(ts, hoje);
    expect(g.map((x) => x.nome)).toEqual(["Atrasadas", "Hoje", "Próximas", "Sem prazo", "Concluídas e canceladas"]);
    expect(g[1].tarefas.map((x) => x.title)).toEqual(["hoje urgente", "hoje baixa"]);
  });
  it("filtra hoje (inclui atrasadas) e 7 dias", () => {
    expect(filtrar(ts, "hoje", hoje).map((x) => x.title)).toEqual(["atrasada", "hoje urgente", "hoje baixa"]);
    expect(filtrar(ts, "semana", hoje)).toHaveLength(3);
    expect(filtrar(ts, "concluidas", hoje)).toHaveLength(1);
  });
  it("gera a próxima ocorrência só com prazo e regra", () => {
    expect(proximaOcorrencia(t({ due_date: hoje, recurrence: "FREQ=WEEKLY" }), [], hoje)?.due_date).toBe("2026-12-23");
    expect(proximaOcorrencia(t({ recurrence: "FREQ=WEEKLY" }))).toBeNull();
  });
});

describe("calendário", () => {
  it("semana começa na segunda", () => {
    expect(segundaDaSemana("2026-12-16")).toBe("2026-12-14");
    expect(segundaDaSemana("2026-12-20")).toBe("2026-12-14");
  });
  it("grade do mês cobre o mês inteiro em semanas completas", () => {
    const g = gradeDoMes("2026-12-16");
    expect(g[0][0]).toBe("2026-11-30");
    expect(g.flat()).toContain("2026-12-31");
    expect(g.every((s) => s.length === 7)).toBe(true);
  });
  it("anda um mês a partir do dia 31", () => {
    expect(mover("mes", "2026-12-31", 1)).toBe("2027-01-01");
    expect(mover("semana", "2026-12-16", -1)).toBe("2026-12-09");
  });
});

describe("hábitos", () => {
  const h: Habito = { id: "h", name: "Ler", frequency: "semanal", target_per_period: 3, active: true, created_at: "" };
  const hoje = "2026-12-16";
  const regs: RegistroHabito[] = [hoje, somarDias(hoje, -1), somarDias(hoje, -2), somarDias(hoje, -4)]
    .map((d, i) => ({ id: String(i), habit_id: "h", date: d, count: 1 }));
  it("conta a sequência de dias", () => { expect(sequencia("h", regs, hoje)).toBe(3); });
  it("conta o período da semana (desde segunda)", () => { expect(feitosNoPeriodo(h, regs, hoje)).toBe(3); });
});

import { paraEvento } from "../lib/agendaGoogle";
import { eventosDoDia } from "../modulos/planejamento/calendario-logica";
describe("Google Agenda", () => {
  it("evento de dia inteiro cai no dia local certo, inclusive o último dia", () => {
    const e = paraEvento({ uid: "v", titulo: "Viagem", inicio: "2026-12-19", fim: "2026-12-21", dia_inteiro: true, local: null, notas: null });
    expect(e.id).toBe("google:v");
    expect(eventosDoDia([e], "2026-12-18")).toHaveLength(0);
    expect(eventosDoDia([e], "2026-12-19")).toHaveLength(1);
    expect(eventosDoDia([e], "2026-12-21")).toHaveLength(1);
    expect(eventosDoDia([e], "2026-12-22")).toHaveLength(0);
  });
  it("evento com hora mantém o instante", () => {
    const e = paraEvento({ uid: "a", titulo: "Aula", inicio: "2026-12-17T20:30:00.000Z", fim: "2026-12-17T22:00:00.000Z", dia_inteiro: false, local: "UFPB", notas: null });
    expect(e.starts_at).toBe("2026-12-17T20:30:00.000Z");
    expect(e.all_day).toBe(false);
    expect(e.location).toBe("UFPB");
  });
});
