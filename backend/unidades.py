"""Cadastro inicial acadêmico. Credenciamento e estoque são informações distintas."""
SMS = "https://vacina.natal.rn.gov.br/pages/locais.php"
PFP = "https://brasil.celidoc.com/farmacia-popular/natal"
OFICIAL = "https://www.gov.br/saude/pt-br/composicao/sectics/farmacia-popular/publicacoes/farmacias-participante-do-programa-farmacia-popular/view"

def unidade(id, nome, tipo, bairro, endereco):
    return dict(id=id, nome=nome, tipo=tipo, bairro=bairro, endereco=endereco,
                fonte=SMS if tipo == "ubs" else PFP,
                credenciamento="não se aplica" if tipo == "ubs" else "listagem secundária de outubro de 2026; confirmar na fonte oficial")

UNIDADES = {u["id"]: u for u in [
    unidade("ubs-candelaria", "UBS Candelária", "ubs", "Candelária", "Rua Barão do Açú, s/n"),
    unidade("ubs-jiqui", "UBS Jiqui", "ubs", "Neópolis", "Rua União dos Palmares, 11"),
    unidade("usf-ponta-negra", "USF Ponta Negra", "ubs", "Ponta Negra", "Rua José Medeiros, s/n"),
    unidade("fp-candelaria-6320", "Drogaria Candelária — 6320", "farmacia", "Candelária", "Av. Prudente de Morais, 6320"),
    unidade("fp-capim-macio-1460", "Drogacentro — 1460", "farmacia", "Capim Macio", "Av. Eng. Roberto Freire, 1460"),
    unidade("fp-alecrim-555", "Pague Menos — 555", "farmacia", "Alecrim", "Av. Coronel Estevam, 555"),
    unidade("fp-cidade-alta-724", "Pague Menos — 724", "farmacia", "Cidade Alta", "Av. Rio Branco, 724"),
]}
