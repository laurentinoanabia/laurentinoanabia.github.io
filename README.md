# laurentinoanabia.github.io

- **Raiz:** ANA OS, app pessoal privado (login, dados no Supabase). Configuração e manutenção em
  [docs/ana-os.md](docs/ana-os.md).
- **/portfolio/:** parte pública do hub acadêmico e profissional de Ana Beatriz Laurentino (Ciências
  Econômicas, UFPB), descrita abaixo. Os endereços antigos, de quando ela ficava na raiz, redirecionam.

- **O que é público:** formação, experiências, projetos selecionados, estudos, competências com as
  evidências e contato profissional.
- **O que nunca entra aqui:** notas, reuniões, tarefas, nomes de professores, colegas ou coordenação,
  processos seletivos, documentos de terceiros. Este repositório é público, inclusive o histórico.
- **Sala de Ações:** continua no próprio repositório e site
  (https://laurentinoanabia.github.io/Sala_de_acoes/). O Hub lê as atividades de lá em vez de copiá-las;
  cada trabalho tem um único lugar de verdade.

## Como editar

1. Edite os registros em `dados/<entidade>/<slug>.yaml` (perfil em `dados/perfil.yaml`). Os campos de cada
   entidade e as relações permitidas estão em `esquema/entidades.yaml`. Um registro com
   `origem: sala/<id>` herda título, data e arquivos da atividade da Sala de Ações. Para conferir só os
   dados: `python ferramentas/dados.py validar` (ou `resumo`, ou `sql` para o esquema do Supabase).
2. Gere e confira: `python ferramentas/gerar.py --checar`
   (com uma cópia local da Sala de Ações: `SALA_DIR=../Sala_de_acoes python ferramentas/gerar.py --checar`).
3. Abra um pull request. O GitHub Actions gera e checa; o merge no `main` publica.

A checagem falha se um link estiver quebrado, se um endereço da Sala de Ações citado não existir
(conferido contra `Sala_de_acoes/portfolio/urls.txt`) se aparecer um termo que não pode ser público ou se um
registro for inválido (referência inexistente, campo privado preenchido, status fora da lista).

## Estrutura

```
esquema/entidades.yaml     entidades, campos, relações; base da validação e do SQL do Supabase
dados/                     registros públicos (um YAML por registro)
ferramentas/gerar.py       gera _site/ (e --checar), incluindo _site/dados/hub.json
ferramentas/dados.py       validar | resumo | sql
ferramentas/hub/           modelo.py (dados e relações), sql.py, fontes.py, paginas.py, checar.py
testes/                    testes do modelo (python -m unittest discover -s testes)
docs/diagnostico-e-plano.md diagnóstico técnico e plano por fase
modelos/                   páginas (Jinja2)
estatico/                  hub.css, fontes self-hosted (OFL), marca.svg
.github/workflows/site.yml publicação no GitHub Pages (diária e a cada merge)
```
