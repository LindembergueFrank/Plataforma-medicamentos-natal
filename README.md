# ConsultaFarma Natal

Plataforma acadêmica de consulta e atualização de estoques de medicamentos em Natal/RN, desenvolvida para a III Unidade de Programação Avançada da UFRN. Evolui o dashboard original do Looker Studio para uma aplicação web interativa, com pesquisa aproximada por Wagner–Fischer e gestão de contagens por estabelecimento.

**[Acessar plataforma](https://consultafarma-natal.onrender.com/)** · **[Área do gestor](https://consultafarma-natal.onrender.com/gestor)** · [Dashboard de origem](https://datastudio.google.com/reporting/0c91df51-9ce5-460c-b506-5542addbe771)

## Funcionalidades

- **Cidadão:** pesquisa por nome, concentração e forma farmacêutica; filtros por bairro e tipo de estabelecimento; consulta de quantidade, data e fonte.
- **Localização opcional:** o cidadão pode autorizar a geolocalização no navegador. A distância aproximada em linha reta é calculada localmente pela fórmula de Haversine, sem transmitir a posição ao backend; unidades com coordenadas conhecidas são ordenadas por proximidade. Cada estabelecimento exibe endereço, telefone e links de mapa e rota. Os links externos são abertos apenas por ação do cidadão. Sem permissão, os filtros por bairro e tipo continuam disponíveis. Atualmente, sete unidades têm contato cadastrado e quatro têm coordenadas de referência; as três restantes exibem distância indisponível até validação.
- **Catálogo de medicamentos:** seção expansível na página inicial, carregada de `/api/catalogo`, ordenada alfabeticamente, com busca por nome ou apresentação (inclusive sem acentos), filtro por categoria, contador e seleção direta para consultar estoque. Os filtros de bairro e tipo de estabelecimento continuam aplicáveis; cadastro não significa disponibilidade.
- **Gestor:** autenticação por chave, seleção de perfil (UBS/USF, farmácia ou ambos), escolha de unidade autorizada e atualização de estoque.
- **Controle de acesso:** escopo por estabelecimento validado no servidor, chave administrativa geral e suporte a credenciais locais provisionadas por configuração.
- **Consistência:** unicidade de apresentação por unidade, transações SQL, validação de entradas e controle de versão para evitar sobrescritas concorrentes.
- **Interface:** HTML, CSS e JavaScript responsivos, identidade visual azul clínico e favicon SVG com cápsula e símbolo de saúde.

## Base de demonstração

| Indicador | Quantidade |
| --- | ---: |
| Medicamentos distintos | 11 |
| Apresentações farmacêuticas | 13 |
| UBS/USF de referência | 3 |
| Farmácias de referência | 4 |
| Bairros | 6 |
| Contagens históricas iniciais | 4 |
| Contagens simuladas opcionais | 66 |
| Total esperado em banco novo com carga de teste | 70 |

Os valores acima descrevem a carga inicial, não o estado atual de um banco já editado. Os quatro registros históricos referem-se a 31/08/2026; as simulações são explicitamente identificadas na fonte. Credenciamento no Farmácia Popular não equivale a cobertura de uma apresentação ou disponibilidade real. A lista de farmácias requer confirmação oficial.

## Arquitetura

```mermaid
flowchart TD
    C[Cidadão] --> F[Frontend HTML CSS JavaScript]
    G[Gestor] --> F
    F --> A[API WSGI Python]
    A --> J[Java: busca Wagner-Fischer]
    A --> R[Repository SQL]
    J --> D[Catálogo CSV]
    R --> B[(PostgreSQL ou SQLite)]
```

| Componente | Tecnologia |
| --- | --- |
| Interface | HTML5, CSS3, JavaScript |
| API e domínio | Python 3.10+, WSGI, Gunicorn em hospedagem |
| Pesquisa aproximada | Java 17+, algoritmo Wagner–Fischer |
| Persistência | PostgreSQL via psycopg ou SQLite local |
| Implantação | Docker, Render |

## Executar localmente

Requisitos: Bash, JDK 17 ou superior e Python 3.10 ou superior. Na raiz do repositório:

```bash
bash backend/compilar.sh
read -rsp 'Escolha a chave local do gestor: ' CHAVE_GESTOR
echo
export CHAVE_GESTOR
export CARGA_TESTE_ESTOQUE=1
python3 -m backend.app
```

Acesse [http://127.0.0.1:8000](http://127.0.0.1:8000) para consulta e [http://127.0.0.1:8000/gestor](http://127.0.0.1:8000/gestor) para atualizar estoques. O SQLite local fica em `var/informes.sqlite3`. Para executar sem a carga simulada em um banco novo, defina `CARGA_TESTE_ESTOQUE=0`.

## Configuração e segurança

| Variável | Finalidade |
| --- | --- |
| `CHAVE_GESTOR` | Credencial administrativa; manter em segredo. |
| `DATABASE_URL` | Conexão PostgreSQL; sem ela, o backend usa SQLite. |
| `ARQUIVO_BANCO` | Caminho opcional para SQLite local. |
| `CARGA_TESTE_ESTOQUE` | Ativa a importação única das contagens simuladas quando igual a 1. |
| `GESTORES_JSON` | Objeto JSON com hashes SHA-256 de credenciais locais de alta entropia associados a listas de IDs de unidades. |

Nunca versionar chaves, URLs com senhas ou credenciais. No Render, configurar as variáveis em Environment; confirmar `DATABASE_URL` antes de considerar a persistência garantida. A chave geral não deve ser distribuída a gestores locais. As chaves locais precisam ser provisionadas antes de utilização individual.

## API

| Método | Rota | Finalidade |
| --- | --- | --- |
| GET | /api/catalogo | Catálogo pesquisável com categorias farmacológicas |
| GET | /api/busca?nome=metformna | Pesquisa aproximada |
| GET | /api/unidades | Cadastro de estabelecimentos, contatos e coordenadas quando conhecidas |
| GET | /api/estoques?medicamento=NAT-01 | Estoques por unidade, com filtros opcionais tipo e bairro |
| GET | /api/gestor/unidades | Unidades autorizadas |
| GET | /api/gestor/estoques | Estoques no escopo autorizado |
| POST | /api/gestor/estoques | Criar contagem |
| PUT | /api/gestor/estoques/{id} | Atualizar contagem com versão |
| DELETE | /api/gestor/estoques/{id} | Excluir contagem com versão pela API |

As rotas de gestão exigem cabeçalho Authorization com token Bearer. As rotas antigas /api/quantidades e /api/informes permanecem por compatibilidade; a segunda exige chave administrativa.

## Organização do repositório

- [frontend/](frontend/): interface do cidadão e do gestor.
- [backend/app.py](backend/app.py): controlador HTTP e autorização.
- [backend/domain.py](backend/domain.py): validação de contagens.
- [backend/repository.py](backend/repository.py): persistência, transações e carga inicial.
- [backend/unidades.py](backend/unidades.py): estabelecimentos e bairros.
- [src/main/java/](src/main/java/): implementação do algoritmo.
- [dados/](dados/): catálogo, identificação e cargas histórica e simulada.
- [backend/test/](backend/test/): testes do backend.
- [Dockerfile](Dockerfile) e [render.yaml](render.yaml): referência de implantação.

## Testes e demonstração

```bash
bash backend/compilar.sh
python3 -m unittest discover -s backend/test
bash executar.sh testar
bash executar.sh validar
```

1. Pesquise **metformna** e confirme metformina 500 mg.
2. Abra o catálogo, filtre uma categoria ou pesquise por nome e selecione uma apresentação. Altere bairro e tipo de estabelecimento para atualizar sua consulta.
3. Entre na área do gestor com uma chave autorizada, selecione uma unidade e altere uma contagem simulada.
4. Consulte novamente como cidadão e verifique a alteração, a data e a origem.
5. Compare quantidade zero e estoque não informado.
6. Autorize a localização, verifique a ordenação e os links de telefone/mapa; desative a localização ou negue a permissão para testar o fluxo alternativo. A distância em linha reta não é distância de percurso, e estoque simulado não comprova disponibilidade.

O demonstrador Java também aceita `bash executar.sh comparar dipirna dipirona`. A execução dos testes e a publicação devem ser verificadas na versão implantada.

## Documentação

- [Regras de negócio e roteiro de homologação](docs/REGRAS_DE_NEGOCIO.md)
- [Fontes e procedência dos dados](docs/FONTES.md)
- [Validação do algoritmo](docs/VALIDACAO.md)
- [Documento original de requisitos da III Unidade](docs/Documento_de_Requisitos_Medicamentos_Natal.pdf)

Projeto acadêmico | Natal/RN.
