"""Fase 3: cada semestre, disciplina, experiência e projeto tem página, e nenhum campo privado aparece."""
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "ferramentas"))

from hub.checar import checar  # noqa: E402
from hub.fontes import carregar  # noqa: E402
from hub.modelo import Modelo  # noqa: E402
from hub.paginas import PASTA, ROTAS, construir  # noqa: E402


class TestPaginas(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.tmp = tempfile.TemporaryDirectory()
        cls.site = Path(cls.tmp.name) / "_site"
        cls.destino = cls.site / PASTA
        cls.m = Modelo()
        construir(carregar(), cls.m, cls.site)

    @classmethod
    def tearDownClass(cls):
        cls.tmp.cleanup()

    def test_uma_pagina_por_registro(self):
        for ent, rota in ROTAS.items():
            for r in self.m.de(ent):
                with self.subTest(r.id):
                    self.assertTrue((self.destino / rota.format(slug=r.slug) / "index.html").exists())

    def test_projeto_mostra_titulo_e_volta_para_sala(self):
        r = self.m.registros["projetos/klabin-x-suzano"]
        html = (self.destino / "projetos" / r.slug / "index.html").read_text(encoding="utf-8")
        self.assertIn(r.titulo, html)
        self.assertIn(r["url"], html)

    def test_site_sem_problemas(self):
        self.assertEqual(checar(self.site), [])

    def test_enderecos_antigos_redirecionam(self):
        r = self.m.registros["projetos/klabin-x-suzano"]
        antigo = (self.site / "projetos" / r.slug / "index.html").read_text(encoding="utf-8")
        self.assertIn(f'url=/{PASTA}/projetos/{r.slug}/', antigo)
        self.assertFalse((self.site / "index.html").exists())  # a raiz é do app
        self.assertTrue((self.site / "404.html").exists())


if __name__ == "__main__":
    unittest.main()
