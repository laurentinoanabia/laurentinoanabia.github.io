# Academic & Career Hub

Parte pública do hub acadêmico e profissional de Ana Beatriz Laurentino (Ciências Econômicas, UFPB),
publicada em https://laurentinoanabia.github.io/.

- **O que é público:** formação, experiências, projetos selecionados, estudos, competências com as
  evidências e contato profissional.
- **O que nunca entra aqui:** notas, reuniões, tarefas, nomes de professores, colegas ou coordenação,
  processos seletivos, documentos de terceiros. Este repositório é público, inclusive o histórico.
- **Sala de Ações:** continua no próprio repositório e site
  (https://laurentinoanabia.github.io/Sala_de_acoes/). O Hub lê as atividades de lá em vez de copiá-las;
  cada trabalho tem um único lugar de verdade.

## Como editar

1. Edite `conteudo/hub.yaml` (apresentação, formação, experiências, projetos em destaque, estudos,
   competências e contato). Projetos e evidências são citados pelo id da atividade na Sala de Ações
   (o nome do arquivo em `Sala_de_acoes/portfolio/conteudo/atividades/`).
2. Gere e confira: `python ferramentas/gerar.py --checar`
   (com uma cópia local da Sala de Ações: `SALA_DIR=../Sala_de_acoes python ferramentas/gerar.py --checar`).
3. Abra um pull request. O GitHub Actions gera e checa; o merge no `main` publica.

A checagem falha se um link estiver quebrado, se um endereço da Sala de Ações citado não existir
(conferido contra `Sala_de_acoes/portfolio/urls.txt`) ou se aparecer um termo que não pode ser público.

## Estrutura

```
conteudo/hub.yaml          conteúdo próprio do Hub
ferramentas/gerar.py       gera _site/ (e --checar)
ferramentas/hub/           fontes.py (leitura), paginas.py (montagem e régua), checar.py
modelos/                   páginas (Jinja2)
estatico/                  hub.css, fontes self-hosted (OFL), marca.svg
.github/workflows/site.yml publicação no GitHub Pages (diária e a cada merge)
```
