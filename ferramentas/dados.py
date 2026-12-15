"""Ferramentas do modelo de dados do Hub.

    python ferramentas/dados.py validar       # confere todos os registros (o mesmo que o --checar faz antes de gerar)
    python ferramentas/dados.py resumo        # quantos registros por entidade e os indicadores calculados
    python ferramentas/dados.py sql           # SQL das tabelas do banco privado (Fase 6), gerado do esquema

Defina SALA_DIR para usar uma cópia local do repositório Sala_de_acoes.
"""
from __future__ import annotations

import collections
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

from hub.modelo import Modelo  # noqa: E402
from hub.sql import gerar_sql  # noqa: E402


def main() -> int:
    acao = sys.argv[1] if len(sys.argv) > 1 else "validar"
    if acao == "sql":
        print(gerar_sql())
        return 0
    m = Modelo()
    if m.erros:
        print(f"{len(m.erros)} problema(s):")
        for e in m.erros:
            print(" -", e)
        return 1
    if acao == "resumo":
        for ent, n in sorted(collections.Counter(r.entidade for r in m.registros.values()).items()):
            print(f"{ent:14} {n}")
        print()
        for i in m.indicadores():
            print(f"{i['valor']:>4}  {i['rotulo']} {('(' + i['detalhe'] + ')') if i['detalhe'] else ''}")
        return 0
    print(f"Dados válidos: {len(m.registros)} registros.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
