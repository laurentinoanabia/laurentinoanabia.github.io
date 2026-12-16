"""Gera o site público do Academic & Career Hub em _site/.

Uso:
    python ferramentas/gerar.py            # gera
    python ferramentas/gerar.py --checar   # gera e confere links e termos proibidos (falha se houver problema)

A Sala de Ações é lida do repositório Sala_de_acoes: defina SALA_DIR para usar uma cópia local;
sem SALA_DIR, o script faz um clone raso em _fontes/.
"""
from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

from hub.checar import checar  # noqa: E402
from hub.fontes import RAIZ, carregar, pasta_sala  # noqa: E402
from hub.modelo import Modelo  # noqa: E402
from hub.paginas import Erro, construir  # noqa: E402
from hub.sala import dados_sala  # noqa: E402


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--checar", action="store_true")
    ap.add_argument("--destino", default=str(RAIZ / "_site"))
    a = ap.parse_args()
    destino = Path(a.destino)
    try:
        m = Modelo()
        if m.erros:
            print("Dados com problema:")
            for e in m.erros:
                print(" -", e)
            return 1
        fontes = carregar()
        n = construir(fontes, m, destino)
        # Dados públicos da Sala de Ações para a aba do ANA OS (o app lê /dados/sala.json).
        (destino / "dados").mkdir(parents=True, exist_ok=True)
        (destino / "dados" / "sala.json").write_text(
            json.dumps(dados_sala(pasta_sala(), fontes), ensure_ascii=False, indent=1), encoding="utf-8")
    except Erro as e:
        print(f"Erro: {e}")
        return 1
    print(f"Hub gerado em {destino}: {n} páginas.")
    if a.checar:
        problemas = checar(destino)
        erros = [p for p in problemas if not p.startswith("aviso:")]
        for p in problemas:
            print(" -", p)
        if erros:
            print(f"Checagem: {len(erros)} problema(s).")
            return 1
        print("Checagem: nenhum problema encontrado.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
