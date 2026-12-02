# Medicamentos nas UBS de Natal

Aplicação acadêmica da III Unidade de Programação Avançada da UFRN. O gestor cadastra, consulta, corrige e exclui informes por UBS. O cidadão confirma uma apresentação e consulta a quantidade registrada, a fonte e a data. A carga inicial reproduz quatro linhas históricas da UBS Candelária. [Fontes e referências](docs/FONTES.md).

[Aplicação publicada](https://medicamentos-natal-academico-ii8j.onrender.com/) · [Documento de requisitos da III Unidade (PDF)](docs/Documento_de_Requisitos_Medicamentos_Natal.pdf)

## Executar no computador

Requer Bash, JDK 17 ou superior e Python 3.10 ou superior com SQLite. Execute na raiz do repositório:

```bash
bash backend/compilar.sh
read -rsp 'Escolha a chave local do gestor: ' CHAVE_GESTOR
echo
export CHAVE_GESTOR
python3 -m backend.app
```

Abra http://127.0.0.1:8000 para pesquisar e http://127.0.0.1:8000/gestor para manter os informes. O arquivo var/informes.sqlite3 guarda os dados entre execuções. No Render a aplicação usa Gunicorn, PostgreSQL e uma chave gerada em CHAVE_GESTOR, disponível ao titular na seção Environment do serviço.

## Organização

- [Frontend](frontend/) contém as duas telas HTML, o estilo e os módulos JavaScript. A chave permanece em memória enquanto a página está aberta.
- [Controlador HTTP](backend/app.py) trata autenticação, rotas e respostas. [Informe](backend/domain.py) valida os dados. O [Repository](backend/repository.py) concentra SQL, transações e controle de versão para impedir sobreposição de edições.
- O [adaptador Java](backend/ConsultaCatalogo.java) chama [BuscaMedicamentos](src/main/java/br/com/vianux/medicamentos/BuscaMedicamentos.java) e [WagnerFischer.java](src/main/java/br/com/vianux/medicamentos/WagnerFischer.java). Mantém a ordenação e os filtros da implementação original.
- [Catálogo da aplicação](dados/catalogo-web.csv) e [carga inicial](dados/informes-iniciais.csv). A amostra fictícia da primeira implementação permanece em [catalogo-demonstracao.csv](dados/catalogo-demonstracao.csv).

## Demonstração

Pesquise “metformna”, confirme metformina 500 mg e consulte o informe histórico. No painel de gestão, cadastre um informe em “UBS de exercício” com fonte “Simulação de aula”. Consulte pelo cidadão, altere a quantidade, consulte novamente e confirme a exclusão. Uma apresentação sem informes aparece sem contagem. Um informe com quantidade zero aparece com zero.

## Verificação

```bash
bash backend/compilar.sh
python3 -m unittest discover -s backend/test
bash executar.sh testar
bash executar.sh validar
```

O demonstrador original também aceita `bash executar.sh comparar dipirna dipirona` e `bash executar.sh buscar dipirna 1 "500 mg" comprimido`. [Validação independente do algoritmo](docs/VALIDACAO.md).
