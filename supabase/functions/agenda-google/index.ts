// ANA OS: lê a Google Agenda da dona pelo endereço secreto iCal e devolve os eventos de um intervalo.
//
// Só leitura: nada é gravado no banco, então a agenda aparece no ANA OS sempre como está no Google.
// O endereço secreto NUNCA entra no repositório: fica no segredo GOOGLE_ICAL_URL da função (painel do Supabase).
// Só a dona pode chamar: o JWT de quem chama precisa ser do usuário em AGENDA_DONA_ID.
// Passo a passo de instalação: docs/ana-os.md, seção "Google Agenda".

import ICAL from "npm:ical.js@2.2.1";
import { createClient } from "npm:@supabase/supabase-js@2";

export type EventoGoogle = {
  uid: string;
  titulo: string;
  inicio: string; // dia inteiro: AAAA-MM-DD; com hora: instante ISO em UTC
  fim: string | null; // dia inteiro: último dia (inclusive); com hora: instante ISO em UTC
  dia_inteiro: boolean;
  local: string | null;
  notas: string | null;
};

const MAX_OCORRENCIAS = 2000;

const dataISO = (t: ICAL.Time) =>
  `${t.year}-${String(t.month).padStart(2, "0")}-${String(t.day).padStart(2, "0")}`;

function montar(ev: ICAL.Event, ini: ICAL.Time, fim: ICAL.Time, id: string): EventoGoogle {
  const diaInteiro = ini.isDate;
  let fimTxt: string | null = null;
  if (diaInteiro) {
    // No iCal o fim de um evento de dia inteiro é exclusivo (o dia seguinte).
    const ultimo = fim.clone();
    ultimo.adjust(-1, 0, 0, 0);
    fimTxt = ultimo.compare(ini) > 0 ? dataISO(ultimo) : null;
  } else {
    fimTxt = fim.toJSDate().toISOString();
  }
  return {
    uid: id,
    titulo: ev.summary || "(sem título)",
    inicio: diaInteiro ? dataISO(ini) : ini.toJSDate().toISOString(),
    fim: fimTxt,
    dia_inteiro: diaInteiro,
    local: ev.location || null,
    notas: ev.description || null,
  };
}

/** Eventos (recorrentes já expandidos) que tocam o intervalo [de, ate). */
export function expandir(ics: string, de: Date, ate: Date): EventoGoogle[] {
  const raiz = new ICAL.Component(ICAL.parse(ics));
  for (const tz of raiz.getAllSubcomponents("vtimezone")) ICAL.TimezoneService.register(tz);

  const cancelado = (c: ICAL.Component) => String(c.getFirstPropertyValue("status") ?? "").toUpperCase() === "CANCELLED";
  const mestres: ICAL.Event[] = [];
  const excecoes: ICAL.Event[] = [];
  for (const c of raiz.getAllSubcomponents("vevent")) {
    const ev = new ICAL.Event(c);
    (ev.isRecurrenceException() ? excecoes : mestres).push(ev);
  }
  const porUid = new Map(mestres.map((m) => [m.uid, m]));
  for (const ex of excecoes) {
    const m = porUid.get(ex.uid);
    if (m) m.relateException(ex);
    else mestres.push(ex); // exceção sem o evento original: trata como evento avulso
  }

  const toca = (ini: ICAL.Time, fim: ICAL.Time) => {
    // Dia inteiro vem como data "flutuante"; meio-dia evita erro de fuso na comparação.
    const a = ini.isDate ? new Date(`${dataISO(ini)}T12:00:00Z`) : ini.toJSDate();
    const b = fim.isDate ? new Date(`${dataISO(fim)}T00:00:00Z`) : fim.toJSDate();
    return a < ate && (b > de || +b === +a);
  };

  const saida: EventoGoogle[] = [];
  for (const ev of mestres) {
    if (!ev.isRecurring()) {
      if (cancelado(ev.component)) continue;
      const fim = ev.endDate ?? ev.startDate;
      if (toca(ev.startDate, fim)) saida.push(montar(ev, ev.startDate, fim, ev.uid));
      continue;
    }
    const it = ev.iterator();
    for (let n = 0, prox = it.next(); prox && n < MAX_OCORRENCIAS; prox = it.next(), n++) {
      const o = ev.getOccurrenceDetails(prox);
      const comecoJS = o.startDate.isDate ? new Date(`${dataISO(o.startDate)}T00:00:00Z`) : o.startDate.toJSDate();
      if (comecoJS >= new Date(+ate + 86_400_000)) break;
      if (cancelado(o.item.component)) continue;
      if (toca(o.startDate, o.endDate)) {
        saida.push(montar(o.item, o.startDate, o.endDate, `${ev.uid}_${o.recurrenceId.toString()}`));
      }
    }
  }
  return saida.sort((a, b) => a.inicio.localeCompare(b.inicio));
}

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const resposta = (corpo: unknown, status = 200) =>
  new Response(JSON.stringify(corpo), { status, headers: { ...CORS, "Content-Type": "application/json" } });

if (typeof Deno !== "undefined" && import.meta.main) {
  Deno.serve(async (req) => {
    if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
    try {
      const jwt = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
      const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!);
      const { data, error } = await sb.auth.getUser(jwt);
      const dona = Deno.env.get("AGENDA_DONA_ID");
      if (error || !data.user || !dona || data.user.id !== dona) return resposta({ erro: "Sem permissão." }, 403);

      const url = Deno.env.get("GOOGLE_ICAL_URL");
      if (!url) return resposta({ erro: "Endereço da Google Agenda não configurado." }, 503);

      const { de, ate } = await req.json().catch(() => ({}));
      const ini = new Date(de), fim = new Date(ate);
      if (isNaN(+ini) || isNaN(+fim) || fim <= ini || +fim - +ini > 120 * 86_400_000) {
        return resposta({ erro: "Intervalo inválido (máximo de 120 dias)." }, 400);
      }

      const r = await fetch(url);
      // Não repassa o endereço nem o corpo da resposta: só o código HTTP.
      if (!r.ok) return resposta({ erro: `A Google Agenda respondeu ${r.status}.` }, 502);
      return resposta({ eventos: expandir(await r.text(), ini, fim) });
    } catch {
      return resposta({ erro: "Não deu para ler a Google Agenda." }, 500);
    }
  });
}
