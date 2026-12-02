# Proveniência dos dados

O catálogo web reúne 13 apresentações de 11 medicamentos; seis compõem a base original e sete foram acrescentadas do catálogo de demonstração. Em 2 de dezembro de 2026, a página UBS do [painel da primeira unidade](https://datastudio.google.com/reporting/0c91df51-9ce5-460c-b506-5542addbe771/page/X2aZF), filtrada exclusivamente por UBS Candelária, mostrou os registros abaixo. A data de posição indicada no painel era 31 de agosto de 2026. Os números são transcrições históricas. A aplicação não os atualiza automaticamente.

| Nome no catálogo | Denominação no painel | Quantidade registrada |
| --- | --- | ---: |
| metformina | Cloridrato de metformina, 500 mg, comprimido | 880 |
| atenolol | Atenolol, 25 mg, comprimido | 480 |
| prednisona | Prednisona, 5 mg, comprimido | 686 |
| enalapril | Maleato de enalapril, 10 mg, comprimido | 730 |

A [REMUME de Natal](https://natal.rn.gov.br/media/sms/medicamentos_sms.pdf) registra dipirona em comprimido de 500 mg e solução oral de 500 mg/mL. Essas duas apresentações entram no catálogo sem quantidade histórica. A ausência de informe significa que o projeto não recebeu uma contagem.

O [elenco do Farmácia Popular](https://www.gov.br/saude/pt-br/composicao/sectics/farmacia-popular/arquivos/lista-de-medicamentos-e-insumos-pfpb.pdf) identifica o cloridrato de metformina 500 mg no grupo diabetes. Esse elenco descreve cobertura do programa. Os informes de UBS provêm do painel acadêmico do projeto.

O Ministério da Saúde descreve o [MedSUS](https://www.gov.br/pt-br/apps/medsus) como aplicativo de consulta. Segundo a [página institucional da Rename](https://www.gov.br/saude/pt-br/composicao/sectics/rename), suas monografias incluem princípio ativo, apresentação e indicação. A pesquisa desta versão consultou a documentação pública do aplicativo. Não houve acesso direto às monografias móveis. A plataforma apresenta identificação e apresentação, sem posologia.

## Estabelecimentos e dados de teste

O cadastro em [backend/unidades.py](../backend/unidades.py) reúne três UBS/USF e quatro farmácias de referência em seis bairros. As referências cadastradas são a [lista municipal de locais](https://vacina.natal.rn.gov.br/pages/locais.php) e uma [listagem secundária de farmácias](https://brasil.celidoc.com/farmacia-popular/natal); o credenciamento deve ser conferido na [fonte oficial do Ministério da Saúde](https://www.gov.br/saude/pt-br/composicao/sectics/farmacia-popular/publicacoes/farmacias-participante-do-programa-farmacia-popular/view). Não se presume cobertura ou disponibilidade com base no credenciamento.

- [catalogo-demonstracao.csv](../dados/catalogo-demonstracao.csv): massa original de testes do algoritmo.
- [catalogo-web.csv](../dados/catalogo-web.csv): 13 apresentações pesquisáveis.
- [informes-iniciais.csv](../dados/informes-iniciais.csv): quatro contagens históricas da UBS Candelária.
- [estoques-teste.csv](../dados/estoques-teste.csv): 66 contagens fictícias, incluindo dez zeros, distribuídas pelos sete estabelecimentos. Data de referência de teste: 02/12/2026. Não são transcrições do Looker Studio.

A carga de teste é opcional (`CARGA_TESTE_ESTOQUE=1`) e não substitui registros existentes. Em uma base vazia, a soma das cargas é de 70 registros (dez por estabelecimento). Alterações posteriores do gestor podem modificar esses números. Os registros de simulação devem manter a indicação de procedência no campo fonte. Ausência de contagem não equivale a estoque zero.

