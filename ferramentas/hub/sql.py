"""Gera o SQL (Postgres/Supabase) das tabelas privadas a partir de esquema/entidades.yaml.

Usado na Fase 6. Nada aqui se conecta a banco nenhum: só imprime o SQL para revisão.
Regras de segurança embutidas:
- toda tabela tem a coluna `dona` (o usuário autenticado) e Row Level Security ligada;
- as políticas só deixam a dona ler, criar, alterar e apagar as próprias linhas;
- nenhuma política dá acesso ao papel anônimo: o site público nunca lê o banco direto.
"""
from __future__ import annotations

import yaml

from .modelo import ESQUEMA

TIPOS = {"texto": "text", "markdown": "text", "data": "date", "numero": "numeric", "url": "text",
         "bool": "boolean", "enum": "text", "lista": "jsonb", "ref": "text", "refs": "jsonb"}


def _q(s: str) -> str:
    return "'" + s.replace("'", "''") + "'"


def gerar_sql() -> str:
    esquema = yaml.safe_load(ESQUEMA.read_text(encoding="utf-8"))["entidades"]
    out = ["-- Gerado por ferramentas/dados.py sql a partir de esquema/entidades.yaml. Não edite à mão.",
           "begin;", ""]
    fks = []
    for ent, d in esquema.items():
        cols = ["  id text primary key",
                "  dona uuid not null default auth.uid() references auth.users(id) on delete cascade",
                "  publico boolean not null default false",
                "  tags jsonb not null default '[]'::jsonb",
                "  relacionados jsonb not null default '[]'::jsonb",
                "  criado_em timestamptz not null default now()",
                "  atualizado_em timestamptz not null default now()"]
        for nome, c in d["campos"].items():
            col = f"  {nome} {TIPOS[c['tipo']]}"
            if c.get("obrigatorio"):
                col += " not null"
            if c["tipo"] == "enum":
                col += f" check ({nome} in ({', '.join(_q(v) for v in c['valores'])}))"
            if c["tipo"] == "ref" and c.get("alvo"):
                acao = "restrict" if c.get("obrigatorio") else "set null"
                fks.append(f"alter table {ent} add constraint {ent}_{nome}_fk foreign key ({nome}) "
                           f"references {c['alvo']}(id) on delete {acao};")
            cols.append(col)
        out.append(f"create table if not exists {ent} (\n" + ",\n".join(cols) + "\n);")
        out.append(f"alter table {ent} enable row level security;")
        for acao, clausula in (("select", "using"), ("insert", "with check"), ("update", "using (dona = auth.uid()) with check"), ("delete", "using")):
            out.append(f"create policy {ent}_{acao}_dona on {ent} for {acao} to authenticated "
                       f"{clausula} (dona = auth.uid());")
        out.append("")
    # chaves estrangeiras no fim: há referências cruzadas (cursos <-> certificados)
    out.extend(fks)
    out.append("")
    out.append("commit;")
    return "\n".join(out)
