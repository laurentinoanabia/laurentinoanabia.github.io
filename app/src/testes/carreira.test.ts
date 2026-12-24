import { describe, expect, it } from "vitest";
import { conferirArquivo } from "../lib/arquivos";
import { semTabela } from "../lib/dados";
import type { Certificado, Fase, Oportunidade } from "../lib/tipos";
import { comoEventos, passos, porSituacao } from "../modulos/carreira/carreira-logica";
import { horas, lerInteiro, parte, validade } from "../modulos/cursos/cursos-logica";

const O = (x: Partial<Oportunidade>) => ({ id: "o", title: "Vaga", organization: null, kind: "estagio", status: "interesse", deadline: null, location: null, created_at: "2026-12-01", ...x }) as Oportunidade;
const F = (x: Partial<Fase>) => ({ id: "f", opportunity_id: "o", title: "Prova", date: null, time: null, done: false, position: 0, created_at: "", ...x }) as Fase;
const C = (x: Partial<Certificado>) => ({ id: "c", title: "", expires_on: null, workload_hours: null, ...x }) as Certificado;

describe("processos seletivos", () => {
  it("lista só o que ainda pode acontecer, em ordem de data e hora", () => {
    const os = [O({ id: "a", deadline: "2027-01-10" }), O({ id: "b", status: "inscrita", deadline: "2027-01-02" }), O({ id: "c", status: "recusada" })];
    const fs = [F({ id: "1", opportunity_id: "b", date: "2027-01-10", time: "09:00:00" }), F({ id: "2", opportunity_id: "b", date: "2027-01-05", done: true }), F({ id: "3", opportunity_id: "b" }), F({ id: "4", opportunity_id: "c", date: "2027-01-01" })];
    expect(passos(os, fs).map((p) => [p.id, p.data, p.hora])).toEqual([["1", "2027-01-10", "09:00"], ["prazo-a", "2027-01-10", null]]);
  });
  it("agrupa os abertos e põe primeiro o passo mais próximo", () => {
    const g = porSituacao([O({ id: "a" }), O({ id: "b", deadline: "2027-02-01" }), O({ id: "c", deadline: "2027-01-01" }), O({ id: "d", status: "em_processo" }), O({ id: "e", status: "aprovada" })], []);
    expect(g.map((x) => [x.status, x.itens.map((i) => i.o.id)])).toEqual([["em_processo", ["d"]], ["interesse", ["c", "b", "a"]]]);
  });
  it("vira evento de leitura no calendário, na hora local", () => {
    const [e] = comoEventos(passos([O({ status: "em_processo" })], [F({ date: "2027-01-10", time: "15:00:00" })]));
    expect(e).toMatchObject({ title: "Prova: Vaga", all_day: false, origem: "carreira", rota: "/carreira/o/o", starts_at: new Date("2027-01-10T15:00").toISOString() });
    expect(comoEventos(passos([O({ deadline: "2027-01-10" })], []))[0].all_day).toBe(true);
  });
});

describe("cursos, certificados e leituras", () => {
  it("só mostra percentual quando há total", () => {
    expect(parte(18, 40)).toEqual({ feitas: 18, total: 40, pct: 45 });
    expect(parte(3, null).pct).toBeNull();
    expect(["", " 12 ", "1,5", "-1"].map(lerInteiro)).toEqual([null, 12, undefined, undefined]);
  });
  it("avisa validade vencida ou perto de vencer", () => {
    expect(validade(C({}), "2026-12-23")).toBeNull();
    expect(validade(C({ expires_on: "2026-12-22" }), "2026-12-23")).toEqual({ texto: "venceu em 22/12/2026", alerta: true });
    expect(validade(C({ expires_on: "2027-01-10" }), "2026-12-23")!.alerta).toBe(true);
    expect(validade(C({ expires_on: "2028-01-10" }), "2026-12-23")!.alerta).toBe(false);
    expect(horas([C({ workload_hours: 20 }), C({}), C({ workload_hours: 7.5 })])).toBe(27.5);
  });
  it("confere tipo e tamanho do arquivo antes de enviar", () => {
    expect(conferirArquivo({ type: "application/pdf", size: 1000 })).toBeNull();
    expect(conferirArquivo({ type: "text/html", size: 10 })).toMatch(/PDF/);
    expect(conferirArquivo({ type: "image/png", size: 11 * 1024 * 1024 })).toMatch(/10 MB/);
  });
  it("reconhece tabela que ainda não foi criada, e só ela", () => {
    expect([{ code: "PGRST205" }, { code: "42P01" }, { code: "42501" }, {}].map(semTabela)).toEqual([true, true, false, false]);
  });
});
