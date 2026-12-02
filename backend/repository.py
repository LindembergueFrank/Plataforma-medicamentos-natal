"""Repository SQL. Uma transação por operação mantém cada informe consistente."""
import csv
import os
import sqlite3
from contextlib import contextmanager
from pathlib import Path
from uuid import uuid4

from .domain import Falha, Informe


class Repositorio:
    def __init__(self, arquivo, url=None):
        self.arquivo = arquivo
        self.url = url
        if url:
            import psycopg
            from psycopg.rows import dict_row
            self.conectar = lambda: psycopg.connect(url, row_factory=dict_row, connect_timeout=8)
            self.duplicado = psycopg.errors.UniqueViolation
        else:
            Path(arquivo).parent.mkdir(parents=True, exist_ok=True)
            self.conectar = self._sqlite
            self.duplicado = sqlite3.IntegrityError

    def _sqlite(self):
        conexao = sqlite3.connect(self.arquivo, timeout=10)
        conexao.row_factory = sqlite3.Row
        return conexao

    @contextmanager
    def transacao(self):
        db = self.conectar()
        try:
            yield db
            db.commit()
        except Exception:
            db.rollback()
            raise
        finally:
            db.close()

    def executar(self, db, sql, args=()):
        return db.execute(sql.replace("?", "%s") if self.url else sql, args)

    def iniciar(self):
        """O marcador e a carga inicial são gravados juntos; exclusões persistem ao reiniciar."""
        with self.transacao() as db:
            if self.url:
                db.execute("SELECT pg_advisory_xact_lock(731690)")
            else:
                db.execute("BEGIN IMMEDIATE")
            db.execute("CREATE TABLE IF NOT EXISTS versao (numero INTEGER PRIMARY KEY)")
            db.execute("""CREATE TABLE IF NOT EXISTS informes (
                id TEXT PRIMARY KEY, medicamento TEXT NOT NULL, ubs TEXT NOT NULL,
                chave_ubs TEXT NOT NULL, quantidade INTEGER NOT NULL CHECK (quantidade >= 0),
                fonte TEXT NOT NULL, referencia TEXT NOT NULL, versao INTEGER NOT NULL DEFAULT 1,
                UNIQUE(medicamento, chave_ubs))""")
            if not db.execute("SELECT numero FROM versao WHERE numero=1").fetchone():
                arquivo = Path(__file__).resolve().parents[1] / "dados/informes-iniciais.csv"
                with arquivo.open(encoding="utf-8") as origem:
                    for linha in csv.DictReader(origem, delimiter=";"):
                        linha["quantidade"] = int(linha["quantidade"])
                        self._inserir(db, Informe(**linha))
                db.execute("INSERT INTO versao VALUES (1)")
            # Carga acadêmica opt-in: preserva contagens existentes e não recria
            # registros removidos pelo gestor após a primeira importação.
            if os.getenv("CARGA_TESTE_ESTOQUE", "0") == "1" and not db.execute(
                "SELECT numero FROM versao WHERE numero=2").fetchone():
                arquivo = Path(__file__).resolve().parents[1] / "dados/estoques-teste.csv"
                with arquivo.open(encoding="utf-8") as origem:
                    for linha in csv.DictReader(origem, delimiter=";"):
                        linha["quantidade"] = int(linha["quantidade"])
                        informe = Informe(**linha)
                        valores = informe.valores()
                        self.executar(db, """INSERT INTO informes
                            (id,medicamento,ubs,chave_ubs,quantidade,fonte,referencia)
                            VALUES (?,?,?,?,?,?,?) ON CONFLICT (medicamento,chave_ubs) DO NOTHING""",
                            (str(uuid4()), *valores))
                db.execute("INSERT INTO versao VALUES (2)")

    def listar(self, medicamento=None):
        sql = "SELECT id, medicamento, ubs, quantidade, fonte, referencia, versao FROM informes"
        args = ()
        if medicamento is not None:
            sql += " WHERE medicamento=?"
            args = (medicamento,)
        with self.transacao() as db:
            return [dict(r) for r in self.executar(db, sql + " ORDER BY chave_ubs, medicamento", args)]

    def _inserir(self, db, informe):
        id_ = str(uuid4())
        self.executar(db, """INSERT INTO informes
            (id,medicamento,ubs,chave_ubs,quantidade,fonte,referencia) VALUES (?,?,?,?,?,?,?)""",
            (id_, *informe.valores()))
        return id_

    def salvar(self, informe, id_=None, versao=None):
        """Traduz colisões de UBS/apresentação em 409 sem substituir o registro anterior."""
        try:
            with self.transacao() as db:
                if id_ is None:
                    return self._inserir(db, informe)
                cursor = self.executar(db, """UPDATE informes SET medicamento=?,ubs=?,chave_ubs=?,
                    quantidade=?,fonte=?,referencia=?,versao=versao+1 WHERE id=? AND versao=?""",
                    (*informe.valores(), id_, versao))
                self._confirmar(cursor)
                return id_
        except self.duplicado as erro:
            raise Falha(409, "Já existe um informe dessa apresentação para a UBS.") from erro

    @staticmethod
    def _confirmar(cursor):
        if cursor.rowcount != 1:
            raise Falha(409, "O informe mudou ou foi excluído. Recarregue a lista.")

    def excluir(self, id_, versao):
        with self.transacao() as db:
            self._confirmar(self.executar(db, "DELETE FROM informes WHERE id=? AND versao=?", (id_, versao)))
