export function saudacao(agora: Date): string {
  const h = agora.getHours();
  return h < 5 ? "Boa noite" : h < 12 ? "Bom dia" : h < 18 ? "Boa tarde" : "Boa noite";
}

export function dataPorExtenso(agora: Date): string {
  const s = new Intl.DateTimeFormat("pt-BR", { weekday: "long", day: "numeric", month: "long", year: "numeric" })
    .format(agora);
  return s.charAt(0).toUpperCase() + s.slice(1);
}
