import io
import json
import tempfile
import unittest
from pathlib import Path

from backend.app import Aplicacao
from backend.repository import Repositorio


class Fluxos(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.repo = Repositorio(Path(tmp.name) / "teste.db")
        self.app = Aplicacao(self.repo, "teste")
        self.dados = dict(medicamento="NAT-01", ubs="UBS de teste", quantidade=10,
                          fonte="Exercício", referencia="2026-11-30")

    def requisicao(self, metodo, caminho, dados=None, chave="teste", status=200):
        corpo = json.dumps(dados).encode()
        rota, _, consulta = caminho.partition("?")
        env = {"PATH_INFO":rota, "REQUEST_METHOD":metodo, "QUERY_STRING":consulta,
               "CONTENT_TYPE":"application/json", "CONTENT_LENGTH":str(len(corpo)),
               "HTTP_AUTHORIZATION":"Bearer " + chave, "wsgi.input":io.BytesIO(corpo)}
        resposta = []
        resultado = json.loads(b"".join(self.app(env, lambda s, h: resposta.append(s))))
        self.assertEqual(int(resposta[0][:3]), status, resultado)
        return resultado

    def test_ciclo_e_persistencia(self):
        id_ = self.requisicao("POST","/api/informes",self.dados,status=201)["id"]
        rota = "/api/informes/" + id_
        resultado = self.requisicao("GET","/api/busca?nome=metformna&concentracao=500+mg&forma=comprimido")
        self.assertEqual([(r["id"],r["distancia"]) for r in resultado],[("NAT-01",1)])
        self.app = Aplicacao(self.repo, "teste")
        publico = "/api/quantidades?medicamento=NAT-01"
        self.assertIn(id_, [r["id"] for r in self.requisicao("GET",publico)])
        self.requisicao("PUT",rota,dict(self.dados,versao=1,quantidade=0))
        self.requisicao("DELETE",rota,{"versao":1},status=409)
        self.assertEqual(next(r for r in self.requisicao("GET",publico) if r["id"]==id_)["quantidade"],0)
        self.requisicao("DELETE",rota,{"versao":2})
        self.assertNotIn(id_,[r["id"] for r in self.requisicao("GET",publico)])

    def test_permissoes_validacao_e_duplicidade(self):
        for metodo in ("POST","GET"):
            self.requisicao(metodo,"/api/informes",self.dados,chave="",status=401)
        for alteracao in ({"quantidade":-1},{"quantidade":True},{"referencia":"2026-02-30"},
                          {"medicamento":"ignorado"},{"fonte":" "}):
            self.requisicao("POST","/api/informes",dict(self.dados,**alteracao),status=422)
        self.requisicao("POST","/api/informes",self.dados,status=201)
        self.requisicao("POST","/api/informes",dict(self.dados,ubs="  UBS DE TESTE  "),status=409)

    def test_consulta_sem_registro_e_filtros(self):
        self.assertEqual(self.requisicao("GET","/api/quantidades?medicamento=NAT-05"),[])
        self.assertEqual(self.requisicao("GET","/api/busca?nome=atenolol&forma=capsula"),[])
        registros = self.requisicao("GET","/api/quantidades?medicamento=NAT-02")
        self.assertEqual((registros[0]["quantidade"],registros[0]["referencia"]),(480,"2026-08-31"))
