import { describe, expect, it } from "vitest";
import { lerValor, paraCampo, reais, somar } from "../lib/dinheiro";
import type { Lancamento, Limite } from "../lib/tipos";
import { categoriaIgual, categorias, copiarFixo, diferencaLimites, evolucao, fixosPendentes, limitesAnteriores, parcelar, porCategoria, somarMes, somarMesData, totais } from "../modulos/financas/financas-logica";

const L = (x: Partial<Lancamento>) => ({ id: "l", date: "2026-12-10", description: "x", kind: "despesa", amount: 10, category: null, recurrence: null, notes: null, created_at: "", ...x }) as Lancamento;
const B = (month: string, category: string, amount: number) => ({ id: month + category, month, category, amount, created_at: "" }) as Limite;

describe("dinheiro", () => {
  it("lê valores como se escreve no Brasil e recusa o resto", () => {
    expect(["1.234,56", "R$ 50", "12.5", "1.500", "0,05", "1.234.567"].map(lerValor)).toEqual([1234.56, 50, 12.5, 1500, 0.05, 1234567]);
    expect(["", "abc", "-5", "1,234", "10.000,000", "99999999999"].map(lerValor)).toEqual([null, null, null, null, null, null]);
    expect(paraCampo(1234.5)).toBe("1234,50");
  });
  it("soma sem erro de centavos e escreve com o sinal tipográfico", () => {
    expect(somar([0.1, 0.2])).toBe(0.3);
    expect(reais(-12.5).replace(/\s/g, " ")).toBe("−R$ 12,50");
  });
});

describe("finanças", () => {
  it("vira o mês e respeita o último dia", () => {
    expect([somarMes("2026-12", 1), somarMes("2026-01", -1)]).toEqual(["2027-01", "2025-12"]);
    expect([somarMesData("2026-01-31", 1), somarMesData("2026-01-31", 2)]).toEqual(["2026-02-28", "2026-03-31"]);
  });
  it("totais e evolução contam só o que foi lançado em cada mês", () => {
    const ls = [L({ kind: "receita", amount: 100.1 }), L({ amount: 30.05 }), L({ date: "2026-11-30", amount: 5 })];
    expect(totais(ls.slice(0, 2))).toEqual({ entrou: 100.1, saiu: 30.05, saldo: 70.05 });
    expect(evolucao(ls, "2026-12", 3).map((m) => [m.mes, m.entrou, m.saiu])).toEqual([["2026-10", 0, 0], ["2026-11", 0, 5], ["2026-12", 100.1, 30.05]]);
  });
  it("junta gasto e limite por categoria, com limite sem gasto no fim", () => {
    const r = porCategoria([L({ category: "Lazer" }), L({ category: "Lazer", amount: 5 }), L({ amount: 40 }), L({ kind: "receita", category: "Bolsa" })],
      [B("2026-12-01", "Lazer", 12), B("2026-12-01", "Saúde", 50), B("2026-11-01", "Compras", 9)], "2026-12");
    expect(r).toEqual([{ categoria: "Sem categoria", gasto: 40, limite: null }, { categoria: "Lazer", gasto: 15, limite: 12 }, { categoria: "Saúde", gasto: 0, limite: 50 }]);
  });
  it("sugere só os fixos que faltam no mês e para quando o último é desmarcado", () => {
    const f = (x: Partial<Lancamento>) => L({ recurrence: "FREQ=MONTHLY", ...x });
    const ls = [f({ description: "Aluguel", date: "2026-10-31", amount: 800 }), f({ description: "Aluguel", date: "2026-11-30", amount: 850 }), f({ description: "Celular", date: "2026-11-05" }),
      f({ description: "celular", date: "2026-12-05" }), f({ description: "Curso", date: "2026-10-01" }), L({ description: "Curso", date: "2026-11-01" })];
    const p = fixosPendentes(ls, "2026-12");
    expect(p.map((l) => [l.description, l.amount])).toEqual([["Aluguel", 850]]);
    expect(copiarFixo(p[0], "2027-02")).toMatchObject({ date: "2027-02-28", amount: 850, recurrence: "FREQ=MONTHLY" });
  });
  it("parcela em meses seguidos", () => {
    expect(parcelar({ date: "2026-12-31", description: "Notebook" }, 3)).toEqual([{ date: "2026-12-31", description: "Notebook (1/3)" },
      { date: "2027-01-31", description: "Notebook (2/3)" }, { date: "2027-02-28", description: "Notebook (3/3)" }]);
    expect(parcelar({ date: "2026-12-31", description: "A" }, 1)).toEqual([{ date: "2026-12-31", description: "A" }]);
  });
  it("limites: grava só a diferença e acha o mês anterior com limite", () => {
    const l = [B("2026-12-01", "Lazer", 100), B("2026-12-01", "Saúde", 50), B("2026-10-01", "Lazer", 90)];
    expect(diferencaLimites({ Lazer: 100, Saúde: null, Compras: 30, Outros: null }, l, "2026-12")).toEqual({ criar: [{ month: "2026-12-01", category: "Compras", amount: 30 }], mudar: [], apagar: ["2026-12-01Saúde"] });
    expect(limitesAnteriores(l, "2026-12")?.mes).toBe("2026-10");
    expect(limitesAnteriores(l, "2026-10")).toBeNull();
  });
  it("não cria categoria repetida por acento ou maiúscula", () => {
    const c = categorias([L({ category: "Pets" })], "despesa");
    expect(c.at(-1)).toBe("Pets");
    expect(categoriaIgual(" saude ", c)).toBe("Saúde");
    expect(categoriaIgual("Viagem", c)).toBe("Viagem");
  });
});
