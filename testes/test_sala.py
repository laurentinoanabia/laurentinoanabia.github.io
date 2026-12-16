"""Aba Sala de Ações do ANA OS: dados públicos, sem nomes de pessoas e sem preço "atual" sem data."""
import json
import re
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "ferramentas"))

from hub.fontes import carregar, pasta_sala  # noqa: E402
from hub.sala import _data_br, _num, dados_sala  # noqa: E402


class TestSala(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.d = dados_sala(pasta_sala(), carregar())
        cls.texto = json.dumps(cls.d, ensure_ascii=False)

    def test_vinte_empresas_com_subsetor_conhecido(self):
        self.assertEqual(len(self.d["empresas"]), 20)
        for e in self.d["empresas"]:
            self.assertIn(e["subsetor"], self.d["subsetores"])
            self.assertEqual(e["entrada"]["data"], "2025-12-31")

    def test_cotacao_so_com_data(self):
        for e in self.d["empresas"]:
            for b in e["boletins"]:
                self.assertRegex(b["periodo"], r"^[1-4]T\d{2}$")
                if b["cotacao"]:
                    self.assertRegex(b["cotacao"]["data"], r"^\d{4}-\d{2}-\d{2}$")
                    self.assertGreater(b["cotacao"]["preco"], 0)

    def test_sem_nomes_de_pessoas(self):
        for e in self.d["empresas"]:
            self.assertFalse({"analista", "responsavel", "analistas", "coordenador"} & set(e))
        self.assertNotIn("coordenador", self.texto.lower())
        self.assertIsNone(re.search(r"\bProf(\.|essor|essora)\b", self.texto))
        self.assertIsNone(re.search(r"\bTPAE\b", self.texto, re.I))

    def test_conversoes(self):
        self.assertEqual(_num("26,78"), 26.78)
        self.assertEqual(_num("1.234,5"), 1234.5)
        self.assertEqual(_num("72.38"), 72.38)
        self.assertIsNone(_num(""))
        self.assertEqual(_data_br("06/11/2026"), "2026-11-06")
        self.assertIsNone(_data_br("nov/2026"))


if __name__ == "__main__":
    unittest.main()
