import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "./supabase";
import { lerSecoes, type Secao } from "../modulos/visao/visao-logica";
import { aplicarTema, seguirSistema, temaSalvo, type Tema } from "./tema";

export type Perfil = { display_name: string | null; course: string | null; institution: string | null };

type Estado = {
  carregando: boolean;
  sessao: Session | null;
  perfil: Perfil | null;
  tema: Tema;
  recolhida: boolean;
  secoes: Secao[];
  erroSync: string | null;
  mudarTema: (t: Tema) => void;
  mudarRecolhida: (v: boolean) => void;
  mudarSecoes: (s: Secao[]) => void;
  salvarPerfil: (p: Perfil) => Promise<string | null>;
  sair: (todos?: boolean) => Promise<void>;
};

const Ctx = createContext<Estado | null>(null);
const CHAVE_RECOLHIDA = "anaos.lateral-recolhida";

export function ProvedorSessao({ children }: { children: ReactNode }) {
  const [carregando, setCarregando] = useState(Boolean(supabase));
  const [sessao, setSessao] = useState<Session | null>(null);
  const [perfil, setPerfil] = useState<Perfil | null>(null);
  const [tema, setTema] = useState<Tema>(temaSalvo);
  const [recolhida, setRecolhida] = useState(() => localStorage.getItem(CHAVE_RECOLHIDA) === "1");
  const [secoes, setSecoes] = useState<Secao[]>(() => lerSecoes(null));
  const [erroSync, setErroSync] = useState<string | null>(null);
  const temaRef = useRef(tema);
  temaRef.current = tema;

  useEffect(() => seguirSistema(() => temaRef.current), []);

  // Sessão do Supabase Auth: a página só mostra dados quando há sessão válida.
  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => { setSessao(data.session); setCarregando(false); });
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSessao(s));
    return () => data.subscription.unsubscribe();
  }, []);

  // Ao entrar, o banco é a fonte das preferências e do perfil (sincroniza iPad e computador).
  useEffect(() => {
    if (!supabase || !sessao) { setPerfil(null); return; }
    let vivo = true;
    (async () => {
      const [pr, pf] = await Promise.all([
        supabase.from("user_preferences").select("theme, sidebar_collapsed, dashboard_sections").maybeSingle(),
        supabase.from("profiles").select("display_name, course, institution").maybeSingle(),
      ]);
      if (!vivo) return;
      if (pr.error || pf.error) { setErroSync((pr.error ?? pf.error)!.message); return; }
      setErroSync(null);
      if (pr.data) {
        aplicarTema(pr.data.theme as Tema); setTema(pr.data.theme as Tema);
        setRecolhida(pr.data.sidebar_collapsed);
        setSecoes(lerSecoes(pr.data.dashboard_sections));
        localStorage.setItem(CHAVE_RECOLHIDA, pr.data.sidebar_collapsed ? "1" : "0");
      }
      setPerfil(pf.data ?? { display_name: null, course: null, institution: null });
    })();
    return () => { vivo = false; };
  }, [sessao?.user.id]);

  const gravarPreferencia = useCallback(async (campos: Record<string, unknown>) => {
    if (!supabase || !sessao) return;
    const { error } = await supabase.from("user_preferences").upsert({ user_id: sessao.user.id, ...campos });
    setErroSync(error ? error.message : null);
  }, [sessao]);

  const mudarTema = useCallback((t: Tema) => {
    aplicarTema(t); setTema(t); void gravarPreferencia({ theme: t });
  }, [gravarPreferencia]);

  const mudarRecolhida = useCallback((v: boolean) => {
    localStorage.setItem(CHAVE_RECOLHIDA, v ? "1" : "0"); setRecolhida(v);
    void gravarPreferencia({ sidebar_collapsed: v });
  }, [gravarPreferencia]);

  const mudarSecoes = useCallback((s: Secao[]) => {
    setSecoes(s); void gravarPreferencia({ dashboard_sections: s });
  }, [gravarPreferencia]);

  const salvarPerfil = useCallback(async (p: Perfil) => {
    if (!supabase || !sessao) return "Sem conexão com o banco.";
    const { error } = await supabase.from("profiles").upsert({ user_id: sessao.user.id, ...p });
    if (!error) setPerfil(p);
    return error ? error.message : null;
  }, [sessao]);

  const sair = useCallback(async (todos = false) => {
    if (supabase) await supabase.auth.signOut({ scope: todos ? "global" : "local" });
  }, []);

  return (
    <Ctx.Provider value={{ carregando, sessao, perfil, tema, recolhida, secoes, erroSync, mudarTema, mudarRecolhida, mudarSecoes,
                           salvarPerfil, sair }}>
      {children}
    </Ctx.Provider>
  );
}

export function useSessao(): Estado {
  const c = useContext(Ctx);
  if (!c) throw new Error("useSessao fora do ProvedorSessao");
  return c;
}

