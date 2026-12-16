export function saudacao(agora: Date): string {
  const h = agora.getHours();
  return h < 5 ? "Boa noite" : h < 12 ? "Bom dia" : h < 18 ? "Boa tarde" : "Boa noite";
}

export function dataPorExtenso(agora: Date): string {
  const s = new Intl.DateTimeFormat("pt-BR", { weekday: "long", day: "numeric", month: "long", year: "numeric" })
    .format(agora);
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** Data local de hoje em AAAA-MM-DD (não UTC: à noite em Brasília o UTC já é amanhã). */
export function hojeISO(agora = new Date()): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${agora.getFullYear()}-${p(agora.getMonth() + 1)}-${p(agora.getDate())}`;
}

export function somarDias(iso: string, dias: number): string {
  const [a, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(a, m - 1, d + dias)).toISOString().slice(0, 10);
}

/** "16/12", "ontem", "hoje", "amanhã" ou "seg., 22/12" conforme a distância de hoje. */
export function dataCurta(iso: string, hoje = hojeISO()): string {
  if (iso === hoje) return "Hoje";
  if (iso === somarDias(hoje, 1)) return "Amanhã";
  if (iso === somarDias(hoje, -1)) return "Ontem";
  const [a, m, d] = iso.split("-").map(Number);
  const dt = new Date(a, m - 1, d);
  const ddmm = `${String(d).padStart(2, "0")}/${String(m).padStart(2, "0")}`;
  const dist = (dt.getTime() - new Date(hoje + "T00:00").getTime()) / 86_400_000;
  if (dist > 0 && dist < 7) return `${new Intl.DateTimeFormat("pt-BR", { weekday: "short" }).format(dt)}, ${ddmm}`;
  return a === Number(hoje.slice(0, 4)) ? ddmm : `${ddmm}/${a}`;
}
