import { describe, expect, it } from "vitest";
import { buscar } from "../lib/busca";
import { contarStatus, fmtPct, fmtPreco, porSubsetor, ultimoBoletim, variacao, type DadosSala, type Empresa } from "../modulos/sala/sala-logica";

const E = (p: Partial<Empresa>): Empresa => ({ ticker: "SBSP3", empresa: "Sabesp", subsetor: "Saneamento", segmento: null,
  entrada: { preco: 26.57, data: "2025-12-31" }, ri: null, pagina: "", ultimo_resultado: null, proximo_resultado: null,
  status: "revisão", observacoes: null, boletins: [], ...p });

describe("Sala de Ações", () => {
  it("variação só com os dois preços", () => {
    expect(variacao({ preco: 20, data: "2025-12-31" }, { preco: 25, data: "2026-11-06" })).toBeCloseTo(25);
    expect(variacao({ preco: 20, data: "2025-12-31" }, null)).toBeNull();
    expect(variacao({ preco: 0, data: "2025-12-31" }, { preco: 1, data: "2026-11-06" })).toBeNull();
  });

  it("formatos brasileiros com sinal tipográfico", () => {
    expect(fmtPct(-12.345)).toBe("−12,3%");
    expect(fmtPct(3)).toBe("+3,0%");
    expect(fmtPct(null)).toBe("—");
    expect(fmtPreco(1234.5)).toBe("R$ 1.234,50");
  });

  it("agrupa por subsetor na ordem do arquivo e conta status", () => {
    const d = { subsetores: ["Papel & Celulose", "Saneamento"], empresas: [
      E({}), E({ ticker: "KLBN11", empresa: "Klabin", subsetor: "Papel & Celulose", status: "publicado" }), E({ ticker: "CSMG3", status: null }),
    ] } as DadosSala;
    expect(porSubsetor(d).map((g) => [g.subsetor, g.empresas.length])).toEqual([["Papel & Celulose", 1], ["Saneamento", 2]]);
    expect(contarStatus(d.empresas)).toEqual([{ status: "—", n: 1 }, { status: "revisão", n: 1 }, { status: "publicado", n: 1 }]);
  });

  it("último boletim é o primeiro da lista (mais recente)", () => {
    const b = { periodo: "3T26", url: "", em_revisao: true, cotacao: null };
    expect(ultimoBoletim(E({ boletins: [b, { ...b, periodo: "2T26" }] }))?.periodo).toBe("3T26");
    expect(ultimoBoletim(E({}))).toBeNull();
  });

  it("a busca encontra empresas pelo ticker e pelo nome", () => {
    const base = { tarefas: [], eventos: [], habitos: [], disciplinas: [], avaliacoes: [], notas: [], diaDe: String,
      sala: { empresas: [{ ticker: "SBSP3", empresa: "Sabesp", subsetor: "Saneamento" }], atividades: [] } };
    expect(buscar("sbsp", base).map((r) => r.rota)).toEqual(["/sala/e/SBSP3"]);
    expect(buscar("saneamento", base)).toHaveLength(1);
  });
});
