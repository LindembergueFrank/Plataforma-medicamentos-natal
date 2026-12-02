# Regras de negócio — ConsultaFarma Natal

## Atores e acesso
| Ator | Permissões |
| --- | --- |
| Cidadão | Consulta pública do catálogo e estoques por bairro e tipo de estabelecimento. |
| Gestor de UBS/USF | Consulta e manutenção das unidades de saúde autorizadas. |
| Gestor de farmácia | Consulta e manutenção das farmácias autorizadas. |
| Gestor de ambos | Atua nas unidades dos dois tipos que constam de seu escopo. |
| Administrador de demonstração | Chave geral com acesso às unidades cadastradas. |

A escolha do perfil na interface é um filtro, não uma concessão de permissão. O servidor valida a chave e o escopo em cada operação de manutenção. As credenciais locais são provisionadas por configuração; não existe cadastro autônomo de gestores.

## Regras
| ID | Regra |
| --- | --- |
| RN01 | O cidadão não precisa autenticar-se. |
| RN02 | Cada estabelecimento tem identificador, nome, tipo, bairro e endereço. |
| RN03 | Uma apresentação é identificada por seu código de catálogo. |
| RN04 | Há no máximo um registro de estoque por apresentação e estabelecimento. |
| RN05 | A manutenção exige chave válida e estabelecimento autorizado. |
| RN06 | A quantidade deve ser inteira e não negativa; fonte e data são obrigatórias. |
| RN07 | Zero indica contagem sem unidades; ausência de registro significa quantidade desconhecida. |
| RN08 | A consulta apresenta a última contagem, não uma garantia de estoque em tempo real. |
| RN09 | Credenciamento não comprova cobertura de uma apresentação nem sua disponibilidade. |
| RN10 | Atualizações e exclusões pela API exigem a versão atual do registro; conflitos retornam HTTP 409. |
| RN11 | A atualização pelo endpoint de estoque não pode transferir registros entre estabelecimentos. |
| RN12 | A carga simulada é opcional, identificada por fonte e aplicada uma vez por banco sem sobrescrever registros. |

## Roteiro de homologação
1. Pesquisar metformna e selecionar metformina 500 mg; comparar bairro e tipo de estabelecimento.
2. Confirmar quantidade zero e estoque não informado como situações distintas.
3. Autenticar com a chave administrativa; selecionar UBS, farmácia e ambos.
4. Atualizar uma contagem de demonstração, preservar a indicação de simulação e verificar a consulta pública.
5. Testar credencial de uma única unidade; confirmar que tentativa de escrita fora do escopo retorna HTTP 403.
6. Testar versão desatualizada do registro, entrada negativa e ausência de autenticação.
7. Reiniciar a aplicação e verificar que a carga de teste não sobrescreve alterações.

## Limites atuais
Cadastro de unidades e catálogo mantidos em arquivos versionados; as contagens são persistidas em SQL. O projeto não integra automaticamente o Looker Studio ou os sistemas dos estabelecimentos. A lista de farmácias necessita confirmação oficial. Não há provisionamento de credenciais individuais pela interface. O armazenamento persistente no Render depende de DATABASE_URL configurada corretamente.
