import { describe, expect, it } from "vitest";
import { buscar, combina, normalizar } from "../lib/busca";
import type { Avaliacao, Disciplina, Evento, Habito, Nota, RegistroHabito, SessaoEstudo, Tarefa } from "../lib/tipos";
import {
  agenda, blocosDoDia, concluidasPorSemana, faixaDeHoras, habitosDeHoje, lerSecoes, minutosDaSemana, PRIORIZAR,
  proximasAvaliacoes, proximoCompromisso, resumoDoDia, tarefasDeHoje,
} from "../modulos/visao/visao-logica";
import { caixaDeEntrada } from "../modulos/notas/notas-logica";

const T = (p: Partial<Tarefa>): Tarefa => ({ id: crypto.randomUUID(), title: "t", description: null, status: "nao_iniciada", priority: "media",
  due_date: null, due_time: null, recurrence: null, project_id: null, subject_id: null, completed_at: null, created_at: "2026-12-01", updated_at: "", ...p });
const E = (p: Partial<Evento>): Evento => ({ id: crypto.randomUUID(), title: "e", starts_at: "", ends_at: null, all_day: false, location: null,
  notes: null, recurrence: null, subject_id: null, project_id: null, created_at: "", ...p });
const A = (p: Partial<Avaliacao>): Avaliacao => ({ id: crypto.randomUUID(), subject_id: "d1", title: "a", kind: "prova", date: null,
  weight: null, grade: null, max_grade: null, notes: null, created_at: "", ...p });
const D = (p: Partial<Disciplina>): Disciplina => ({ id: "d1", kind: "disciplina", name: "Microeconomia I", code: "ECON1", semester: "2026.1",
  institution: null, professor: null, schedule: null, workload_hours: null, status: "em_andamento", final_grade: null, url: null, legacy_id: null, created_at: "", ...p });
const hoje = "2026-12-16";
const loc = (d: string, h: string) => new Date(`${d}T${h}`).toISOString();

describe("Visão geral", () => {
  it("tarefas de hoje: só abertas com prazo até hoje, atrasadas primeiro", () => {
    const r = tarefasDeHoje([
      T({ title: "hoje", due_date: hoje }), T({ title: "atrasada", due_date: "2026-12-10" }),
      T({ title: "amanhã", due_date: "2026-12-17" }), T({ title: "feita", due_date: hoje, status: "concluida" }), T({ title: "sem prazo" }),
    ], hoje);
    expect(r.lista.map((t) => t.title)).toEqual(["atrasada", "hoje"]);
    expect(r.atrasadas).toBe(1);
  });

  it("agenda: 7 dias, evento de vários dias aparece uma vez", () => {
    const r = agenda([
      E({ id: "a", title: "congresso", starts_at: loc("2026-12-15", "09:00"), ends_at: loc("2026-12-17", "18:00") }),
      E({ id: "b", title: "aula", starts_at: loc("2026-12-18", "08:00") }),
      E({ id: "c", title: "longe", starts_at: loc("2026-12-30", "08:00") }),
    ], hoje, 7);
    expect(r.map((x) => [x.evento.id, x.dia])).toEqual([["a", hoje], ["b", "2026-12-18"]]);
  });

  it("avaliações: próximas 3 semanas e ainda sem nota", () => {
    const r = proximasAvaliacoes([
      A({ title: "P2", date: "2026-12-20" }), A({ title: "P1", date: "2026-12-18" }), A({ title: "dada", date: "2026-12-18", grade: 8 }),
      A({ title: "passou", date: "2026-12-01" }), A({ title: "longe", date: "2027-02-01" }), A({ title: "sem data" }),
    ], hoje);
    expect(r.map((a) => a.title)).toEqual(["P1", "P2"]);
  });

  it("hábitos de hoje: diários ativos com marcação do dia", () => {
    const hs: Habito[] = [
      { id: "h1", name: "Ler", frequency: "diaria", target_per_period: 1, active: true, created_at: "" },
      { id: "h2", name: "Academia", frequency: "semanal", target_per_period: 3, active: true, created_at: "" },
      { id: "h3", name: "Pausado", frequency: "diaria", target_per_period: 1, active: false, created_at: "" },
    ];
    const regs: RegistroHabito[] = [{ id: "r", habit_id: "h1", date: hoje, count: 1 }, { id: "r2", habit_id: "h1", date: "2026-12-15", count: 1 }];
    const r = habitosDeHoje(hs, regs, hoje);
    expect(r.map((x) => [x.habito.name, x.registro?.id])).toEqual([["Ler", "r"]]);
  });

  it("estudo na semana: de segunda até hoje", () => {
    const S = (d: string, m: number): SessaoEstudo => ({ id: d, subject_id: null, project_id: null, started_at: loc(d, "10:00"), minutes: m, notes: null, created_at: "" });
    // 16/12/2026 é quarta; a semana começa em 14/12.
    expect(minutosDaSemana([S("2026-12-13", 60), S("2026-12-14", 45), S("2026-12-16", 30)], hoje)).toBe(75);
  });
});

describe("Busca global", () => {
  it("ignora acento e maiúsculas e exige todas as palavras", () => {
    expect(normalizar("Cálculo")).toBe("calculo");
    expect(combina("calc diferencial", "Cálculo Diferencial e Integral")).toBe(true);
    expect(combina("calc vetorial", "Cálculo Diferencial")).toBe(false);
    expect(combina("   ", "x")).toBe(false);
  });

  it("encontra registros de vários tipos e aponta a rota certa", () => {
    const r = buscar("micro", {
      tarefas: [T({ id: "t1", title: "Lista de micro", due_date: "2026-12-18" })],
      eventos: [E({ id: "e1", title: "Monitoria micro", starts_at: loc("2026-12-19", "14:00") })],
      habitos: [], disciplinas: [D({})], avaliacoes: [A({ id: "a1", title: "P2", date: "2026-12-20" })],
      notas: [{ id: "n1", title: "Slides de micro", body: null, url: null, kind: "link", favorite: false, project_id: null, subject_id: "d1", legacy_id: null, created_at: "" },
              { id: "n2", title: "Micro solta", body: null, url: null, kind: "nota", favorite: false, project_id: null, subject_id: null, legacy_id: null, created_at: "" }],
      diaDe: (i) => new Date(i).toLocaleDateString("sv-SE"),
    });
    expect(r.map((x) => [x.tipo, x.rota])).toEqual([
      ["Tarefa", "/planejamento/t/t1"], ["Nota", "/conhecimento/n/n2"], ["Evento", "/planejamento/calendario/2026-12-19"],
      ["Disciplina", "/faculdade/d/d1"], ["Avaliação", "/faculdade/d/d1"], ["Material", "/faculdade/d/d1"],
    ]);
    expect(buscar("", { tarefas: [], eventos: [], habitos: [], disciplinas: [], avaliacoes: [], notas: [], diaDe: String })).toEqual([]);
  });
});

describe("Hoje", () => {
  it("prioridades: urgência primeiro, depois o prazo mais antigo", () => {
    const l = [T({ title: "b", due_date: hoje }), T({ title: "a", due_date: "2026-12-10" }), T({ title: "u", due_date: hoje, priority: "urgente" })];
    expect(l.sort(PRIORIZAR).map((t) => t.title)).toEqual(["u", "a", "b"]);
  });

  it("resumo: singular, plural, atrasadas e próximo compromisso", () => {
    const aula = E({ title: "Aula", starts_at: loc(hoje, "14:00") });
    expect(resumoDoDia(3, 1, aula)).toBe("Você tem 3 tarefas até hoje, 1 atrasada. O próximo compromisso é “Aula”, às 14:00.");
    expect(resumoDoDia(1, 0, null)).toBe("Você tem 1 tarefa até hoje. Nenhum outro compromisso com hora marcada hoje.");
    expect(resumoDoDia(0, 0, null)).toMatch(/^Nenhuma tarefa pendente até hoje\./);
  });

  it("próximo compromisso: ignora os que já começaram, dia inteiro e outros dias", () => {
    const evs = [E({ title: "tarde", starts_at: loc(hoje, "16:00") }), E({ title: "cedo", starts_at: loc(hoje, "08:00") }), E({ title: "seguinte", starts_at: loc(hoje, "11:00") }),
      E({ title: "feriado", all_day: true, starts_at: loc(hoje, "23:00") }), E({ title: "amanhã", starts_at: loc("2026-12-17", "07:00") })];
    expect(proximoCompromisso(evs, new Date(loc(hoje, "10:00")))?.title).toBe("seguinte");
    expect(proximoCompromisso(evs, new Date(loc(hoje, "17:00")))).toBeNull();
  });

  it("horários: sobrepostos dividem a largura, os outros ocupam tudo", () => {
    const bs = blocosDoDia([
      E({ id: "a", starts_at: loc(hoje, "08:00"), ends_at: loc(hoje, "10:00") }), E({ id: "b", starts_at: loc(hoje, "09:00"), ends_at: loc(hoje, "11:00") }),
      E({ id: "c", starts_at: loc(hoje, "10:00"), ends_at: loc(hoje, "11:00") }), E({ id: "d", starts_at: loc(hoje, "14:00"), ends_at: loc(hoje, "14:10") }),
    ], hoje);
    expect(bs.map((b) => [b.evento.id, b.col, b.cols])).toEqual([["a", 0, 2], ["b", 1, 2], ["c", 0, 2], ["d", 0, 1]]);
    expect(bs[3].fim - bs[3].ini).toBe(60);
  });

  it("horários: evento que atravessa a noite é cortado no dia, e a régua estica", () => {
    const e = E({ starts_at: loc("2026-12-15", "22:00"), ends_at: loc(hoje, "05:30") });
    const [b] = blocosDoDia([e], hoje);
    expect([b.ini, b.fim]).toEqual([0, 330]);
    expect(faixaDeHoras([b])).toEqual({ de: 0, ate: 22 });
    const [noite] = blocosDoDia([E({ starts_at: loc(hoje, "23:30") })], hoje);
    expect(noite.fim).toBe(1440);
    expect(faixaDeHoras([])).toEqual({ de: 7, ate: 22 });
  });

  it("evolução: conta conclusões por semana e ignora reabertas e antigas", () => {
    const c = (d: string, status: Tarefa["status"] = "concluida") => T({ status, completed_at: loc(d, "23:30") });
    const r = concluidasPorSemana([c("2026-12-14"), c(hoje), c("2026-12-13"), c("2026-01-01"), c(hoje, "nao_iniciada")], hoje, 3);
    expect(r).toEqual([{ inicio: "2026-11-30", total: 0 }, { inicio: "2026-12-07", total: 1 }, { inicio: "2026-12-14", total: 2 }]);
  });

  it("caixa de entrada: só notas soltas, a mais nova primeiro", () => {
    const N = (p: Partial<Nota>) => ({ id: "n", title: "n", body: null, url: null, kind: "nota", favorite: false, project_id: null, subject_id: null, legacy_id: null, created_at: "", ...p }) as Nota;
    expect(caixaDeEntrada([N({ title: "1", created_at: "2026-12-01" }), N({ title: "2", created_at: "2026-12-02" }), N({ subject_id: "d1" }), N({ project_id: "p1" })])
      .map((n) => n.title)).toEqual(["2", "1"]);
  });

  it("blocos da página: respeita o salvo, ignora desconhecidos e repetidos, acrescenta os novos", () => {
    expect(lerSecoes(null).every((s) => s.visivel)).toBe(true);
    const r = lerSecoes([{ id: "estudo", visivel: false }, { id: "toString" }, { id: "estudo", visivel: true }, null, "x", { id: "semana" }]);
    expect(r.slice(0, 2)).toEqual([{ id: "estudo", visivel: false }, { id: "semana", visivel: true }]);
    expect(r).toHaveLength(lerSecoes(null).length);
  });
});
