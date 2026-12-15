"""Montagem das páginas públicas do Hub."""
from __future__ import annotations

import calendar
import shutil
from datetime import date
from pathlib import Path

from jinja2 import Environment, FileSystemLoader, select_autoescape
from markupsafe import Markup, escape

import json

from .fontes import RAIZ, SALA_URL, Fontes
from .modelo import Modelo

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


# Navegação do site. Enquanto uma seção não tem página própria, o link leva ao trecho da página inicial
# que já mostra esse conteúdo; nenhuma entrada aponta para página vazia.
# O portfólio público mora em /portfolio/; a raiz do domínio é o app privado (ANA OS).
PREFIXO = "/portfolio/"
PASTA = PREFIXO.strip("/")

SECOES = [
    ("Formação", PREFIXO + "formacao/"),
    ("Experiências", PREFIXO + "experiencias/"),
    ("Projetos", PREFIXO + "projetos/"),
    ("Atividades", PREFIXO + "atividades/"),
    ("Estudos", PREFIXO + "desenvolvimento/"),
    ("Cursos", PREFIXO + "cursos/"),
    ("Biblioteca", PREFIXO + "biblioteca/"),
    ("Competências", PREFIXO + "competencias/"),
    ("Contato", PREFIXO + "#contato"),
    ("Buscar", PREFIXO + "buscar/"),
]

ROTULOS = {"projetos": "Projeto", "cursos": "Curso", "atividades": "Atividade", "disciplinas": "Disciplina",
           "trilhas": "Estudo", "experiencias": "Experiência", "documentos": "Documento", "semestres": "Semestre",
           "competencias": "Competência", "referencias": "Referência", "certificados": "Certificado"}
EVIDENCIAS = ["projetos", "cursos", "atividades", "trilhas", "disciplinas", "experiencias"]


def matriz(m: Modelo) -> list[dict]:
    """Competências com as evidências ligadas, por tipo de registro. Nível só se a dona registrou."""
    linhas = []
    for c in sorted(m.de("competencias"), key=lambda c: (c["categoria"], c["nome"])):
        por_tipo = {e: m.ligados(c, e) for e in EVIDENCIAS}
        linhas.append({"c": c, "por_tipo": por_tipo, "total": sum(len(v) for v in por_tipo.values())})
    return linhas


def exportar(m: Modelo) -> dict:
    """hub.json para a busca: o índice do modelo com o endereço de cada registro e o nome do tipo."""
    dados = m.exportar()
    nomes = {r.id: r.titulo for r in m.registros.values()}
    for d in dados["registros"]:
        r = m.registros[d["id"]]
        d["pagina"] = link(r)
        d["tipo_nome"] = ROTULOS.get(r.entidade, r.entidade)
        d["competencias_nomes"] = [nomes[i] for i in d["ligacoes"] if i.startswith("competencias/")]
    return dados


# Entidades com página própria no Hub. As demais apontam para a própria url (Sala de Ações, GitHub, arquivo).
ROTAS = {
    "semestres": "formacao/{slug}/",
    "disciplinas": "formacao/disciplinas/{slug}/",
    "experiencias": "experiencias/{slug}/",
    "projetos": "projetos/{slug}/",
    "trilhas": "desenvolvimento/{slug}/",
}

# Campos do estudo de caso, na ordem de leitura. Campo vazio não aparece.
CASO = [
    ("contexto", "Contexto"), ("problema", "Problema ou pergunta"), ("objetivo", "Objetivo"),
    ("metodologia", "Metodologia"), ("desenvolvimento", "Desenvolvimento"),
    ("resultados", "Resultados"), ("aprendizados", "Aprendizados"),
]


def progresso(t) -> dict:
    """Progresso de uma trilha: só quando há horas planejadas e estudadas registradas."""
    plan, feito = t.get("carga_planejada"), t.get("horas_estudadas")
    if plan and feito is not None:
        return {"pct": min(100, round(100 * feito / plan)), "plan": plan, "feito": feito}
    return {"pct": None, "plan": plan, "feito": feito}


def calendario(itens) -> list[dict]:
    """Um mês por bloco, semanas de segunda a domingo, com os itens de cada dia."""
    por_dia = {}
    for r in itens:
        por_dia.setdefault(r["data"], []).append(r)
    meses = sorted({(d.year, d.month) for d in por_dia}, reverse=True)
    saida = []
    for ano, mes in meses:
        semanas = []
        for semana in calendar.Calendar(0).monthdatescalendar(ano, mes):
            semanas.append([{"dia": d.day if d.month == mes else None, "data": d, "itens": por_dia.get(d, [])}
                            for d in semana])
        saida.append({"rotulo": f"{NOMES_MES[mes - 1]} de {ano}", "semanas": semanas})
    return saida


NOMES_MES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro",
             "outubro", "novembro", "dezembro"]


def link(r) -> str:
    rota = ROTAS.get(r.entidade)
    return PREFIXO + rota.format(slug=r.slug) if rota else (r.get("url") or "")


def md(t) -> Markup:
    import markdown
    return Markup(markdown.markdown(str(t or ""), extensions=["extra"]))


def contexto(f: Fontes, m: Modelo, hoje: date) -> dict:
    def por_data(lst):
        return sorted(lst, key=lambda r: r.get("data") or date.min, reverse=True)
    semestres = sorted(m.de("semestres"), key=lambda r: r["ordem"])
    formacao = [{"semestre": s, "disciplinas": sorted(m.ligados(s, "disciplinas"), key=lambda d: d["nome"])}
                for s in semestres]
    competencias = [{"nome": c["nome"], "evidencias": [m.registros[i] for i in c["evidencias"]]}
                    for c in sorted(m.de("competencias"), key=lambda c: c["nome"])]
    datados = [r for e in ("projetos", "atividades", "cursos") for r in m.de(e) if r.get("data") and r.get("url")]
    return {
        "p": m.perfil,
        "secoes": SECOES,
        "indicadores": [i for i in m.indicadores() if i["valor"]],
        "recentes": por_data(datados)[:6],
        "hoje": hoje,
        "regua": regua(f, hoje),
        "formacao": formacao,
        "experiencias": [x for x in m.de("experiencias") if x.get("destaque")],
        "todas_experiencias": sorted(m.de("experiencias"), key=lambda x: (x["status"] != "em andamento", x["nome"])),
        "projetos": por_data([x for x in m.de("projetos") if x.get("destaque")]),
        "trilhas": sorted(m.de("trilhas"), key=lambda t: t["nome"]),
        "competencias": competencias,
        "n_projetos": len(m.de("projetos")),
        "sala_url": SALA_URL,
        "registros": m.registros,
    }


def ambiente() -> Environment:
    env = Environment(loader=FileSystemLoader(RAIZ / "modelos"), autoescape=select_autoescape(["html"]),
                      trim_blocks=True, lstrip_blocks=True)
    env.filters["data"] = data_br
    env.filters["mes_ano"] = mes_ano
    env.filters["frase"] = primeira_frase
    env.filters["link"] = link
    env.filters["md"] = md
    env.filters["progresso"] = progresso
    env.globals["raiz"] = PREFIXO
    return env


def redirecionar(arquivo: Path, para: str) -> None:
    arquivo.parent.mkdir(parents=True, exist_ok=True)
    arquivo.write_text(
        '<!DOCTYPE html>\n<html lang="pt-BR"><head><meta charset="utf-8">'
        f'<meta http-equiv="refresh" content="0; url={para}"><link rel="canonical" href="{para}">'
        f'<meta name="robots" content="noindex"><title>Endereço novo</title></head>'
        f'<body><p>Esta página mudou para <a href="{para}">{para}</a>.</p></body></html>\n',
        encoding="utf-8")


def construir(f: Fontes, m: Modelo, destino: Path, hoje: date | None = None) -> int:
    hoje = hoje or date.today()
    if destino.exists():
        shutil.rmtree(destino)
    raiz_site, destino = destino, destino / PASTA
    destino.mkdir(parents=True)
    shutil.copytree(RAIZ / "estatico", destino / "estatico")
    env = ambiente()
    ctx = contexto(f, m, hoje)
    por_data = lambda lst: sorted(lst, key=lambda r: r.get("data") or date.min, reverse=True)  # noqa: E731
    paginas = [("index.html", "inicio.html", {}), ("404.html", "404.html", {}),
               ("formacao/index.html", "formacao.html", {}),
               ("experiencias/index.html", "experiencias.html", {}),
               ("projetos/index.html", "projetos.html", {"todos": por_data(m.de("projetos"))}),
               ("desenvolvimento/index.html", "desenvolvimento.html", {}),
               ("cursos/index.html", "cursos.html", {"cursos": por_data(m.de("cursos")),
                                                     "certificados": por_data(m.de("certificados"))}),
               ("atividades/index.html", "atividades.html", {"todas": por_data(m.de("atividades")),
                                                             "calendario": calendario(m.de("atividades"))}),
               ("competencias/index.html", "competencias.html", {"matriz": matriz(m), "evid": EVIDENCIAS,
                                                                 "rotulos": ROTULOS}),
               ("buscar/index.html", "buscar.html", {}),
               ("biblioteca/index.html", "biblioteca.html", {"documentos": por_data(m.de("documentos")),
                                                             "referencias": sorted(m.de("referencias"), key=lambda r: r.titulo)})]
    for ent, modelo in (("semestres", "semestre.html"), ("disciplinas", "disciplina.html"),
                        ("experiencias", "experiencia.html"), ("projetos", "projeto.html"),
                        ("trilhas", "trilha.html")):
        for r in m.de(ent):
            rel = {e: por_data(m.ligados(r, e)) for e in ("projetos", "atividades", "disciplinas", "cursos",
                                                         "competencias", "documentos", "trilhas", "semestres",
                                                         "experiencias")}
            paginas.append((ROTAS[ent].format(slug=r.slug) + "index.html", modelo, {"r": r, "rel": rel}))
    for saida, modelo, extra in paginas:
        alvo = destino / saida
        alvo.parent.mkdir(parents=True, exist_ok=True)
        alvo.write_text(env.get_template(modelo).render(**ctx, **extra, caso=CASO), encoding="utf-8")
    # 404 do domínio inteiro (o GitHub Pages usa o da raiz) e redirecionamentos dos endereços antigos,
    # de quando o portfólio ficava na raiz, para não quebrar links já divulgados.
    shutil.move(destino / "404.html", raiz_site / "404.html")
    for saida, _, _ in paginas:
        if saida in ("index.html", "404.html"):
            continue
        redirecionar(raiz_site / saida, PREFIXO + saida.removesuffix("index.html"))
    (raiz_site / ".nojekyll").write_text("", encoding="utf-8")
    (destino / "dados").mkdir()
    (destino / "dados" / "hub.json").write_text(json.dumps(exportar(m), ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    return len(paginas)
