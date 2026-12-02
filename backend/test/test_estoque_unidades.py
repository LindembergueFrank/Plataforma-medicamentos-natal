import hashlib
import io
import json
import os
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from backend.app import Aplicacao
from backend.repository import Repositorio

class TestEstoqueUnidades(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.repo = Repositorio(Path(self.tmp.name) / "teste.sqlite")
        ambiente = patch.dict(os.environ, {"CARGA_TESTE_ESTOQUE": "0"})
        ambiente.start()
        self.addCleanup(ambiente.stop)
        self.app = Aplicacao(self.repo, "admin-teste")
        self.chave = "gestor-ubs-teste"
        digest = hashlib.sha256(self.chave.encode()).hexdigest()
        env = patch.dict(os.environ, {"GESTORES_JSON": json.dumps({digest: ["ubs-candelaria"]})})
        env.start()
        self.addCleanup(env.stop)

    def req(self, path, method="GET", body=None, key=None, query=""):
        raw = json.dumps(body).encode() if body is not None else b""
        env = {"PATH_INFO":path,"REQUEST_METHOD":method,"QUERY_STRING":query,
               "CONTENT_TYPE":"application/json","CONTENT_LENGTH":str(len(raw)),
               "wsgi.input":io.BytesIO(raw)}
        if key:
            env["HTTP_AUTHORIZATION"] = "Bearer " + key
        status = []
        result = b"".join(self.app(env, lambda s,h: status.append(int(s.split()[0]))))
        return status[0], json.loads(result)

    def test_catalogo_publico_com_categorias(self):
        status, itens = self.req("/api/catalogo")
        self.assertEqual(status, 200)
        self.assertEqual(len(itens), 13)
        self.assertEqual(len({m["id"] for m in itens}), len(itens))
        self.assertTrue(all(m.get("categoria") for m in itens))
        dipirona = [m for m in itens if m["nome"] == "dipirona"]
        self.assertEqual(len(dipirona), 2)
        self.assertEqual({m["forma"] for m in dipirona}, {"comprimido", "solução oral"})
        self.assertTrue(all(m["categoria"] == "Analgésicos e antitérmicos" for m in dipirona))

    def test_contato_e_coordenadas_publicos(self):
        status, unidades = self.req("/api/unidades")
        self.assertEqual(status, 200)
        self.assertEqual(len(unidades), 7)
        for u in unidades:
            self.assertTrue(u["telefone"].isdigit())
            self.assertTrue(u["fonte_contato"].startswith("https://"))
            self.assertEqual(u["latitude"] is None, u["longitude"] is None)
            if u["latitude"] is not None:
                self.assertTrue(-90 <= u["latitude"] <= 90)
                self.assertTrue(-180 <= u["longitude"] <= 180)
                self.assertTrue(u["fonte_coordenadas"])
        status, linhas = self.req("/api/estoques", query="medicamento=NAT-01")
        self.assertEqual(status, 200)
        self.assertTrue(all("telefone" in l["unidade"] for l in linhas))

    def test_publico_bairro_e_sem_estoque(self):
        status, rows = self.req("/api/estoques",query="medicamento=NAT-01&tipo=farmacia")
        self.assertEqual(status,200)
        self.assertTrue(rows)
        self.assertTrue(all(r["quantidade"] is None for r in rows))
        status, rows = self.req("/api/estoques",query="medicamento=NAT-01&tipo=ubs&bairro=Candel%C3%A1ria")
        self.assertEqual(len(rows),1)
        self.assertEqual(rows[0]["quantidade"],880)

    def test_carga_academica_idempotente(self):
        self.assertEqual(len(self.repo.listar()), 4)
        with patch.dict(os.environ, {"CARGA_TESTE_ESTOQUE": "1"}):
            self.repo.iniciar()
            registros = self.repo.listar()
            self.assertEqual(len(registros), 70)
            simulados = [r for r in registros if r["fonte"].startswith("SIMULAÇÃO ACADÊMICA")]
            self.assertEqual(len(simulados), 66)
            self.assertEqual(sum(r["quantidade"] == 0 for r in simulados), 10)
            self.assertEqual(len({r["ubs"] for r in registros}), 7)
            self.assertEqual(len({(r["ubs"], r["medicamento"]) for r in registros}), 70)
            self.assertEqual(next(r["quantidade"] for r in registros if r["ubs"] == "UBS Candelária" and r["medicamento"] == "NAT-01"), 880)
            primeiro = simulados[0]
            self.repo.excluir(primeiro["id"], primeiro["versao"])
            self.repo.iniciar()
            self.assertEqual(len(self.repo.listar()), 69)

    def test_autorizacao_por_unidade(self):
        self.assertEqual(self.req("/api/gestor/unidades")[0],401)
        status, rows = self.req("/api/gestor/unidades",key=self.chave)
        self.assertEqual([u["id"] for u in rows],["ubs-candelaria"])
        dados = {"unidade":"fp-alecrim-555","medicamento":"NAT-05","quantidade":0,
                 "fonte":"Teste automatizado","referencia":"2026-08-31"}
        self.assertEqual(self.req("/api/gestor/estoques","POST",dados,self.chave)[0],403)
        dados["unidade"]="ubs-candelaria"
        status, r = self.req("/api/gestor/estoques","POST",dados,self.chave)
        self.assertEqual(status,201)
        dados["unidade"]="ubs-jiqui"
        dados["versao"]=1
        self.assertEqual(self.req("/api/gestor/estoques/"+r["id"],"PUT",dados,self.chave)[0],403)
        self.assertEqual(self.req("/api/informes",key=self.chave)[0],401)

    def test_farmacia_admin_e_isolamento(self):
        dados = {"unidade":"fp-alecrim-555","medicamento":"NAT-05","quantidade":3,
                 "fonte":"Teste automatizado","referencia":"2026-08-31"}
        status, r = self.req("/api/gestor/estoques","POST",dados,"admin-teste")
        self.assertEqual(status,201)
        self.assertEqual(self.req("/api/gestor/estoques/"+r["id"],"DELETE",{"versao":1},self.chave)[0],404)
        status, rows = self.req("/api/estoques",query="medicamento=NAT-05&tipo=farmacia&bairro=Alecrim")
        self.assertEqual(rows[0]["quantidade"],3)

if __name__ == "__main__":
    unittest.main()
