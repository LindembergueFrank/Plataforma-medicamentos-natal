"""Regras dos informes de quantidade registrados por unidade de saúde."""
from dataclasses import dataclass
from datetime import date
import unicodedata


class Falha(Exception):
    """A aplicação converte uma falha de domínio em resposta HTTP legível."""
    def __init__(self, status, mensagem):
        super().__init__(mensagem)
        self.status = status


def texto(valor, limite, campo):
    if not isinstance(valor, str) or not valor.strip() or len(valor) > limite or any(ord(c) < 32 for c in valor):
        raise Falha(422, f"Confira o campo {campo} (até {limite} caracteres).")
    return valor.strip()


@dataclass(frozen=True)
class Informe:
    medicamento: str
    ubs: str
    quantidade: int
    fonte: str
    referencia: str

    @classmethod
    def validar(cls, dados, catalogo):
        """Recusa catálogo desconhecido, quantidade inválida e datas inexistentes com HTTP 422."""
        medicamento = texto(dados.get("medicamento"), 32, "medicamento")
        if medicamento not in catalogo:
            raise Falha(422, "Selecione uma apresentação do catálogo.")
        quantidade = dados.get("quantidade")
        if type(quantidade) is not int or not 0 <= quantidade <= 2147483647:
            raise Falha(422, "Informe uma quantidade inteira entre 0 e 2147483647.")
        referencia = texto(dados.get("referencia"), 10, "data de referência")
        try:
            if date.fromisoformat(referencia).isoformat() != referencia:
                raise ValueError()
        except ValueError as erro:
            raise Falha(422, "Informe uma data válida no formato ano-mês-dia.") from erro
        return cls(medicamento, texto(dados.get("ubs"), 120, "UBS"), quantidade,
                   texto(dados.get("fonte"), 160, "fonte"), referencia)

    def valores(self):
        chave = " ".join(unicodedata.normalize("NFC", self.ubs).casefold().split())
        return self.medicamento, self.ubs, chave, self.quantidade, self.fonte, self.referencia
