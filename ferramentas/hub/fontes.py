"""Leitura das fontes do Hub: o conteúdo próprio (conteudo/hub.yaml) e o repositório da Sala de Ações.

A Sala de Ações não é copiada: o Hub lê as atividades e o perfil direto do repositório Sala_de_acoes
(público), para que cada trabalho tenha um único lugar de verdade.
"""
from __future__ import annotations

import os
import subprocess
from dataclasses import dataclass, field
from datetime import date
from pathlib import Path

import yaml

RAIZ = Path(__file__).resolve().parents[2]
SALA_REPO = "https://github.com/laurentinoanabia/Sala_de_acoes"
SALA_URL = "https://laurentinoanabia.github.io/Sala_de_acoes/"


def ler_yaml(p: Path):
    with open(p, encoding="utf-8") as f:
        return yaml.safe_load(f) or {}


def para_data(v) -> date | None:
    if isinstance(v, date):
        return v
    if not v:
        return None
    try:
        return date.fromisoformat(str(v)[:10])
    except ValueError:
        return None


def pasta_sala() -> Path:
    """Pasta local do repositório Sala_de_acoes: SALA_DIR, ou um clone raso em _fontes/."""
    if os.environ.get("SALA_DIR"):
        return Path(os.environ["SALA_DIR"]).resolve()
    destino = RAIZ / "_fontes" / "Sala_de_acoes"
    if not destino.exists():
        destino.parent.mkdir(exist_ok=True)
        subprocess.run(["git", "clone", "--depth", "1", "--quiet", SALA_REPO, str(destino)], check=True)
    return destino


@dataclass
class Atividade:
    id: str
    titulo: str
    area: str
    tipo: str
    data: date | None
    status: str
    resumo: str
    equipe: bool
    url: str


@dataclass
class Fontes:
    hub: dict
    sala_cfg: dict
    atividades: dict[str, Atividade] = field(default_factory=dict)
    areas: dict[str, str] = field(default_factory=dict)


def carregar() -> Fontes:
    hub = ler_yaml(RAIZ / "conteudo" / "hub.yaml")
    sala = pasta_sala()
    cfg = ler_yaml(sala / "portfolio" / "site.yaml")
    f = Fontes(hub=hub, sala_cfg=cfg)
    f.areas = {a["id"]: a["nome"] for a in cfg.get("areas", [])}
    for p in sorted((sala / "portfolio" / "conteudo" / "atividades").glob("*.yaml")):
        if p.name.startswith("_"):
            continue
        d = ler_yaml(p)
        if d.get("publicar") is False:
            continue
        f.atividades[p.stem] = Atividade(
            id=p.stem,
            titulo=d.get("titulo", p.stem),
            area=d.get("area", "atividades"),
            tipo=d.get("tipo", ""),
            data=para_data(d.get("data")),
            status=d.get("status", ""),
            resumo=" ".join(str(d.get("resumo", "")).split()),
            equipe=(d.get("participacao") or {}).get("modalidade") == "coletivo",
            url=f"{SALA_URL}atividades/{p.stem}/",
        )
    return f
