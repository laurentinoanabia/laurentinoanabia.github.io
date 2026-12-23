const BRL = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
export const reais = (v: number) => BRL.format(v).replace("-", "−");

/** Soma em centavos, para 0,1 + 0,2 dar 0,3. */
export const somar = (vs: number[]) => vs.reduce((s, v) => s + Math.round(Number(v) * 100), 0) / 100;

/** Lê "1.234,56", "R$ 50", "12.5" ou "1.500" (ponto seguido de três dígitos é milhar). Devolve null se não for um valor. */
export function lerValor(s: string): number | null {
  let t = s.replace(/R\$|\s/g, "");
  if (t.includes(",")) t = t.replace(/\./g, "").replace(",", ".");
  else if (/^\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, "");
  if (!/^\d+(\.\d{1,2})?$/.test(t)) return null;
  const n = Number(t);
  return n < 1e10 ? n : null; // o banco guarda até 10 dígitos antes da vírgula
}
export const paraCampo = (v: number) => Number(v).toFixed(2).replace(".", ",");
