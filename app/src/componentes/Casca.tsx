import { useCallback, useEffect, useState, type ReactNode } from "react";
import { CalendarDays, ListTodo, LogOut, Menu, Monitor, Moon, PanelLeftClose, PanelLeftOpen, Plus, Search, Settings, Star, Sun, type LucideIcon } from "lucide-react";
import { useTabela } from "../lib/dados";
import { areasProntas, moduloAtivo } from "../lib/modulos";
import { href } from "../lib/rotas";
import type { Nota, Projeto } from "../lib/tipos";
import { useSessao } from "../lib/sessao";
import type { Tema } from "../lib/tema";
import { Busca, Caixa, Captura, useAtalhos } from "./Comandos";
import { Falha } from "./Falha";
import { Recados } from "./Recado";
import { Marca } from "./ui";

const PROXIMO: Record<Tema, Tema> = { sistema: "claro", claro: "escuro", escuro: "sistema" };
const ICONE_TEMA = { sistema: Monitor, claro: Sun, escuro: Moon };
const NOME_TEMA = { sistema: "Tema do sistema", claro: "Tema claro", escuro: "Tema escuro" };
const AREAS = areasProntas();

/** Projetos e notas marcados com estrela: projetos primeiro, no máximo 6. */
function useFavoritos() {
  const { itens: p } = useTabela<Projeto>("projects", "title"), { itens: n } = useTabela<Nota>("knowledge_notes", "title");
  return [...p.filter((x) => x.favorite).map((x) => ({ rota: `/projetos/p/${x.id}`, nome: x.title })),
          ...n.filter((x) => x.favorite).map((x) => ({ rota: `/conhecimento/n/${x.id}`, nome: x.title }))].slice(0, 6);
}

type Camada = "busca" | "captura" | "mais" | null;

/* A capa da agenda: barra lateral no computador, barra inferior no celular e no iPad em pé. */
export function Casca({ rota, children }: { rota: string; children: ReactNode }) {
  const { sessao, perfil, tema, recolhida, mudarTema, mudarRecolhida, sair, erroSync } = useSessao();
  const [camada, setCamada] = useState<Camada>(null);
  const favoritos = useFavoritos();
  const fechar = useCallback(() => setCamada(null), []);
  useEffect(() => { setCamada(null); window.scrollTo(0, 0); }, [rota]);
  useAtalhos(useCallback(() => setCamada("busca"), []));
  const mac = /Mac|iPad|iPhone/.test(navigator.platform || navigator.userAgent);

  const nome = perfil?.display_name || sessao?.user.email || (__PREVIA__ ? "Prévia local" : "");
  const IconeTema = ICONE_TEMA[tema];
  const ativo = moduloAtivo(rota);

  // Aba do índice: o item ativo tem a cor da página e encosta nela.
  const classe = (a: boolean) => `flex min-h-11 items-center gap-3 rounded-l-lg text-[15.5px] ${recolhida ? "justify-center" : "px-3.5"} ${
    a ? "bg-fundo font-semibold text-destaque" : "text-sobre-capa hover:bg-white/8"}`;
  const item = (para: string, I: LucideIcon, texto: string) => (
    <a key={para} href={href(para)} aria-current={ativo === para ? "page" : undefined} title={recolhida ? texto : undefined} aria-label={recolhida ? texto : undefined}
       className={classe(ativo === para)}><I size={19} strokeWidth={1.7} className="shrink-0" />{!recolhida && <span className="truncate">{texto}</span>}</a>
  );
  const aba = (para: string, I: LucideIcon, texto: string) => (
    <a key={para} href={href(para)} aria-current={ativo === para ? "page" : undefined}
       className={`flex min-h-13 flex-col items-center justify-center gap-0.5 rounded-lg text-[13px] ${ativo === para ? "bg-fundo font-semibold text-destaque" : ""}`}>
      <I size={20} strokeWidth={1.7} />{texto}</a>
  );
  const linha = "flex min-h-12 w-full items-center gap-3.5 rounded-lg px-3 text-left text-base hover:bg-lateral";

  return (
    <div className="flex min-h-full">
      <aside className={`capa sticky top-0 hidden h-dvh shrink-0 flex-col overflow-y-auto bg-capa pb-3 pt-5 text-sobre-capa transition-[width] lg:flex ${recolhida ? "w-[72px] pl-2.5" : "w-62 pl-3.5"}`}>
        <div className={`flex items-center pb-4 ${recolhida ? "justify-center pr-2.5" : "justify-between pl-3.5 pr-3.5"}`}>
          <a href={href("/")} aria-label="Ana OS, página de hoje"><Marca pequena={recolhida} naCapa /></a>
          {!recolhida && <button onClick={() => mudarRecolhida(true)} aria-label="Recolher barra lateral" title="Recolher" className="grid size-9 place-items-center rounded-lg hover:bg-white/8"><PanelLeftClose size={18} /></button>}
        </div>
        <div className={`flex gap-2 ${recolhida ? "flex-col items-center pr-2.5" : "pr-3.5"}`}>
          <button onClick={() => setCamada("busca")} aria-label="Buscar" title={recolhida ? "Buscar" : undefined}
                  className={`flex min-h-11 items-center gap-3 rounded-lg border border-sobre-capa/30 text-[15px] hover:border-sobre-capa/60 ${recolhida ? "size-11 justify-center" : "flex-1 px-3"}`}>
            <Search size={18} />{!recolhida && <><span className="flex-1 text-left">Buscar</span><kbd className="font-sans text-xs text-capa-suave">{mac ? "⌘K" : "Ctrl K"}</kbd></>}
          </button>
          <button onClick={() => setCamada("captura")} aria-label="Captura rápida" title="Captura rápida"
                  className="grid size-11 shrink-0 place-items-center rounded-lg bg-rose text-sobre-rose hover:bg-white"><Plus size={20} /></button>
        </div>
        <nav aria-label="Módulos" className="mt-3 flex-1">
          {AREAS.map(({ area, modulos }) => (
            <div key={area} className={area && recolhida ? "mt-2 border-t border-sobre-capa/20 pt-2" : ""}>
              {area && !recolhida && <p className="px-3.5 pb-1 pt-3.5 text-[13.5px] text-capa-suave">{area}</p>}
              {modulos.map((m) => item(m.rota, m.icone, m.nome))}
            </div>
          ))}
          {favoritos.length > 0 && !recolhida && (
            <div>
              <p className="px-3.5 pb-1 pt-3.5 text-[13.5px] text-capa-suave">Favoritos</p>
              {favoritos.map((f) => <a key={f.rota} href={href(f.rota)} title={f.nome} className="mr-3.5 flex min-h-10 items-center gap-3 rounded-lg px-3.5 text-[15px] hover:bg-white/8">
                <Star size={15} strokeWidth={1.7} className="mx-0.5 shrink-0" /><span className="truncate">{f.nome}</span></a>)}
            </div>
          )}
        </nav>
        <div className="mt-4">
          {recolhida && <button onClick={() => mudarRecolhida(false)} aria-label="Expandir barra lateral" title="Expandir" className={`${classe(false)} w-full`}><PanelLeftOpen size={19} /></button>}
          <button onClick={() => mudarTema(PROXIMO[tema])} title={NOME_TEMA[tema]} aria-label={`${NOME_TEMA[tema]}. Trocar tema`} className={`${classe(false)} w-full`}>
            <IconeTema size={19} strokeWidth={1.7} />{!recolhida && NOME_TEMA[tema]}</button>
          {item("/configuracoes", Settings, "Configurações")}
          {sessao && <button onClick={() => sair()} title={`Sair (${nome})`} aria-label="Sair" className={`${classe(false)} w-full`}><LogOut size={19} strokeWidth={1.7} />{!recolhida && "Sair"}</button>}
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center px-5 pb-1 pt-[calc(0.5rem+env(safe-area-inset-top))] sm:px-8 lg:hidden">
          <a href={href("/")} aria-label="Ana OS, página de hoje" className="flex min-h-11 flex-1 items-center"><Marca /></a>
          <button onClick={() => setCamada("busca")} aria-label="Buscar" className="-mr-3 grid size-11 place-items-center rounded-lg"><Search size={21} /></button>
        </header>
        {__PREVIA__ && <p className="border-b border-borda px-5 py-1.5 text-sm text-suave sm:px-8">Prévia local, sem banco: dados de exemplo, nada é salvo.</p>}
        {erroSync && <p role="alert" className="border-b border-borda px-5 py-2 text-sm text-erro sm:px-8">Falha ao sincronizar com o banco: {erroSync}</p>}
        <main className="mx-auto w-full max-w-6xl flex-1 px-5 pb-32 pt-4 sm:px-8 lg:px-12 lg:pb-16 lg:pt-10"><Falha chave={rota}>{children}</Falha></main>
      </div>

      <nav aria-label="Principal" className="capa fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 bg-capa px-1.5 pb-[calc(0.4rem+env(safe-area-inset-bottom))] pt-1.5 text-sobre-capa lg:hidden">
        {aba("/", Sun, "Hoje")}
        {aba("/planejamento", ListTodo, "Tarefas")}
        <button onClick={() => setCamada("captura")} aria-label="Captura rápida" className="grid place-items-center">
          <span className="grid size-12 place-items-center rounded-full bg-rose text-sobre-rose"><Plus size={24} /></span></button>
        {aba("/planejamento/calendario", CalendarDays, "Agenda")}
        <button onClick={() => setCamada("mais")} aria-haspopup="dialog" className="flex min-h-13 flex-col items-center justify-center gap-0.5 text-[13px]"><Menu size={20} strokeWidth={1.7} />Mais</button>
      </nav>

      {camada === "busca" && <Busca aoFechar={fechar} />}
      {camada === "captura" && <Captura aoFechar={fechar} />}
      {camada === "mais" && (
        <Caixa rotulo="Mais" aoFechar={fechar} embaixo>
          <div className="p-4">
            {AREAS.map(({ area, modulos }) => (
              <div key={area}>
                {area && <p className="px-3 pt-2.5 text-sm text-suave">{area}</p>}
                {modulos.map((m) => (
                  <a key={m.rota} href={href(m.rota)} onClick={fechar} aria-current={ativo === m.rota ? "page" : undefined}
                     className={`${linha} ${ativo === m.rota ? "bg-rose font-semibold text-sobre-rose hover:bg-rose" : ""}`}><m.icone size={20} strokeWidth={1.7} />{m.nome}</a>
                ))}
              </div>
            ))}
            {favoritos.length > 0 && <p className="px-3 pt-2.5 text-sm text-suave">Favoritos</p>}
            {favoritos.map((f) => <a key={f.rota} href={href(f.rota)} onClick={fechar} className={linha}><Star size={18} strokeWidth={1.7} className="mx-px shrink-0" /><span className="truncate">{f.nome}</span></a>)}
            <div className="mt-3 border-t border-borda pt-2">
              <a href={href("/configuracoes")} onClick={fechar} className={linha}><Settings size={20} strokeWidth={1.7} />Configurações</a>
              <button onClick={() => mudarTema(PROXIMO[tema])} className={linha}><IconeTema size={20} strokeWidth={1.7} />{NOME_TEMA[tema]}</button>
              {sessao && <button onClick={() => sair()} className={linha}><LogOut size={20} strokeWidth={1.7} />Sair</button>}
            </div>
          </div>
        </Caixa>
      )}
      <Recados />
    </div>
  );
}
