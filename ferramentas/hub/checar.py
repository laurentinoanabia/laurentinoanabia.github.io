"""Checagens do site gerado: links internos, links para a Sala de Ações e nada privado à vista."""
from __future__ import annotations

import re
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urljoin, urlparse

from .fontes import SALA_URL, pasta_sala

# Palavras que nunca devem aparecer na parte pública (regras da dona do Hub).
PROIBIDAS = [r"\bTPAE\b", r"\bProf(\.|essor|essora)\b", r"@gmail\.com", r"\bCPF\b"]


class Links(HTMLParser):
    def __init__(self):
        super().__init__()
        self.links = []

    def handle_starttag(self, tag, attrs):
        for k, v in attrs:
            if k in ("href", "src") and v:
                self.links.append(v)


def urls_sala() -> set[str] | None:
    """Lista de endereços publicados pela Sala de Ações (portfolio/urls.txt), se existir."""
    p = pasta_sala() / "portfolio" / "urls.txt"
    if not p.exists():
        return None
    return {l.strip() for l in p.read_text(encoding="utf-8").splitlines() if l.strip() and not l.startswith("#")}


def checar(destino: Path) -> list[str]:
    problemas = []
    sala = urls_sala()
    for html in sorted(destino.rglob("*.html")):
        texto = html.read_text(encoding="utf-8")
        visivel = re.sub(r"<[^>]+>", " ", texto)
        for padrao in PROIBIDAS:
            if re.search(padrao, visivel, flags=re.I if "Prof" not in padrao else 0):
                problemas.append(f"{html.relative_to(destino)}: termo que não pode ser público ({padrao})")
        p = Links()
        p.feed(texto)
        for link in p.links:
            if link.startswith(("mailto:", "#")):
                continue
            if link.startswith(SALA_URL):
                caminho = link[len(SALA_URL):].split("#")[0] or "(raiz)"
                if sala is not None and caminho not in sala:
                    problemas.append(f"{html.relative_to(destino)}: endereço da Sala de Ações inexistente: {link}")
                continue
            if urlparse(link).scheme:
                continue
            limpo = link.split("#")[0]
            alvo = limpo.lstrip("/") if limpo.startswith("/") else urljoin(str(html.relative_to(destino)), limpo)
            alvo_p = destino / alvo
            if alvo.endswith("/") or alvo == "":
                alvo_p = alvo_p / "index.html"
            if not alvo_p.exists():
                problemas.append(f"{html.relative_to(destino)}: link quebrado {link}")
    if sala is None:
        problemas.append("aviso: a Sala de Ações ainda não publica portfolio/urls.txt; links para lá não foram conferidos")
    return problemas
