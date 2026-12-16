"""Dados públicos da Sala de Ações para a aba "Sala de Ações" do ANA OS (gera _site/dados/sala.json).

Tudo aqui já é público no repositório Sala_de_acoes e no site dela. Regras:
- nada de nomes de pessoas (a coluna "Analista" do painel e os campos de analistas dos boletins ficam de fora);
- nenhum preço "atual": só o preço de entrada (31/12/2025) e a cotação de referência de cada boletim, com a data;
- todo link aponta para uma página ou arquivo que a Sala publica (conferido pelo --checar).
"""
from __future__ import annotations

import csv
import re
import subprocess
from datetime import datetime, timezone
from pathlib import Path

from .fontes import SALA_URL, Fontes, ler_yaml

SUBSETORES = ["Mineração & Siderurgia", "Petróleo & Gás", "Distribuição de Combustíveis", "Holding", "Química",
              "Papel & Celulose", "Saneamento"]


def _num(v) -> float | None:
    if v in (None, ""):
        return None
    try:
        return float(str(v).replace(".", "").replace(",", ".")) if "," in str(v) else float(v)
    except ValueError:
        return None


def _data_br(v: str | None) -> str | None:
    """'06/11/2026' -> '2026-11-06'."""
    m = re.fullmatch(r"(\d{2})/(\d{2})/(\d{4})", str(v or "").strip())
    return f"{m[3]}-{m[2]}-{m[1]}" if m else None


def _celula(t: str) -> str:
    """Tira links markdown de uma célula do painel: '[Vale](../x)' -> 'Vale'."""
    return re.sub(r"\[([^\]]+)\]\([^)]*\)", r"\1", t).strip()


def ler_painel(sala: Path) -> dict[str, dict]:
    p = sala / "carteira" / "painel.md"
    if not p.exists():
        return {}
    linhas = [l for l in p.read_text(encoding="utf-8").splitlines() if l.startswith("|")]
    if not linhas:
        return {}
    cab = [c.strip() for c in linhas[0].strip("|").split("|")]
    out = {}
    for l in linhas[2:]:
        cel = [c.strip() for c in l.strip("|").split("|")]
        if len(cel) != len(cab):
            continue
        r = dict(zip(cab, cel))
        t = r.get("Ticker", "")
        if not re.fullmatch(r"[A-Z]{4}\d{1,2}", t):
            break  # acabou a tabela da carteira
        out[t] = {
            "ultimo_resultado": _celula(r.get("Último resultado", "")) or None,
            "proximo_resultado": _celula(r.get("Próximo resultado", "")) or None,
            "status": _celula(r.get("Status", "")) or None,
            "observacoes": _celula(r.get("Observações", "")) or None,
        }
    return out


def ler_boletins(sala: Path) -> dict[str, list[dict]]:
    out: dict[str, list[dict]] = {}
    for pdf in sorted((sala / "boletins").glob("*/*.pdf")):
        periodo = pdf.parent.name
        if not re.fullmatch(r"[1-4]T\d{2}", periodo):
            continue
        ticker = pdf.stem.split("_")[0]
        y = sala / "boletins" / "executivo" / "dados" / f"{pdf.stem}.yaml"
        d = ler_yaml(y) if y.exists() else {}
        cot = d.get("cotacao") or {}
        out.setdefault(ticker, []).append({
            "periodo": periodo,
            "url": f"{SALA_URL}arquivos/boletins/{periodo}/{pdf.name}",
            "em_revisao": bool(d.get("revisao")),
            "cotacao": {"preco": _num(cot.get("preco")), "data": _data_br(cot.get("data"))} if cot.get("preco") else None,
        })
    ordem = lambda b: (b["periodo"][2:], b["periodo"][0])  # noqa: E731  (ano, trimestre)
    for v in out.values():
        v.sort(key=ordem, reverse=True)
    return out


def dados_sala(sala: Path, f: Fontes) -> dict:
    painel = ler_painel(sala)
    boletins = ler_boletins(sala)
    empresas = []
    with open(sala / "carteira" / "basico.csv", encoding="utf-8") as fh:
        for r in csv.DictReader(fh):
            t = r["ticker"].strip()
            empresas.append({
                "ticker": t,
                "empresa": r["empresa"].strip(),
                "subsetor": r["subsetor"].strip(),
                "segmento": r.get("segmento", "").strip() or None,
                "entrada": {"preco": _num(r.get("preco_entrada_31dez25")), "data": "2025-12-31"},
                "ri": r.get("site_ri", "").strip() or None,
                "pagina": f"{SALA_URL}fundamentalista/{t}/",
                **painel.get(t, {"ultimo_resultado": None, "proximo_resultado": None, "status": None, "observacoes": None}),
                "boletins": boletins.get(t, []),
            })
    try:
        commit = subprocess.run(["git", "-C", str(sala), "log", "-1", "--format=%h %cI"], capture_output=True,
                                text=True, check=True).stdout.split()
    except (subprocess.CalledProcessError, FileNotFoundError):
        commit = []
    atividades = sorted(f.atividades.values(), key=lambda a: (a.data is None, a.data), reverse=False)
    return {
        "fonte": "Repositório Sala_de_acoes",
        "versao": commit[0] if commit else None,
        "atualizado_em": commit[1] if len(commit) > 1 else None,
        "gerado_em": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "site": SALA_URL,
        "aviso": "Material acadêmico. Não constitui recomendação de investimento.",
        "subsetores": [s for s in SUBSETORES if any(e["subsetor"] == s for e in empresas)]
                      + sorted({e["subsetor"] for e in empresas} - set(SUBSETORES)),
        "empresas": empresas,
        "atividades": [{"id": a.id, "titulo": a.titulo, "area": f.areas.get(a.area, a.area), "tipo": a.tipo,
                        "data": a.data.isoformat() if a.data else None, "status": a.status, "resumo": a.resumo,
                        "equipe": a.equipe, "url": a.url}
                       for a in sorted(atividades, key=lambda a: a.data.isoformat() if a.data else "", reverse=True)],
    }
