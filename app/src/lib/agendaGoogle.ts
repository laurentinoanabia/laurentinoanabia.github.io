import { useEffect, useState } from "react";
import { supabase } from "./supabase";
import { somarDias } from "./datas";
import type { Evento } from "./tipos";

/* Google Agenda, só leitura. A função `agenda-google` do Supabase lê o endereço secreto iCal (que fica no
   segredo da função, nunca aqui) e devolve os eventos do intervalo pedido. Nada é gravado no banco: o que
   aparece é sempre o que está no Google. Se a função não estiver instalada, o calendário segue como antes. */

export type EventoGoogle = {
  uid: string; titulo: string; inicio: string; fim: string | null; dia_inteiro: boolean; local: string | null; notas: string | null;
};
export type EventoExibido = Evento & { origem?: "google" | "carreira"; rota?: string };

const meiaNoite = (data: string) => new Date(`${data}T00:00`).toISOString();

/** Converte para o formato da tela. Dia inteiro chega como data local (AAAA-MM-DD). */
export function paraEvento(g: EventoGoogle): EventoExibido {
  return {
    id: `google:${g.uid}`, origem: "google", title: g.titulo, all_day: g.dia_inteiro,
    starts_at: g.dia_inteiro ? meiaNoite(g.inicio) : g.inicio,
    ends_at: g.fim ? (g.dia_inteiro ? meiaNoite(g.fim) : g.fim) : null,
    location: g.local, notes: g.notas, recurrence: null, subject_id: null, project_id: null, created_at: "",
  };
}

/** Eventos da Google Agenda entre dois dias locais (inclusive). `ativo` false = função não instalada. */
export function useAgendaGoogle(primeiro: string, ultimo: string) {
  const [eventos, setEventos] = useState<EventoExibido[]>([]);
  const [erro, setErro] = useState<string | null>(null);
  useEffect(() => {
    if (!supabase) return;
    let vivo = true;
    supabase.functions.invoke("agenda-google", { body: { de: meiaNoite(primeiro), ate: meiaNoite(somarDias(ultimo, 1)) } })
      .then(async ({ data, error }) => {
        if (!vivo) return;
        if (error) {
          const status = (error as { context?: Response }).context?.status;
          // 404: função não instalada. Fica quieto, o calendário funciona sem ela.
          if (status === 404) { setEventos([]); setErro(null); return; }
          let motivo = error.message;
          try { motivo = (await (error as { context: Response }).context.json()).erro ?? motivo; } catch { /* sem corpo */ }
          setErro(`Google Agenda: ${motivo}`); return;
        }
        setEventos(((data?.eventos ?? []) as EventoGoogle[]).map(paraEvento)); setErro(null);
      });
    return () => { vivo = false; };
  }, [primeiro, ultimo]);
  return { eventos, erro };
}
