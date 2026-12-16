"""Checagens do site gerado: links internos, links para a Sala de Ações e nada privado à vista."""
from __future__ import annotations

import re
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import unquote, urljoin, urlparse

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
    """Endereços publicados pela Sala de Ações: páginas (portfolio/urls.txt) e arquivos copiados para
    arquivos/ (portfolio/arquivos.txt). None se a lista de páginas não existir."""
    def ler(nome):
        p = pasta_sala() / "portfolio" / nome
        if not p.exists():
            return None
        return {l.strip() for l in p.read_text(encoding="utf-8").splitlines() if l.strip() and not l.startswith("#")}
    paginas = ler("urls.txt")
    if paginas is None:
        return None
    return paginas | (ler("arquivos.txt") or set())


def checar_sala_json(destino: Path, sala: set[str] | None) -> list[str]:
    """dados/sala.json (aba Sala de Ações do app): nada proibido no texto e só links que a Sala publica."""
    p = destino / "dados" / "sala.json"
    if not p.exists():
        return []  # só o gerar.py cria o arquivo; páginas montadas à parte (testes) não têm
    texto = p.read_text(encoding="utf-8")
    probs = [f"dados/sala.json: termo que não pode ser público ({padrao})"
             for padrao in PROIBIDAS if re.search(padrao, texto, flags=re.I if "Prof" not in padrao else 0)]
    if sala is not None:
        for url in re.findall(r'"(https?://[^"]+)"', texto):
            if url.startswith(SALA_URL):
                rel = unquote(url[len(SALA_URL):])
                if rel and rel not in sala and rel.rstrip("/") + "/" not in sala:
                    probs.append(f"dados/sala.json: link para a Sala que não existe ({rel})")
    return probs


def checar(destino: Path) -> list[str]:
    problemas = []
    sala = urls_sala()
    problemas += checar_sala_json(destino, sala)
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
                caminho = unquote(link[len(SALA_URL):].split("#")[0]) or "(raiz)"
                # arquivos/ copia materiais/ e boletins/ da Sala: vale a lista publicada ou o arquivo de origem
                # (a lista só é regravada quando alguém roda o --checar de lá).
                origem = caminho[len("arquivos/"):] if caminho.startswith("arquivos/") else None
                existe = origem and origem.startswith(("materiais/", "boletins/")) and (pasta_sala() / origem).is_file()
                if sala is not None and caminho not in sala and not existe:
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
