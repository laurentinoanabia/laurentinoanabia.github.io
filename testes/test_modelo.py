"""Testes do modelo de dados: cada regra de integridade precisa falhar quando violada.

    SALA_DIR=../Sala_de_acoes python -m unittest discover -s testes
"""
import shutil
import sys
import tempfile
import unittest
from pathlib import Path

RAIZ = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(RAIZ / "ferramentas"))

from hub.modelo import Modelo  # noqa: E402


class TesteModelo(unittest.TestCase):
    def setUp(self):
        self.tmp = Path(tempfile.mkdtemp())
        self.dados = self.tmp / "dados"
        shutil.copytree(RAIZ / "dados", self.dados)

    def tearDown(self):
        shutil.rmtree(self.tmp)

    def escrever(self, rel, texto):
        p = self.dados / rel
        p.parent.mkdir(parents=True, exist_ok=True)
        p.write_text(texto, encoding="utf-8")

    def erros(self):
        return Modelo(dados=self.dados).erros

    def test_dados_atuais_validos(self):
        self.assertEqual(self.erros(), [])

    def test_todas_as_atividades_da_sala_aparecem(self):
        m = Modelo(dados=self.dados)
        origens = {r["origem"] for r in m.registros.values() if r.entidade != "documentos" and r["origem"]}
        # Compara com a lista atual da Sala de Ações em vez de um número fixo, que quebrava a cada atividade nova.
        self.assertEqual({o.split("/", 1)[1] for o in origens if o.startswith("sala/")}, set(m._sala_atividades))

    def test_referencia_inexistente(self):
        self.escrever("projetos/teste.yaml", "titulo: T\ncategorias: [Economia]\ndata: 2026-12-01\n"
                      "status: concluído\nresumo: R\ncompetencias: [competencias/nao-existe]\n")
        self.assertTrue(any("nao-existe" in e for e in self.erros()))

    def test_referencia_para_entidade_errada(self):
        self.escrever("projetos/teste.yaml", "titulo: T\ncategorias: [Economia]\ndata: 2026-12-01\n"
                      "status: concluído\nresumo: R\nexperiencia: semestres/2026-2\n")
        self.assertTrue(any("precisa apontar para experiencias" in e for e in self.erros()))

    def test_campo_privado_bloqueado(self):
        self.escrever("disciplinas/teste.yaml", "nome: X\nsemestre: semestres/2026-2\nstatus: em andamento\n"
                      "professor: Fulano\n")
        self.assertTrue(any("'professor' é privado" in e for e in self.erros()))

    def test_entidade_privada_bloqueada(self):
        self.escrever("tarefas/teste.yaml", "titulo: X\nstatus: a fazer\n")
        self.assertTrue(any("entidade privada" in e for e in self.erros()))

    def test_status_invalido(self):
        self.escrever("trilhas/teste.yaml", "nome: X\ncategoria: SQL\nobjetivo: O\nstatus: quase pronto\n")
        self.assertTrue(any("quase pronto" in e for e in self.erros()))

    def test_obrigatorio(self):
        self.escrever("cursos/teste.yaml", "nome: X\nstatus: planejado\n")
        self.assertTrue(any("obrigatório vazio: instituicao" in e for e in self.erros()))

    def test_atividade_da_sala_sem_lugar(self):
        (self.dados / "atividades" / "enex-2026.yaml").unlink()
        (self.dados / "competencias" / "comunicacao.yaml").write_text(
            "nome: C\ncategoria: Comunicação\nevidencias: [projetos/sinteses-setor-basico]\n", encoding="utf-8")
        self.assertTrue(any("'enex-2026'" in e for e in self.erros()))

    def test_relacoes_nos_dois_sentidos(self):
        m = Modelo(dados=self.dados)
        self.assertIn("projetos/base-fundamentalista-cvm", m.registros["competencias/programacao-python"].ligacoes)
        self.assertIn("competencias/programacao-python", m.registros["projetos/base-fundamentalista-cvm"].ligacoes)

    def test_indicadores_calculados(self):
        m = Modelo(dados=self.dados)
        antes = m.indicadores()[0]["valor"]
        self.escrever("projetos/teste.yaml", "titulo: T\ncategorias: [Economia]\ndata: 2026-12-01\n"
                      "status: concluído\nresumo: R\n")
        self.assertEqual(Modelo(dados=self.dados).indicadores()[0]["valor"], antes + 1)


if __name__ == "__main__":
    unittest.main()
