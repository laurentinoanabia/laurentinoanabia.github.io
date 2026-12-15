"""Modelo de dados integrado do Hub.

Carrega o esquema (esquema/entidades.yaml), os registros públicos (dados/<entidade>/<id>.yaml) e o que vem
da Sala de Ações, valida tudo, liga as relações nos dois sentidos e calcula os indicadores.

Regras de integridade (falham a checagem):
- campo obrigatório vazio; valor fora da lista permitida; data inválida;
- referência para um id que não existe, ou para a entidade errada;
- qualquer valor em campo marcado privado, ou registro de entidade privada (este repositório é público);
- atividade da Sala de Ações sem lugar no Hub (todas as 21 precisam aparecer).
"""
from __future__ import annotations

import csv
import re
import unicodedata
from dataclasses import dataclass, field
from datetime import date
from pathlib import Path

import yaml

from .fontes import RAIZ, SALA_URL, para_data, pasta_sala

ESQUEMA = RAIZ / "esquema" / "entidades.yaml"
DADOS = RAIZ / "dados"
CAMPOS_COMUNS = {"relacionados", "tags", "publico", "origem"}
STATUS_SALA = {"concluída": "concluído", "concluido": "concluído", "em andamento": "em andamento",
               "em revisão": "em andamento", "planejada": "planejado", "aguardando material": "em andamento"}
TIPO_POR_EXT = {".pdf": "PDF", ".pptx": "Apresentação", ".xlsx": "Planilha", ".csv": "Dados", ".md": "Página",
                ".html": "Página", ".docx": "Documento acadêmico"}


def slug(s: str) -> str:
    s = unicodedata.normalize("NFKD", str(s)).encode("ascii", "ignore").decode()
    return re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-")


@dataclass
class Registro:
    id: str                      # "projetos/base-fundamentalista-cvm"
    entidade: str
    dados: dict
    arquivo: str = ""            # caminho do YAML (vazio para o que vem da Sala de Ações)
    ligacoes: set = field(default_factory=set)   # ids relacionados, nos dois sentidos

    def __getitem__(self, k):
        if k in ("titulo", "slug", "id", "entidade"):
            return getattr(self, k)
        return self.dados.get(k)

    def get(self, k, padrao=None):
        v = self.dados.get(k)
        return padrao if v in (None, "", []) else v

    @property
    def titulo(self) -> str:
        return self.dados.get("titulo") or self.dados.get("nome") or self.id

    @property
    def slug(self) -> str:
        return self.id.split("/", 1)[1]


class Modelo:
    def __init__(self, sala: Path | None = None, dados: Path | None = None):
        self.dados_dir = dados or DADOS
        self.esquema = yaml.safe_load(ESQUEMA.read_text(encoding="utf-8"))["entidades"]
        self.sala = sala or pasta_sala()
        self.registros: dict[str, Registro] = {}
        self.erros: list[str] = []
        self.perfil = yaml.safe_load((self.dados_dir / "perfil.yaml").read_text(encoding="utf-8"))
        self._sala_atividades = self._ler_sala_atividades()
        self._carregar_documentos_sala()
        self._documentos_das_atividades()
        self._carregar_registros()
        self._validar()
        self._ligar()
        self._conferir_sala()

    # ------------------------------------------------------------------ leitura
    def _ler_sala_atividades(self) -> dict[str, dict]:
        out = {}
        for p in sorted((self.sala / "portfolio" / "conteudo" / "atividades").glob("*.yaml")):
            if not p.name.startswith("_"):
                out[p.stem] = yaml.safe_load(p.read_text(encoding="utf-8")) or {}
        return out

    def _carregar_documentos_sala(self):
        p = self.sala / "portfolio" / "conteudo" / "documentos.yaml"
        docs = yaml.safe_load(p.read_text(encoding="utf-8")) or {}
        for caminho, d in docs.items():
            if d.get("publicar") is False or not (self.sala / caminho).exists():
                continue
            rid = self.id_documento_sala(caminho)
            self.registros[rid] = Registro(rid, "documentos", {
                "titulo": d.get("titulo") or Path(caminho).stem,
                "tipo": TIPO_POR_EXT.get(Path(caminho).suffix.lower(), "Outro"),
                "data": para_data(d.get("data")),
                "autoria": d.get("autoria"),
                "url": f"{SALA_URL}arquivos/{caminho}",
                "origem": f"sala/{caminho}",
            })

    def _documentos_das_atividades(self):
        """Documentos citados pelas atividades da Sala que não estão descritos em documentos.yaml."""
        for aid, a in self._sala_atividades.items():
            for caminho in a.get("documentos") or []:
                rid = self.id_documento_sala(caminho)
                if rid in self.registros:
                    continue
                if not (self.sala / caminho).exists():
                    self.erros.append(f"a atividade '{aid}' da Sala de Ações cita um documento que não existe: {caminho}")
                    continue
                self.registros[rid] = Registro(rid, "documentos", {
                    "titulo": Path(caminho).stem.replace("_", " "),
                    "tipo": TIPO_POR_EXT.get(Path(caminho).suffix.lower(), "Outro"),
                    "data": para_data(a.get("data")),
                    "url": f"{SALA_URL}arquivos/{caminho}",
                    "origem": f"sala/{caminho}",
                })

    @staticmethod
    def id_documento_sala(caminho: str) -> str:
        return "documentos/sala-" + slug(Path(caminho).with_suffix("").as_posix().split("/", 1)[-1])

    def _da_sala(self, entidade: str, origem: str, r: dict) -> dict:
        """Completa um registro com o que a Sala de Ações já tem (o que estiver no YAML do Hub prevalece)."""
        if origem == "sala-pagina/educacao-financeira":
            e = yaml.safe_load((self.sala / "portfolio" / "conteudo" / "educacao-financeira.yaml").read_text(encoding="utf-8"))
            base = {"titulo": e.get("projeto_titulo"), "data": para_data(e.get("data")),
                    "status": STATUS_SALA.get(e.get("status", ""), e.get("status")),
                    "resumo": " ".join(str(e.get("resumo", "")).split()),
                    "equipe": (e.get("participacao") or {}).get("modalidade") == "coletivo",
                    "url": f"{SALA_URL}educacao-financeira/"}
            return {**base, **{k: v for k, v in r.items() if v not in (None, "", [])}}
        aid = origem.split("/", 1)[1]
        a = self._sala_atividades.get(aid)
        if a is None:
            self.erros.append(f"{entidade}/{r.get('_id')}: origem {origem} não existe na Sala de Ações")
            return r
        status_original = a.get("status", "")
        base = {
            "titulo": a.get("titulo"), "nome": a.get("titulo"),
            "data": para_data(a.get("data")), "conclusao": para_data(a.get("data")),
            "status": STATUS_SALA.get(status_original, status_original),
            "nota_status": status_original if status_original == "em revisão" else None,
            "resumo": " ".join(str(a.get("resumo", "")).split()),
            "descricao": " ".join(str(a.get("resumo", "")).split()),
            "equipe": (a.get("participacao") or {}).get("modalidade") == "coletivo",
            "url": f"{SALA_URL}atividades/{aid}/",
            "documentos": [self.id_documento_sala(c) for c in (a.get("documentos") or [])
                           if self.id_documento_sala(c) in self.registros],
        }
        campos = self.esquema[entidade]["campos"]
        base = {k: v for k, v in base.items() if k in campos}
        return {**base, **{k: v for k, v in r.items() if v not in (None, "", [])}}

    def _carregar_registros(self):
        for ent, defn in self.esquema.items():
            pasta = self.dados_dir / ent
            if not pasta.exists():
                continue
            for p in sorted(pasta.glob("*.yaml")):
                rid = f"{ent}/{p.stem}"
                r = yaml.safe_load(p.read_text(encoding="utf-8")) or {}
                if defn.get("privada"):
                    self.erros.append(f"{ent}/{p.name}: entidade privada não pode ter registro no repositório público")
                    continue
                if r.get("origem"):
                    r["_id"] = p.stem
                    r = self._da_sala(ent, r["origem"], r)
                    r.pop("_id", None)
                for k in ("data", "inicio", "fim", "conclusao", "emissao"):
                    if k in r and not isinstance(r[k], date) and r[k]:
                        d = para_data(r[k])
                        if d is None and defn["campos"].get(k, {}).get("tipo") == "data":
                            self.erros.append(f"{rid}: data inválida em {k}: {r[k]}")
                        elif d:
                            r[k] = d
                self.registros[rid] = Registro(rid, ent, r, p.name)

    # ------------------------------------------------------------------ validação
    def _validar(self):
        for r in list(self.registros.values()):
            campos = self.esquema[r.entidade]["campos"]
            for k, v in r.dados.items():
                if k not in campos and k not in CAMPOS_COMUNS:
                    self.erros.append(f"{r.id}: campo desconhecido '{k}'")
            for k, c in campos.items():
                v = r.dados.get(k)
                vazio = v in (None, "", [])
                if c.get("privado") and not vazio:
                    self.erros.append(f"{r.id}: o campo '{k}' é privado e não pode estar no repositório público")
                if c.get("obrigatorio") and vazio:
                    self.erros.append(f"{r.id}: campo obrigatório vazio: {k}")
                if vazio:
                    continue
                t = c["tipo"]
                if t == "enum" and v not in c["valores"]:
                    self.erros.append(f"{r.id}: '{v}' não é um valor válido de {k} ({', '.join(c['valores'])})")
                if t == "lista" and "valores" in c:
                    for x in v:
                        if x not in c["valores"]:
                            self.erros.append(f"{r.id}: '{x}' não é um valor válido de {k}")
                if t == "numero" and not isinstance(v, (int, float)):
                    self.erros.append(f"{r.id}: {k} precisa ser número")
                if t == "url" and not str(v).startswith(("https://", "http://")):
                    self.erros.append(f"{r.id}: {k} precisa ser um endereço completo (https://…)")

    def _refs(self, r: Registro):
        """(campo, id alvo, entidade exigida) de cada referência do registro."""
        campos = self.esquema[r.entidade]["campos"]
        for k, c in campos.items():
            v = r.dados.get(k)
            if c["tipo"] == "ref" and v:
                yield k, v, c.get("alvo")
            elif c["tipo"] == "refs" and v:
                for x in v:
                    yield k, x, c.get("alvo")
        for x in r.dados.get("relacionados") or []:
            yield "relacionados", x, None

    def _ligar(self):
        for r in self.registros.values():
            for k, alvo, ent in self._refs(r):
                if alvo not in self.registros:
                    self.erros.append(f"{r.id}: {k} aponta para '{alvo}', que não existe")
                    continue
                if ent and not alvo.startswith(ent + "/"):
                    self.erros.append(f"{r.id}: {k} precisa apontar para {ent}, não para '{alvo}'")
                    continue
                r.ligacoes.add(alvo)
                self.registros[alvo].ligacoes.add(r.id)

    def _conferir_sala(self):
        usados = {r["origem"].split("/", 1)[1] for r in self.registros.values()
                  if str(r.get("origem", "")).startswith("sala/") and r.entidade != "documentos"}
        for aid in self._sala_atividades:
            if aid not in usados:
                self.erros.append(f"a atividade '{aid}' da Sala de Ações não aparece em nenhum registro do Hub")

    # ------------------------------------------------------------------ consultas
    def de(self, entidade: str) -> list[Registro]:
        return [r for r in self.registros.values() if r.entidade == entidade]

    def ligados(self, r: Registro, entidade: str) -> list[Registro]:
        return sorted((self.registros[i] for i in r.ligacoes if i.startswith(entidade + "/")),
                      key=lambda x: (x.get("data") or date.min), reverse=True)

    def empresas_acompanhadas(self) -> int:
        p = self.sala / "carteira" / "basico.csv"
        with open(p, encoding="utf-8") as f:
            return sum(1 for linha in csv.DictReader(f) if linha.get("ticker"))

    def indicadores(self) -> list[dict]:
        """Calculados dos registros; nenhum número fixo."""
        projetos = self.de("projetos")
        conta = lambda lst, st: sum(1 for x in lst if x["status"] == st)  # noqa: E731
        autoria = [d for d in self.de("documentos") if str(d.get("autoria", "")).startswith(self.perfil["nome"])]
        return [
            {"valor": conta(projetos, "concluído"), "rotulo": "projetos concluídos",
             "detalhe": f"mais {conta(projetos, 'em andamento')} em andamento"},
            {"valor": len(self.de("experiencias")), "rotulo": "experiências registradas", "detalhe": ""},
            {"valor": self.empresas_acompanhadas(), "rotulo": "empresas acompanhadas", "detalhe": "Setor Básico da B3"},
            {"valor": len(autoria), "rotulo": "documentos de autoria própria", "detalhe": "na biblioteca da Sala de Ações"},
            {"valor": conta(self.de("cursos"), "concluído"), "rotulo": "cursos concluídos", "detalhe": ""},
        ]

    def exportar(self) -> dict:
        """Índice público (JSON) para busca e filtros no navegador."""
        def limpo(r: Registro):
            d = {k: (v.isoformat() if isinstance(v, date) else v) for k, v in r.dados.items() if v not in (None, "", [])}
            return {"id": r.id, "entidade": r.entidade, "titulo": r.titulo, **d, "ligacoes": sorted(r.ligacoes)}
        return {"indicadores": self.indicadores(), "registros": [limpo(r) for r in self.registros.values()]}
