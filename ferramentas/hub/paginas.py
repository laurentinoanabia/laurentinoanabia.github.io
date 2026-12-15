"""Montagem das páginas públicas do Hub."""
from __future__ import annotations

import calendar
import shutil
from datetime import date
from pathlib import Path

from jinja2 import Environment, FileSystemLoader, select_autoescape
from markupsafe import Markup, escape

from .fontes import RAIZ, SALA_URL, Fontes

MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"]
# Mesmas cores de área do site da Sala de Ações, para que um ponto aqui e uma página lá falem a mesma língua.
CORES = {
    "fundamentalista": "#8a1c4b",
    "setorial": "#a35f0b",
    "analise-tecnica": "#2a4bab",
    "educacao-financeira": "#13735c",
    "atividades": "#5e4a6e",
}


class Erro(Exception):
    pass


def data_br(d: date | None) -> str:
    return d.strftime("%d/%m/%Y") if d else ""


def primeira_frase(t: str, limite: int = 240) -> str:
    """Primeira frase completa do resumo (sem cortar no meio da palavra)."""
    import re
    m = re.match(r"(.+?[.!?])(\s|$)", t)
    frase = m.group(1) if m else t
    if len(frase) > limite:
        frase = frase[:limite].rsplit(" ", 1)[0].rstrip(",;:") + "…"
    return frase


def mes_ano(d: date) -> str:
    return f"{MESES[d.month - 1]}/{d.year}"


def regua(f: Fontes, hoje: date) -> dict:
    """Régua de entregas: um ponto por trabalho datado, por mês, desde o ingresso."""
    inicio = date(2026, 3, 1)  # ingresso em 2026.1 (site.yaml da Sala de Ações: precisão de semestre)
    meses = (hoje.year - inicio.year) * 12 + hoje.month - inicio.month + 1
    L, X0, ALT, BASE = 1000, 8, 150, 120
    largura_mes = (L - 2 * X0) / meses
    itens = sorted((a for a in f.atividades.values() if a.data and a.data <= hoje), key=lambda a: a.data)
    pontos, ocupado = [], {}
    for a in itens:
        m = (a.data.year - inicio.year) * 12 + a.data.month - inicio.month
        dias = calendar.monthrange(a.data.year, a.data.month)[1]
        x = X0 + (m + (a.data.day - 0.5) / dias) * largura_mes
        coluna = round(x / 16)
        nivel = ocupado.get(coluna, 0)
        ocupado[coluna] = nivel + 1
        pontos.append({"a": a, "x": round(x, 1), "y": BASE - 15 - nivel * 16, "cor": CORES.get(a.area, "#5e4a6e")})
    marcas = []
    for i in range(meses + 1):
        ano, mes = divmod(inicio.month - 1 + i, 12)
        marcas.append({"x": round(X0 + i * largura_mes, 1), "rotulo": MESES[mes] if i < meses else "",
                       "meio": round(X0 + (i + 0.5) * largura_mes, 1), "ano": inicio.year + ano})
    usadas = []
    for p in pontos:
        if p["a"].area not in usadas:
            usadas.append(p["a"].area)
    return {
        "w": L, "h": ALT, "base": BASE, "x0": X0, "x1": L - X0, "pontos": pontos, "marcas": marcas,
        "hoje_x": round(X0 + (meses - 1 + hoje.day / calendar.monthrange(hoje.year, hoje.month)[1]) * largura_mes, 1),
        "legenda": [{"cor": CORES.get(a, "#5e4a6e"), "nome": f.areas.get(a, a)} for a in usadas],
        "total": len(pontos),
        "primeiro": mes_ano(itens[0].data) if itens else "",
        "ultimo": mes_ano(itens[-1].data) if itens else "",
        "inicio": mes_ano(inicio),
    }


def atividades_por_id(f: Fontes, ids: list[str], onde: str):
    faltam = [i for i in ids if i not in f.atividades]
    if faltam:
        raise Erro(f"{onde}: atividade inexistente na Sala de Ações: {', '.join(faltam)}")
    return [f.atividades[i] for i in ids]


def contexto(f: Fontes, hoje: date) -> dict:
    h = f.hub
    competencias = [{"nome": c["nome"], "evidencias": atividades_por_id(f, c.get("evidencias", []), c["nome"])}
                    for c in h.get("competencias", [])]
    estudos = []
    for e in h.get("estudos", []):
        estudos.append({**e, "atividades": atividades_por_id(f, e.get("atividades", []), e["nome"])})
    experiencias = []
    for x in h.get("experiencias", []):
        partes = [{"rotulo": p["rotulo"], "url": SALA_URL + p["caminho"]} for p in x.get("partes", [])]
        experiencias.append({**x, "partes": partes})
    return {
        "h": h,
        "hoje": hoje,
        "regua": regua(f, hoje),
        "experiencias": experiencias,
        "projetos": atividades_por_id(f, h.get("projetos", []), "projetos"),
        "estudos": estudos,
        "competencias": competencias,
        "areas": f.areas,
        "n_atividades": len(f.atividades),
        "sala_url": SALA_URL,
    }


def ambiente() -> Environment:
    env = Environment(loader=FileSystemLoader(RAIZ / "modelos"), autoescape=select_autoescape(["html"]),
                      trim_blocks=True, lstrip_blocks=True)
    env.filters["data"] = data_br
    env.filters["mes_ano"] = mes_ano
    env.filters["frase"] = primeira_frase
    return env


def construir(f: Fontes, destino: Path, hoje: date | None = None) -> int:
    hoje = hoje or date.today()
    if destino.exists():
        shutil.rmtree(destino)
    destino.mkdir(parents=True)
    shutil.copytree(RAIZ / "estatico", destino / "estatico")
    env = ambiente()
    ctx = contexto(f, hoje)
    paginas = {"index.html": "inicio.html", "404.html": "404.html"}
    for saida, modelo in paginas.items():
        (destino / saida).write_text(env.get_template(modelo).render(**ctx), encoding="utf-8")
    (destino / ".nojekyll").write_text("", encoding="utf-8")
    return len(paginas)
