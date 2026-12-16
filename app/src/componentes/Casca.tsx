import { useCallback, useEffect, useState, type ReactNode } from "react";
import { LogOut, Menu, Monitor, Moon, PanelLeftClose, PanelLeftOpen, Plus, Search, Sun, X } from "lucide-react";
import { MODULOS } from "../lib/modulos";
import { href } from "../lib/rotas";
import { useSessao } from "../lib/sessao";
import type { Tema } from "../lib/tema";
import { Busca, Captura, useAtalhos } from "./Comandos";
import { Falha } from "./Falha";
import { Marca } from "./ui";

const PROXIMO: Record<Tema, Tema> = { sistema: "claro", claro: "escuro", escuro: "sistema" };
const ICONE_TEMA = { sistema: Monitor, claro: Sun, escuro: Moon };
const NOME_TEMA = { sistema: "Tema do sistema", claro: "Tema claro", escuro: "Tema escuro" };

function ativo(rota: string, atual: string) {
  return rota === "/" ? atual === "/" : atual === rota || atual.startsWith(rota + "/");
}

export function Casca({ rota, children }: { rota: string; children: ReactNode }) {
  const { sessao, perfil, tema, recolhida, mudarTema, mudarRecolhida, sair, erroSync } = useSessao();
  const [gaveta, setGaveta] = useState(false);
  const [busca, setBusca] = useState(false);
  const [captura, setCaptura] = useState(false);
  useEffect(() => { setGaveta(false); setBusca(false); setCaptura(false); }, [rota]);
  useAtalhos(useCallback(() => { setCaptura(false); setBusca(true); }, []));
  const mac = /Mac|iPad|iPhone/.test(navigator.platform || navigator.userAgent);

  const nome = perfil?.display_name || sessao?.user.email || (__PREVIA__ ? "Prévia local" : "");
  const IconeTema = ICONE_TEMA[tema];
  const estreita = recolhida && !gaveta;

  const lateral = (
    <div className="flex h-full flex-col gap-1 p-3">
      <div className={`flex h-12 items-center ${estreita ? "justify-center" : "justify-between pl-2"}`}>
        <a href={href("/")} aria-label="ANA OS, visão geral"><Marca pequena={estreita} /></a>
        {gaveta ? (
          <button onClick={() => setGaveta(false)} aria-label="Fechar menu" className="grid size-11 place-items-center rounded-lg text-suave hover:bg-cartao"><X size={20} /></button>
        ) : !estreita && (
          <button onClick={() => mudarRecolhida(true)} aria-label="Recolher barra lateral" title="Recolher"
                  className="hidden size-9 place-items-center rounded-lg text-suave hover:bg-cartao lg:grid"><PanelLeftClose size={18} /></button>
        )}
      </div>
      <div className={`mt-1 flex gap-1.5 ${estreita ? "flex-col items-center" : ""}`}>
        <button onClick={() => { setGaveta(false); setBusca(true); }} aria-label="Buscar" title={estreita ? "Buscar" : undefined}
                className={`flex min-h-11 items-center gap-3 rounded-lg border border-borda bg-cartao text-[15px] text-suave hover:text-texto ${estreita ? "size-11 justify-center" : "flex-1 px-3"}`}>
          <Search size={18} />{!estreita && <><span className="flex-1 text-left">Buscar</span><kbd className="hidden text-xs lg:inline">{mac ? "⌘K" : "Ctrl K"}</kbd></>}
        </button>
        <button onClick={() => { setGaveta(false); setCaptura(true); }} aria-label="Captura rápida" title="Captura rápida"
                className="grid size-11 shrink-0 place-items-center rounded-lg bg-gradient-to-br from-azul to-violeta text-white hover:brightness-110"><Plus size={20} /></button>
      </div>
      <nav aria-label="Módulos" className="mt-2 flex flex-1 flex-col gap-0.5">
        {MODULOS.filter((m) => m.pronto).map((m) => {
          const a = ativo(m.rota, rota);
          return (
            <a key={m.rota} href={href(m.rota)} aria-current={a ? "page" : undefined} title={estreita ? m.nome : undefined}
               className={`flex min-h-11 items-center gap-3 rounded-lg px-3 text-[15px] transition ${estreita ? "justify-center" : ""} ${
                 a ? "bg-cartao font-medium text-texto shadow-[0_0_0_1px_var(--color-borda)]" : "text-suave hover:bg-cartao/70 hover:text-texto"}`}>
              <m.icone size={19} className={a ? "text-azul" : ""} />
              {!estreita && <span className="truncate">{m.nome}</span>}
            </a>
          );
        })}
      </nav>
      {estreita && (
        <button onClick={() => mudarRecolhida(false)} aria-label="Expandir barra lateral" title="Expandir"
                className="mx-auto hidden size-11 place-items-center rounded-lg text-suave hover:bg-cartao lg:grid"><PanelLeftOpen size={19} /></button>
      )}
      <div className="mt-2 border-t border-borda pt-3">
        <button onClick={() => mudarTema(PROXIMO[tema])} title={NOME_TEMA[tema]} aria-label={`${NOME_TEMA[tema]}. Trocar tema`}
                className={`flex min-h-11 w-full items-center gap-3 rounded-lg px-3 text-[15px] text-suave hover:bg-cartao hover:text-texto ${estreita ? "justify-center" : ""}`}>
          <IconeTema size={19} />{!estreita && <span>{NOME_TEMA[tema]}</span>}
        </button>
        {(sessao || __PREVIA__) && (
          <div className={`mt-1 flex items-center gap-2 rounded-lg px-2 py-2 ${estreita ? "flex-col" : ""}`}>
            <a href={href("/configuracoes")} title="Perfil" className="flex min-w-0 flex-1 items-center gap-2.5 rounded-lg">
              <span className="grid size-8 shrink-0 place-items-center rounded-full bg-gradient-to-br from-azul to-violeta text-sm font-semibold text-white">
                {(nome || "?").charAt(0).toUpperCase()}
              </span>
              {!estreita && <span className="truncate text-sm">{nome}</span>}
            </a>
            {sessao && (
              <button onClick={() => sair()} aria-label="Sair" title="Sair"
                      className="grid size-11 shrink-0 place-items-center rounded-lg text-suave hover:bg-cartao hover:text-texto"><LogOut size={18} /></button>
            )}
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div className="flex min-h-full">
      {/* Computador e iPad na horizontal: barra fixa, recolhível. */}
      <aside className={`sticky top-0 hidden h-dvh shrink-0 border-r border-borda bg-lateral transition-[width] lg:block ${recolhida ? "w-[76px]" : "w-64"}`}>
        {lateral}
      </aside>
      {/* iPad na vertical e celular: gaveta. */}
      {gaveta && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <button aria-label="Fechar menu" className="absolute inset-0 bg-black/40" onClick={() => setGaveta(false)} />
          <aside className="absolute inset-y-0 left-0 w-72 max-w-[85vw] border-r border-borda bg-lateral shadow-xl">{lateral}</aside>
        </div>
      )}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center gap-2 border-b border-borda bg-fundo/90 px-3 backdrop-blur lg:hidden">
          <button onClick={() => setGaveta(true)} aria-label="Abrir menu" className="grid size-11 place-items-center rounded-lg hover:bg-cartao"><Menu size={22} /></button>
          <Marca />
          <span className="flex-1" />
          <button onClick={() => setBusca(true)} aria-label="Buscar" className="grid size-11 place-items-center rounded-lg hover:bg-cartao"><Search size={20} /></button>
          <button onClick={() => setCaptura(true)} aria-label="Captura rápida" className="grid size-11 place-items-center rounded-lg text-azul hover:bg-cartao"><Plus size={22} /></button>
        </header>
        {__PREVIA__ && (
          <p className="border-b border-borda bg-violeta/10 px-5 py-2 text-sm text-violeta">
            Prévia local, sem banco: nada aqui é salvo. Este modo não existe na versão publicada.
          </p>
        )}
        {erroSync && <p role="alert" className="border-b border-borda px-5 py-2 text-sm text-erro">Falha ao sincronizar com o banco: {erroSync}</p>}
        {busca && <Busca aoFechar={() => setBusca(false)} />}
        {captura && <Captura aoFechar={() => setCaptura(false)} />}
        <main className="mx-auto w-full max-w-6xl flex-1 px-5 py-6 sm:px-8 sm:py-8"><Falha chave={rota}>{children}</Falha></main>
      </div>
    </div>
  );
}
