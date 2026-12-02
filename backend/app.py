"""Controlador WSGI da consulta pública e do cadastro reservado ao gestor."""
import csv
import hmac
import hashlib
import json
import logging
import os
from pathlib import Path
import re
import subprocess
from urllib.parse import parse_qs

from .domain import Falha, Informe, texto
from .repository import Repositorio
from .unidades import UNIDADES

RAIZ = Path(__file__).resolve().parent.parent
ARQUIVOS = {"/favicon.svg": ("favicon.svg", "image/svg+xml"),
            "/": ("index.html", "text/html"), "/gestor": ("gestor.html", "text/html"),
            "/estilo.css": ("estilo.css", "text/css"), "/consulta.js": ("consulta.js", "text/javascript"),
            "/comum.js": ("comum.js", "text/javascript"), "/gestor.js": ("gestor.js", "text/javascript")}


class Aplicacao:
    def __init__(self, repositorio, senha):
        self.repo = repositorio
        self.senha = senha
        self.csv = RAIZ / "dados/catalogo-web.csv"
        with self.csv.open(encoding="utf-8") as arquivo:
            # O dicionário preserva a ordem do CSV e permite recuperar a apresentação por ID.
            self.catalogo = {r["id"]: r for r in csv.DictReader(arquivo, delimiter=";")}
        identificacao = json.loads((RAIZ / "dados/identificacao.json").read_text(encoding="utf-8"))
        for id_, medicamento in self.catalogo.items():
            medicamento.update(identificacao[id_])
        self.repo.iniciar()

    def escopo(self, env):
        token = env.get("HTTP_AUTHORIZATION", "")
        if not token.startswith("Bearer "):
            raise Falha(401, "Chave do gestor inválida.")
        chave = token[7:]
        if self.senha and hmac.compare_digest(chave.encode(), self.senha.encode()):
            return set(UNIDADES)  # chave administrativa; não distribuir a gestores locais
        digest = hashlib.sha256(chave.encode()).hexdigest()
        try:
            permissoes = json.loads(os.getenv("GESTORES_JSON", "{}"))
            ids = permissoes.get(digest, [])
            if isinstance(ids, list) and all(isinstance(i, str) and i in UNIDADES for i in ids) and ids:
                return set(ids)
        except (ValueError, AttributeError):
            pass
        raise Falha(401, "Chave do gestor inválida ou sem unidade autorizada.")

    def estoques(self, consulta):
        med = consulta.get("medicamento")
        if med not in self.catalogo:
            raise Falha(404, "Apresentação desconhecida.")
        linhas = {r["ubs"]: r for r in self.repo.listar(med)}
        resultado = []
        for u in UNIDADES.values():
            if consulta.get("tipo") and u["tipo"] != consulta["tipo"]:
                continue
            if consulta.get("bairro") and u["bairro"] != consulta["bairro"]:
                continue
            r = linhas.get(u["nome"])
            resultado.append(dict(unidade=u, quantidade=r["quantidade"] if r else None,
                                  referencia=r["referencia"] if r else None,
                                  fonte=r["fonte"] if r else None))
        return resultado

    def rota_estoque_gestor(self, env, metodo, id_):
        escopo = self.escopo(env)
        nomes = {UNIDADES[i]["nome"]: i for i in escopo}
        registros = self.repo.listar()
        if metodo == "GET" and not id_:
            return 200, [dict(r, unidade=nomes[r["ubs"]]) for r in registros if r["ubs"] in nomes], None
        if (metodo, bool(id_)) not in {("POST", False), ("PUT", True), ("DELETE", True)}:
            raise Falha(405, "Operação inválida.")
        dados = ler_json(env)
        versao = dados.get("versao")
        if id_:
            atual = next((r for r in registros if r["id"] == id_), None)
            if atual is None or atual["ubs"] not in nomes:
                raise Falha(404, "Estoque não encontrado na sua unidade.")
            if type(versao) is not int or not 1 <= versao <= 2147483647:
                raise Falha(422, "Recarregue a versão do estoque.")
        if metodo == "DELETE":
            self.repo.excluir(id_, versao)
            return 200, {"excluido": True}, None
        unidade = dados.get("unidade")
        if not isinstance(unidade, str) or unidade not in escopo:
            raise Falha(403, "Você não está autorizado a atualizar esta unidade.")
        if id_ and nomes[atual["ubs"]] != unidade:
            raise Falha(403, "Não é permitido transferir um registro entre unidades.")
        dados["ubs"] = UNIDADES[unidade]["nome"]
        informe = Informe.validar(dados, self.catalogo)
        return (200 if id_ else 201), {"id": self.repo.salvar(informe, id_, versao)}, None

    def buscar(self, consulta):
        nome = texto(consulta.get("nome"), 200, "nome")
        filtros = [texto(consulta[k], 120, k) if consulta.get(k) else "" for k in ("concentracao", "forma")]
        try:
            saida = subprocess.run(["java", "-Xmx48m", "-cp", str(RAIZ / "build/classes"),
                "br.com.vianux.medicamentos.ConsultaCatalogo", str(self.csv), nome, *filtros],
                capture_output=True, text=True, encoding="utf-8", check=True, timeout=6)
        except (OSError, subprocess.SubprocessError) as erro:
            raise Falha(503, "Busca temporariamente indisponível.") from erro
        resultados = []
        for linha in saida.stdout.splitlines():
            id_, distancia = linha.split("\t")
            resultados.append(dict(self.catalogo[id_], distancia=int(distancia)))
        return resultados

    def __call__(self, env, responder):
        """Validação e conflito mantêm seus códigos. Erros internos são registrados só no servidor."""
        from http import HTTPStatus
        try:
            status, conteudo, tipo = self.rota(env)
        except Falha as erro:
            status, conteudo, tipo = erro.status, {"erro": str(erro)}, None
        except Exception:
            logging.exception("Falha ao processar a requisição")
            status, conteudo, tipo = 500, {"erro": "Não foi possível concluir a operação."}, None
        if tipo is None:
            tipo = "application/json"
            conteudo = json.dumps(conteudo, ensure_ascii=False).encode()
        responder(f"{status} {HTTPStatus(status).phrase}", [("Content-Type", tipo+"; charset=utf-8"),
            ("Content-Length", str(len(conteudo))), ("Cache-Control","no-store"),
            ("X-Content-Type-Options","nosniff"), ("Content-Security-Policy",
            "default-src 'self'; object-src 'none'; frame-ancestors 'none'; base-uri 'none'")])
        return [conteudo]

    def rota(self, env):
        caminho, metodo = env["PATH_INFO"], env["REQUEST_METHOD"]
        consulta = dict((k, v[0]) for k,v in parse_qs(env.get("QUERY_STRING","")).items())
        if caminho in ARQUIVOS and metodo == "GET":
            nome, tipo = ARQUIVOS[caminho]
            return 200, (RAIZ / "frontend" / nome).read_bytes(), tipo
        if caminho == "/api/catalogo" and metodo == "GET":
            return 200, list(self.catalogo.values()), None
        if caminho == "/api/busca" and metodo == "GET":
            return 200, self.buscar(consulta), None
        if caminho == "/api/quantidades" and metodo == "GET":
            med = consulta.get("medicamento")
            if med not in self.catalogo:
                raise Falha(404, "Apresentação desconhecida.")
            return 200, self.repo.listar(med), None
        if caminho == "/api/unidades" and metodo == "GET":
            return 200, list(UNIDADES.values()), None
        if caminho == "/api/estoques" and metodo == "GET":
            return 200, self.estoques(consulta), None
        if caminho == "/api/gestor/unidades" and metodo == "GET":
            escopo = self.escopo(env)
            return 200, [u for u in UNIDADES.values() if u["id"] in escopo], None
        estoque = re.fullmatch(r"/api/gestor/estoques(?:/([0-9a-f-]{36}))?", caminho)
        if estoque:
            return self.rota_estoque_gestor(env, metodo, estoque.group(1))
        cadastro = re.fullmatch(r"/api/informes(?:/([0-9a-f-]{36}))?", caminho)
        if not cadastro:
            raise Falha(404, "Página ou recurso desconhecido.")
        esperado = ("Bearer " + self.senha).encode()
        if not self.senha or not hmac.compare_digest(env.get("HTTP_AUTHORIZATION","").encode(), esperado):
            raise Falha(401, "Chave do gestor inválida.")
        id_ = cadastro.group(1)
        if metodo == "GET" and not id_:
            return 200, self.repo.listar(), None
        if (metodo, bool(id_)) not in {("POST", False), ("PUT", True), ("DELETE", True)}:
            raise Falha(405, "Operação inválida para este endereço.")
        dados = ler_json(env)
        versao = dados.get("versao")
        if id_ and (type(versao) is not int or not 1 <= versao <= 2147483647):
            raise Falha(422, "Informe a versão exibida na consulta.")
        if metodo == "DELETE":
            self.repo.excluir(id_, versao)
            return 200, {"excluido": True}, None
        informe = Informe.validar(dados, self.catalogo)
        return (200 if id_ else 201), {"id": self.repo.salvar(informe, id_, versao)}, None


def ler_json(env):
    if env.get("CONTENT_TYPE","").split(";")[0] != "application/json":
        raise Falha(415, "Envie os dados em JSON.")
    try:
        tamanho = int(env.get("CONTENT_LENGTH") or 0)
        if not 0 < tamanho <= 8192:
            raise Falha(413, "Tamanho de requisição inválido.")
        dados = json.loads(env["wsgi.input"].read(tamanho))
        if not isinstance(dados, dict):
            raise ValueError()
        return dados
    except (ValueError, RecursionError) as erro:
        raise Falha(400, "Corpo JSON inválido.") from erro


def criar():
    return Aplicacao(Repositorio(os.getenv("ARQUIVO_BANCO", RAIZ / "var/informes.sqlite3"),
                                 os.environ.get("DATABASE_URL")), os.getenv("CHAVE_GESTOR", ""))


if __name__ == "__main__":
    from wsgiref.simple_server import make_server
    with make_server("127.0.0.1", int(os.getenv("PORT","8000")), criar()) as servidor:
        servidor.serve_forever()
