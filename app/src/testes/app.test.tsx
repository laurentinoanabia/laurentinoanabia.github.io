// @vitest-environment jsdom
import { describe, expect, it, beforeEach, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { dataPorExtenso, saudacao } from "../lib/datas";
import { areasProntas, moduloAtivo, MODULOS, TABELAS } from "../lib/modulos";
import { aplicarTema, temaSalvo } from "../lib/tema";
import { readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

// O teste não depende das variáveis do build: simula um build sem Supabase configurado.
vi.mock("../lib/supabase", () => ({ configurado: false, supabase: null, previa: false }));

beforeEach(() => {
  localStorage.clear();
  window.matchMedia = ((q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {} })) as never;
});

describe("datas", () => {
  it("saúda conforme a hora", () => {
    expect(saudacao(new Date(2026, 11, 16, 8))).toBe("Bom dia");
    expect(saudacao(new Date(2026, 11, 16, 14))).toBe("Boa tarde");
    expect(saudacao(new Date(2026, 11, 16, 21))).toBe("Boa noite");
  });
  it("escreve a data por extenso em português", () => {
    expect(dataPorExtenso(new Date(2026, 11, 16))).toBe("Quarta-feira, 16 de dezembro de 2026");
  });
});

describe("tema", () => {
  it("salva a escolha e liga a classe dark", () => {
    aplicarTema("escuro");
    expect(temaSalvo()).toBe("escuro");
    expect(document.documentElement.classList.contains("dark")).toBe(true);
    aplicarTema("claro");
    expect(document.documentElement.classList.contains("dark")).toBe(false);
  });
});

describe("módulos e banco", () => {
  it("mostra só módulos prontos, agrupados por área", () => {
    expect(areasProntas().map((a) => [a.area, a.modulos.map((m) => m.nome)])).toEqual([
      ["", ["Hoje"]], ["Organização", ["Tarefas", "Calendário", "Projetos", "Notas"]], ["Estudos", ["Faculdade", "Cursos e leituras"]],
      ["Carreira", ["Sala de Ações", "Processos seletivos"]], ["Finanças", ["Finanças"]], ["Vida pessoal", ["Hábitos", "Metas"]]]);
    expect(new Set(MODULOS.map((m) => m.rota)).size).toBe(MODULOS.length);
  });
  it("acende só o item mais específico da navegação", () => {
    expect(moduloAtivo("/")).toBe("/");
    expect(moduloAtivo("/planejamento/t/abc")).toBe("/planejamento");
    expect(moduloAtivo("/planejamento/calendario/2026-12-23")).toBe("/planejamento/calendario");
    expect(moduloAtivo("/faculdade/estudo")).toBe("/faculdade");
    expect(moduloAtivo("/nao-existe")).toBeNull();
  });
  it("a exportação cobre exatamente as tabelas protegidas das migrações", () => {
    const pasta = resolve(process.cwd(), "../supabase/migrations");
    const sql = readdirSync(pasta).sort().map((f) => readFileSync(resolve(pasta, f), "utf8")).join("\n");
    const protegidas = [...sql.matchAll(/tabelas text\[\] := array\[([\s\S]*?)\];/g)].flatMap((b) => [...b[1].matchAll(/'(\w+)'/g)].map((m) => m[1])).sort();
    const criadas = [...sql.matchAll(/create table public\.(\w+)/g)].map((m) => m[1]).sort();
    expect(protegidas).toEqual(criadas);
    expect([...TABELAS].sort()).toEqual(criadas);
  });
});

describe("sem Supabase configurado", () => {
  it("mostra que o app não está conectado, sem tela de login falsa", async () => {
    const { App } = await import("../App");
    const { ProvedorSessao } = await import("../lib/sessao");
    render(<ProvedorSessao><App /></ProvedorSessao>);
    expect(screen.getByText("Ainda não conectado ao banco")).toBeTruthy();
    expect(screen.queryByLabelText("Senha")).toBeNull();
  });
});
