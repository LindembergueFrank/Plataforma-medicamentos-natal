"""Cadastro inicial acadêmico. Credenciamento e estoque são informações distintas."""
SMS = "https://vacina.natal.rn.gov.br/pages/locais.php"
PFP = "https://brasil.celidoc.com/farmacia-popular/natal"
OFICIAL = "https://www.gov.br/saude/pt-br/composicao/sectics/farmacia-popular/publicacoes/farmacias-participante-do-programa-farmacia-popular/view"

def unidade(id, nome, tipo, bairro, endereco):
    return dict(id=id, nome=nome, tipo=tipo, bairro=bairro, endereco=endereco,
                fonte=SMS if tipo == "ubs" else PFP,
                credenciamento="não se aplica" if tipo == "ubs" else "listagem secundária de outubro de 2026; confirmar na fonte oficial")

UNIDADES = {u["id"]: u for u in [
    unidade("ubs-candelaria", "UBS Candelária", "ubs", "Candelária", "Rua Nossa Senhora de Candelária, 3042"),
    unidade("ubs-jiqui", "UBS Jiqui", "ubs", "Neópolis", "Rua União dos Palmares, 11"),
    unidade("usf-ponta-negra", "USF Ponta Negra", "ubs", "Ponta Negra", "Rua José Medeiros, 1"),
    unidade("fp-candelaria-6320", "Drogaria Candelária — 6320", "farmacia", "Candelária", "Av. Prudente de Morais, 6320"),
    unidade("fp-capim-macio-1460", "Drogacentro — 1460", "farmacia", "Capim Macio", "Av. Eng. Roberto Freire, 1460"),
    unidade("fp-alecrim-555", "Pague Menos — 555", "farmacia", "Alecrim", "Av. Coronel Estevam, 555"),
    unidade("fp-cidade-alta-724", "Pague Menos — 724", "farmacia", "Cidade Alta", "Av. Rio Branco, 724"),
]}

# Dados públicos de contato e georreferenciamento. Não preencher coordenadas
# ausentes com o centro do bairro: isso prejudicaria a ordenação por distância.
LOCALIZACAO = {
    "ubs-candelaria": ("8432328295", None, None, "https://cnes2.datasus.gov.br/Mod_Conjunto.asp?VCo_Unidade=2408102408848", None),
    "ubs-jiqui": ("8432328385", -5.8647239, -35.2084025, "https://cnes2.datasus.gov.br/Mod_Conjunto.asp?VCo_Unidade=2408102408856", "https://idoutor.com/posto-de-saude/rn/natal/ubs-jiqui-2408856"),
    "usf-ponta-negra": ("8432328410", -5.88428, -35.17235, "https://cnes2.datasus.gov.br/Mod_Conjunto.asp?VCo_Unidade=2408102408783", "https://saudenopais.com/estabelecimento/rn/usf-ponta-negra-cnes-2408783/"),
    "fp-candelaria-6320": ("8432062222", None, None, "https://remediobarato.com/farmacia/drogaria-paiva-54865/s", None),
    "fp-capim-macio-1460": ("8432183352", -5.86227, -35.19060, "https://maiscnpj.com.br/cnpj/04819449000218-drogacentro-ltda", "https://eguias.net/empresa/favoritos-supermercados/natal/rn/2152519"),
    "fp-alecrim-555": ("8440028282", -5.81876, -35.23280, "https://eguias.net/empresa/farmacias-pague-menos/natal/rn/3535853", "https://eguias.net/empresa/farmacias-pague-menos/natal/rn/3535853"),
    "fp-cidade-alta-724": ("8432154561", None, None, "https://www.farmaciaai.com/farmacia/natal/cidade-alta-farmacia-pague-menos-loja-76", None),
}
for id_, (telefone, latitude, longitude, fonte_contato, fonte_coordenadas) in LOCALIZACAO.items():
    UNIDADES[id_].update(telefone=telefone, latitude=latitude, longitude=longitude,
                         fonte_contato=fonte_contato, fonte_coordenadas=fonte_coordenadas,
                         precisao_localizacao="aproximada por endereço" if latitude is not None else "não verificada")
