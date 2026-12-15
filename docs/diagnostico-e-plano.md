# Diagnóstico técnico e plano do Academic & Career Hub

15/12/2026. Atualiza a proposta aprovada no mesmo dia com o briefing "Reformulação completa".

## 1. Diagnóstico

### O que existe e funciona

| Peça | Onde | Tecnologia | Estado |
|---|---|---|---|
| Hub público | `laurentinoanabia.github.io` (este repositório) | gerador Python (Jinja2 + YAML), CSS e JS sem framework, GitHub Pages via Actions | no ar, 1 página |
| Site da Sala de Ações | `Sala_de_acoes` | o mesmo tipo de gerador, 166 páginas, busca e filtros no navegador | no ar; endereços protegidos por `portfolio/urls.txt` |
| Base fundamentalista | `Sala_de_acoes` | coleta CVM semanal no Actions + tarefa diária (uma empresa por dia) | em andamento; não pode quebrar |
| Meu Ano 2027 | `meuano` | app de página única, dados só no navegador (localStorage) | faculdade com SIGAA, notas, faltas e CRA; agenda; metas; hábitos |
| Materiais da graduação | `estudos_faculdadep2` | pastas por disciplina (2º período) | público |
| Plano de estudos | `bi-30dias` | cronograma e diário | planejado; diário em branco |

### Testes feitos

- **Responsividade:** 7 páginas (Hub e Sala de Ações) em 360, 768 e 1440 px: nenhuma rolagem horizontal.
- **Acessibilidade:** todas com um `h1`, sem saltos de nível de título, sem imagem sem `alt`, sem campo sem rótulo.
  Ponto fraco: no Hub, links empilhados em lista (competências) têm menos de 24 px de altura, pequenos para o dedo.
- **Desempenho:** páginas carregam em menos de 150 ms localmente. As páginas da base fundamentalista têm 430 KB de
  HTML cada (tabelas completas), o mais pesado do conjunto. Fontes próprias somam 95 KB.

### Conteúdo repetido, desatualizado ou mal organizado

1. **Duplicação:** a linha do tempo de `Sala_de_acoes/portfolio/site.yaml` (26 marcos digitados à mão) repete datas
   que já estão nas atividades. A descrição da Sala de Ações aparecia em dois arquivos. A Fase 1 tirou a do Hub.
2. **Categoria vaga:** na Sala de Ações, "Outras atividades" mistura evento (ENEX), monitor de mercado e ferramenta.
   No Hub, cada item agora tem uma categoria da sua lista.
3. **Projeto fora das atividades:** a pesquisa do CORECON-PB vive numa página própria (`educacao-financeira.yaml`), não
   como atividade. O Hub agora a trata como projeto.
4. **Status a revisar:** "Boletins Executivos do 3T26" está "em revisão" desde 07/12. A apresentação final no
   CORECON-PB (15/12) ainda aparece como prevista.
5. **Lacunas reais, que não serão inventadas:** disciplinas do 1º período, ementas, cursos externos, certificados,
   horas estudadas e níveis de competência. Ficam vazios até você preencher.
6. **Privacidade:** o repositório público `estudos_faculdadep2` traz nomes de professores nos READMEs. O Hub não os
   publica, mas eles já estão abertos lá.

### Sobreposição com o Meu Ano

O Meu Ano já faz parte do que a Fase 6 pede (faculdade, agenda, metas), mas os dados ficam só no navegador, sem login e
sem ligação com o resto. Recomendação para a Fase 6: importar o backup do Meu Ano (faculdade e agenda) para o banco
privado e deixar o Meu Ano com o que é vida pessoal (hábitos, treino, diário, finanças). Assim não existem dois
lugares para a mesma prova.

## 2. Arquitetura recomendada

- **Um esquema só** (`esquema/entidades.yaml`) define as 14 entidades, os campos, os valores permitidos e o que é
  privado. Ele valida os dados públicos, gera as páginas e gera o SQL do banco privado. Mudar um campo é mudar um
  lugar.
- **Dados públicos:** um arquivo por registro em `dados/<entidade>/`. O que já existe na Sala de Ações não é copiado:
  o registro diz `origem: sala/<id>` e herda título, data, status, resumo, link e documentos de lá.
- **Ids e relações:** todo registro tem id `entidade/nome`. As relações são ligadas nos dois sentidos: se um projeto
  cita uma competência, a competência mostra o projeto.
- **Indicadores** calculados do modelo (projetos, experiências, empresas da carteira, documentos de autoria própria,
  cursos concluídos). Nenhum número fixo no código.
- **Site público:** continua estático no GitHub Pages, gerado pelo mesmo Python. Busca e filtros vão rodar no navegador
  sobre `dados/hub.json`, que já é publicado.
- **Área privada (Fase 6):** Supabase. O SQL já sai do esquema, com Row Level Security em todas as tabelas: só a dona
  lê e escreve, e o papel anônimo não tem acesso. Login por link mágico, sem senha no repositório.
- **Atualizar sem mexer em código:** até a Fase 6, um registro novo é um arquivo YAML pequeno, editável pelo próprio
  GitHub, e a checagem diz o que está errado. Na Fase 6, os formulários da área privada passam a ser o lugar de
  cadastro, e o que você marcar como público vira um PR para o site.

## 3. O que mudou em relação à proposta aprovada

| Ponto | Proposta aprovada | Agora |
|---|---|---|
| Ordem | privado cedo (Etapa 2) | público primeiro (Fases 2 a 5), privado na Fase 6 |
| Dados públicos | YAML solto (`hub.yaml`) | esquema único, um arquivo por registro, validação e testes |
| Banco privado | tabelas desenhadas à parte | SQL gerado do mesmo esquema |
| Paleta | vinho e rosé (igual à Sala de Ações) | azul-petróleo, verde acinzentado, off-white e grafite (Fase 2) |
| Meu Ano | não considerado | importar faculdade e agenda na Fase 6 |

**Sobre a paleta:** em 14/12 você recusou um visual em azul-petróleo (PR #14 da Sala de Ações). A Fase 2 vai mostrar
prévias antes de qualquer merge, mas vale você confirmar que a mudança é desejada, já que o vinho foi a sua escolha.

## 4. Arquivos

| Fase | Arquivos |
|---|---|
| 1 (este PR) | novos: `esquema/entidades.yaml`, `dados/**`, `ferramentas/hub/modelo.py`, `ferramentas/hub/sql.py`, `ferramentas/dados.py`, `testes/test_modelo.py`, este documento. Alterados: `ferramentas/gerar.py`, `ferramentas/hub/paginas.py`, `ferramentas/hub/fontes.py`, `modelos/inicio.html`, `modelos/base.html`, `.github/workflows/site.yml`. Removido: `conteudo/hub.yaml` (migrado para `dados/`) |
| 2 | `estatico/hub.css` (nova identidade), `modelos/base.html` (navegação das 9 seções), `modelos/inicio.html` (indicadores, atividades recentes) |
| 3 | novos modelos: `formacao.html`, `semestre.html`, `disciplina.html`, `experiencia.html`, `projetos.html`, `projeto.html`; `paginas.py` gera uma página por registro |
| 4 | `desenvolvimento.html`, `trilha.html`, `cursos.html`, `atividades.html` (linha do tempo e calendário), `biblioteca.html` |
| 5 | `estatico/hub.js` (busca global, filtros, ordenação sobre `dados/hub.json`); `competencias.html` (matriz) |
| 6 | repositório privado novo para o app, ou pasta `app/` aqui só com código; SQL de `ferramentas/dados.py sql` aplicado no Supabase; importação do Meu Ano |
| 7 | testes de navegador (Playwright) no Actions, revisão de acessibilidade e segurança |

## 5. Plano por fase

1. **Auditoria, arquitetura e dados (feita neste PR).** Testes: 11 testes do modelo e checagem do site.
2. **Identidade visual e nova página inicial.** Prévias de duas direções na paleta pedida, indicadores calculados,
   atividades recentes.
3. **Formação, experiências e projetos.** Uma página por semestre, disciplina, experiência e projeto (estudo de caso
   com os 15 campos; os vazios aparecem como "a preencher" só para você, nunca no público).
4. **Desenvolvimento profissional, cursos, atividades e biblioteca.** Inclui linha do tempo e calendário públicos
   (só eventos públicos).
5. **Busca, filtros, relações e indicadores no navegador.**
6. **Área privada.** Precisa de você: criar a conta no Supabase. Inclui dashboard, tarefas, agenda, planejamento
   acadêmico e carreira, com formulários, confirmação antes de excluir e mensagens de erro.
7. **Testes finais e publicação.**

Cada fase termina com: testes rodados, links checados, conferência de que nada anterior sumiu, e um relatório do que
foi feito e do que falta.
