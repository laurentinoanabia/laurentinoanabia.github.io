# Auditoria técnica do ANA OS

16/12/2026. Auditoria do repositório `laurentinoanabia.github.io` no commit `4759a6e` (main, após o PR #13).
Nenhum código, dado ou estrutura foi alterado: este documento é a única mudança.

Convenção usada aqui: **verificado** = conferido no código ou executado; **hipótese** = risco provável que não foi
possível reproduzir nesta auditoria (precisa de teste no ambiente real).

## 1. Diagnóstico geral

O ANA OS é um app pequeno (cerca de 3.700 linhas de TypeScript), bem organizado e com uma base de segurança acima da
média para um projeto pessoal: RLS em todas as tabelas, chaves compostas que impedem ligar um registro a outro de outra
conta, testes de invasão rodando num Postgres de verdade e um build que comprovadamente não carrega o modo de prévia.

Quatro módulos funcionam de ponta a ponta (Visão geral, Planejamento, Faculdade e estudos, Sala de Ações), além de
Configurações. Seis módulos estão só no banco: as tabelas existem, mas não há tela (Projetos, Investimentos, Central de
conhecimento, Vida financeira, Explorar, Metas). A barra lateral respeita isso: só mostra o que funciona.

Os problemas mais sérios não estão no app, e sim ao redor dele:

1. **A publicação vai quebrar na próxima execução.** A geração do portfólio falha hoje porque a Sala de Ações ganhou
   uma atividade nova (`atividades-mentoria-alos3`) que nenhum registro de `dados/` cita. Como o mesmo job gera o
   portfólio e o app, o ANA OS também deixa de ser publicado (seção 8).
2. **Existem dois "esquemas do banco" divergentes.** As migrações reais (`supabase/migrations/`) e o SQL gerado por
   `ferramentas/dados.py sql` descrevem bancos diferentes (seção 4.4).
3. **O backup não é completo.** "Exportar dados" não inclui os arquivos do Storage, onde fica o backup do Meu Ano com
   metas, finanças e diário (seção 10).

## 2. Arquitetura atual

```
GitHub (repositório público)
 ├─ app/                 React 19 + TypeScript + Vite 8 + Tailwind 4 + lucide-react  →  raiz do site
 ├─ supabase/            migrações SQL + testes de RLS (Postgres temporário)
 ├─ dados/ esquema/      registros públicos em YAML + esquema de validação
 ├─ ferramentas/ modelos/ estatico/   gerador Python (Jinja2) do portfólio  →  /portfolio/
 └─ .github/workflows/site.yml        um job: testes Python, gerar+checar, testes do app, build, testes RLS, publicar

Navegador
 ├─ ANA OS (SPA, rotas por hash #/...) ── supabase-js (URL + chave publicável) ──► Supabase (Auth, Postgres+RLS, Storage)
 ├─ lê /dados/sala.json  (gerado a partir do repositório Sala_de_acoes a cada publicação)
 └─ lê /portfolio/dados/hub.json (importação de disciplinas)
```

| Camada | Como está | Avaliação |
|---|---|---|
| Hospedagem | GitHub Pages via Actions; publica em push no main, diariamente às 07:10 (Brasília) e à mão | Simples e adequado |
| Roteamento | Hash (`#/planejamento/t/<id>`), sem configuração de servidor | Adequado ao Pages |
| Estado | Hook `useTabela` por tabela, com aviso entre telas quando alguém grava; sem cache global, sem tempo real | Suficiente para um usuário |
| Acesso a dados | `lib/dados.ts`: `listar` (paginado de 1.000 em 1.000), `criar`, `atualizar`, `apagar` | Centralizado, bom |
| Autenticação | E-mail e senha, cadastro desligado no painel, PKCE, sessão persistida | Bom |
| Segurança no navegador | CSP restritiva no `index.html`, `noindex`, sem sourcemap no build | Bom |
| Prévia | `VITE_PREVIA=1 npm run dev`; constante de compilação, removida do build (checado no CI) | Bom |
| PWA | Manifesto e ícones; sem service worker (não funciona offline) | Coerente com "dados só no banco" |

## 3. Frontend

- **Tecnologias verificadas** (`app/package.json`): React 19.3, TypeScript 7, Vite 8.4, Tailwind 4.3, Vitest 5,
  Testing Library, jsdom, `@supabase/supabase-js` 2.120, `lucide-react`. `npm ci` relatou 0 vulnerabilidades.
- **Organização:** `lib/` (sessão, dados, datas, recorrência, busca, exportação, importação), `componentes/` (casca,
  login, busca e captura, primitivas de UI), `modulos/` (um diretório por módulo, com a lógica pura separada em
  `*-logica.ts`, o que torna os testes simples). É uma boa separação; manter.
- **Pontos fracos:**
  - Tipos das tabelas escritos à mão em `lib/tipos.ts`, sem geração a partir do banco: uma coluna renomeada só
    aparece como erro em tempo de execução.
  - Sem validação de esquema na leitura de JSON externo (`sala.json`, `hub.json`, backup do Meu Ano): um arquivo fora
    do formato quebra a tela (o `Falha` segura o erro, mas a mensagem é técnica).
  - `atualizar` e `apagar` não conferem quantas linhas mudaram: se a RLS barrar, a tela mostra sucesso sem ter gravado
    (hipótese de baixo impacto, já que só há uma conta).

## 4. Supabase, banco de dados e RLS

### 4.1 Integração (verificado)

- `lib/supabase.ts` só lê `VITE_SUPABASE_URL` e `VITE_SUPABASE_PUBLISHABLE_KEY`. Nenhuma chave secreta no código, no
  `.env.example` ou no workflow. A URL e a chave publicável estão no workflow como valores padrão, o que é aceitável
  (são públicas por natureza), e o comentário do workflow explica isso.
- Sem banco configurado, o app mostra "Ainda não conectado ao banco" em vez de uma tela de login falsa (testado).
- Preferências (tema, barra recolhida) e perfil ficam no banco e sincronizam entre aparelhos.

### 4.2 Estrutura (26 tabelas, migração `20261216000000_fundacao.sql`)

| Grupo | Tabelas | Usadas pelo app hoje |
|---|---|---|
| Perfil | `profiles`, `user_preferences` | sim |
| Faculdade | `academic_subjects`, `academic_assessments`, `study_sessions` | sim |
| Planejamento | `tasks`, `subtasks`, `events`, `habits`, `habit_logs` | sim |
| Conhecimento | `knowledge_notes` | só como "materiais" de disciplina |
| Conhecimento | `knowledge_tags`, `knowledge_note_tags` | não |
| Sala / investimentos | `companies`, `investment_notes` | sim (anotações por empresa) |
| Investimentos | `financial_indicators`, `investments`, `investment_transactions` | não |
| Projetos | `projects`, `project_tasks` | não |
| Finanças | `transactions`, `budgets` | não |
| Metas | `goals`, `goal_milestones` | não |
| Arquivos | `attachments` (+ bucket privado `anexos`) | só na importação do Meu Ano |
| Notificações | `notifications` | não |

Todas têm `user_id` com padrão `auth.uid()`, `created_at`/`updated_at` com gatilho, e as relações usam chave estrangeira
composta `(id, user_id)`. Restrições úteis no banco: indicador financeiro exige fonte e data de referência, eventos não
terminam antes de começar, orçamento sempre no dia 1 do mês.

### 4.3 Políticas RLS (verificado)

- RLS ligada em todas as tabelas, **sem FORCE** (a migração `20261216000100_sem_force_rls.sql` corrige bancos antigos).
- Quatro políticas por tabela (`dono_le`, `dono_cria`, `dono_altera`, `dono_apaga`), só para `authenticated`, com
  `user_id = (select auth.uid())`. `anon` não tem permissão nenhuma, e há `alter default privileges` para tabelas futuras.
- Storage: bucket `anexos` privado, uma pasta por usuário, com as mesmas quatro regras; `attachments` ainda exige que o
  caminho comece pelo `user_id`.
- O gatilho `criar_perfil` é `security definer` com `search_path` vazio, o padrão seguro.

### 4.4 Problemas no banco

| # | Problema | Gravidade |
|---|---|---|
| B1 | `ferramentas/dados.py sql` gera outro banco (tabelas `semestres`, `disciplinas`, `tarefas`, `metas`… com coluna `dona` em vez de `user_id`, sem chaves compostas). O README ainda o apresenta como "o esquema do Supabase". Se alguém aplicar esse SQL, cria tabelas fora das regras do projeto e fora dos testes. | Alta |
| B2 | O teste de RLS confere isolamento entre contas só em 7 das 26 tabelas (o teste genérico confere apenas que a RLS está ligada, não que as políticas estão certas). Uma tabela nova com política errada passaria. | Média |
| B3 | O teste do app que compara tabelas e exportação lê só o arquivo `..._fundacao.sql`: uma tabela criada numa migração nova não entraria na comparação. | Média |
| B4 | A migração de fundação foi editada depois de aplicada (commit `af90306`), contra a regra do próprio manual. O efeito foi corrigido pela migração `..._sem_force_rls.sql`, mas o histórico deixa de reproduzir exatamente o banco de produção. | Baixa |
| B5 | `attachments` é polimórfica (`entity`, `entity_id` sem chave estrangeira): apagar o registro dono deixa anexo órfão. Na importação, `entity_id` é um UUID aleatório que não aponta para nada. | Baixa |
| B6 | Não há como saber, pelo repositório, se as duas migrações foram aplicadas no projeto real nem em que versão ele está (não existe tabela de controle de migrações; a exportação grava `versao_esquema` fixo como `20261216000000`). | Média |

## 5. Inventário dos módulos

| Módulo | Estado real | O que faz | Problemas encontrados |
|---|---|---|---|
| **Visão geral** | Funciona | Saudação, 4 indicadores calculados do banco, tarefas de hoje, 7 dias de agenda, hábitos do dia, próximas avaliações, "estado do app" com teste real de leitura protegida | Nenhum grave |
| **Planejamento: Tarefas** | Funciona, com defeitos | Criar, filtrar, agrupar por prazo, prioridade, subtarefas, repetição (diária, semanal, quinzenal, mensal, anual) | P1, P2, P3 |
| **Planejamento: Calendário** | Funciona parcialmente | Mês, semana e dia; criar, editar e apagar eventos; prazos de tarefas aparecem no dia | Coluna `recurrence` de eventos existe mas não tem tela nem é considerada; evento de dia inteiro não pode durar mais de um dia; apagar evento sem confirmação; prazo de tarefa no calendário abre a lista, não a tarefa |
| **Planejamento: Hábitos** | Funciona | Grade de 7 dias, sequência, meta por dia/semana/mês, pausar | "Apagar com histórico" apaga sem confirmar |
| **Faculdade: Disciplinas** | Funciona | Cadastro, por semestre, média parcial ponderada, importação do portfólio público | Depende de `/portfolio/dados/hub.json` |
| **Faculdade: Avaliações** | Funciona | Lista "sem nota" e "com nota", validação de nota ≤ máxima | Apagar sem confirmação |
| **Faculdade: Horas de estudo** | Funciona | Registro manual, total da semana por disciplina | Rolagem horizontal no celular (verificado: 421 px numa tela de 390 px) |
| **Faculdade: Materiais** | Funciona parcialmente | Links e notas por disciplina (em `knowledge_notes`) | Notas importadas do Meu Ano sem link aparecem só pelo título: o texto (`body`) não é exibido em lugar nenhum |
| **Sala de Ações** | Funciona | Carteira do Setor Básico, boletins, painel, atividades e anotações privadas por empresa | Notícias do Meu Ano sem ticker viram anotações sem empresa, que nenhuma tela mostra |
| **Busca global (⌘K)** | Funciona | Procura sem acento em tarefas, eventos, hábitos, disciplinas, avaliações, materiais e Sala | Carrega 6 tabelas inteiras a cada abertura |
| **Captura rápida (+)** | Funciona | Tarefa ou evento sem sair da tela | — |
| **Configurações** | Funciona, com ressalvas | Perfil, tema, troca de senha, sair de todos os aparelhos, exportar JSON, importar Meu Ano | P4, P5, P6 |
| **Importar do Meu Ano** | Funciona (com testes) | Agenda, faculdade, hábitos e notícias vão para o banco; o backup inteiro vai para o Storage; rodar de novo não duplica | Não é transacional (falha no meio deixa importação parcial; o próprio texto da tela avisa e a reexecução completa) |
| Projetos | Só planejado | Tabelas `projects`, `project_tasks` | Sem tela |
| Investimentos | Só planejado | `investments`, `investment_transactions`, `financial_indicators` | Sem tela |
| Central de conhecimento | Só planejado | `knowledge_notes`, tags | Sem tela própria |
| Vida financeira | Só planejado | `transactions`, `budgets` | Sem tela |
| Metas | Só planejado | `goals`, `goal_milestones` | Sem tela; metas do Meu Ano estão só no arquivo do Storage |
| Explorar | Só planejado | Nenhuma tabela | Sem definição do que é |
| Notificações | Só planejado | `notifications` | Nada cria nem mostra notificações |
| Treino | Só planejado | Nenhuma tabela | Backup do Meu Treino é só guardado |

## 6. Navegação e experiência do usuário

**O que está bom (verificado no código e na prévia):** barra lateral recolhível no computador e gaveta no celular e
iPad em pé; alvos de toque de 44 px; atalho ⌘K/Ctrl K; links profundos (`#/planejamento/t/<id>`,
`#/planejamento/calendario/<data>`); tela de erro por módulo (`Falha`) em vez de página em branco; estados de
carregando, vazio e erro na maioria das telas; textos em português claro. Na prévia, 9 rotas em 390 px e 1280 px:
nenhum erro de JavaScript no console e só uma tela com rolagem horizontal (Horas de estudo, em 390 px).

**O que falta ou incomoda:**

- Confirmação antes de apagar é inconsistente: tarefa e disciplina pedem confirmação na própria tela; anotação da Sala
  usa a janela `confirm()` do navegador; evento, avaliação, hábito, sessão de estudo e material apagam na hora. O plano
  da Fase 6 pedia "confirmação antes de excluir".
- Não há "desfazer" em nada.
- Os painéis laterais (`Painel`) e a busca não prendem o foco do teclado nem devolvem o foco ao fechar; o Esc só funciona
  se o foco estiver dentro do painel.
- Na Sala de Ações, um erro de leitura mostra a mensagem técnica do JSON (verificado na prévia sem `public/dados/`).
- Mudar o status de uma tarefa para "Concluída" pelo painel de detalhes não gera a próxima ocorrência; só o círculo da
  lista gera (P2).

## 7. Identidade visual e consistência

- **Segue a direção definida** (verificado em `estilo.css` e nas telas): grafite como base no modo escuro, azul
  `#3b5bdb`/`#6d8cff` e violeta `#7048e8`/`#9b7bff` como destaque, cards com borda leve, ícones Lucide, hierarquia
  clara. Temas claro, escuro e do sistema, aplicados antes da primeira pintura (`tema.js`).
- **Separado do portfólio:** nenhum uso de vinho, rosé, Instrument Serif ou Hanken Grotesk dentro de `app/`.
- **Inconsistências pequenas:** o modo claro é cinza-claro e branco, não grafite (decisão razoável, mas não está
  registrada); o padrão de cartão é reimplementado em vários lugares com classes soltas em vez de usar `Cartao`; títulos
  de seção alternam entre `h2`, `h3` e `h4` com o mesmo estilo; a fonte é a do sistema (sem fonte própria definida para
  o ANA OS).

## 8. Testes executados nesta auditoria

Todos rodados em 16/12/2026, numa cópia limpa do repositório. A Sala de Ações usada foi o `main` atual do repositório
`Sala_de_acoes` (commit `ccd6c67`), como o CI faz.

| Comando | Executado | Resultado |
|---|---|---|
| `python -m unittest discover -s testes` | sim | **Falhou: 19 testes, 1 falha.** `test_modelo` acusa: "a atividade 'atividades-mentoria-alos3' da Sala de Ações não aparece em nenhum registro do Hub". |
| `python ferramentas/gerar.py --checar` | sim | **Falhou (saída 1)** pelo mesmo motivo, antes de gerar as páginas. As demais checagens (links, termos proibidos) não chegaram a rodar. |
| `cd app && npm ci && npm test` | sim | **Passou: 6 arquivos, 41 testes.** |
| `cd app && npm run build` | sim | **Passou** (`tsc -b` sem erros; JS de 246 KB, 78 KB comprimido). Rodado sem as variáveis do Supabase. A busca por "Prévia local" no `dist/` não encontrou nada, como o CI exige. |
| `bash supabase/testes/rodar.sh` | sim | **Passou** com PostgreSQL 16: "Todos os testes de segurança passaram" e "Criação de usuário com dono sem superusuário: ok". |
| Prévia visual (`VITE_PREVIA=1`, 9 rotas, 390 e 1280 px) | sim | Sem erros de console; rolagem horizontal só em Horas de estudo no celular. |
| Login real, RLS no Supabase de produção, redefinição de senha | **não** | Exigem a conta real; não foram testados. |

**Sobre a falha:** o último build do `main` passou às 01:14 UTC de 16/12; a atividade nova entrou no `main` da Sala de
Ações logo depois. A próxima execução do workflow (a diária ou qualquer PR) deve falhar até que um registro em `dados/`
cite essa atividade ou a regra do `modelo.py` mude. Como tudo está num job só, **o app também deixa de ser publicado**,
mesmo sem nenhuma mudança nele.

### Cobertura

| Parte | Testada | Sem teste |
|---|---|---|
| Lógica pura | datas, recorrência, agrupamento de tarefas, calendário, hábitos, média de notas, importação do Meu Ano, busca, Sala, Visão geral | — |
| Telas React | só "sem Supabase configurado" | todas as telas dos módulos, formulários, login |
| Banco | RLS ligada em tudo; isolamento em 7 tabelas; anon sem acesso; FK composta; Storage | isolamento das outras 19 tabelas; Storage de leitura cruzada além da listagem |
| Ponta a ponta | — | nenhum teste de navegador (a Fase 7 previa Playwright) |

## 9. Documentação

| Documento | Inconsistência |
|---|---|
| `README.md` | Diz que `ferramentas/dados.py sql` gera "o esquema do Supabase"; o banco real vem de `supabase/migrations/` (B1). A árvore de estrutura não cita `app/` nem `supabase/`. |
| `docs/ana-os.md` | Bom e atual nos módulos. Não lista quais módulos existem; o passo "Ligar o Supabase" só manda rodar a migração de fundação (correto para banco novo, mas não diz o que fazer em banco existente). Cita "o documento da Fase 1" sem link. |
| `docs/diagnostico-e-plano.md` | Escrito antes do app: fala em login por link mágico (o app usa senha), em entidades `reunioes`/`tarefas`/`metas` (o banco usa `tasks`/`goals` e não tem reuniões) e em "formulários que viram PR para o site" (não existe). Não está marcado como histórico. |
| `esquema/entidades.yaml` | As entidades privadas (`reunioes`, `tarefas`, `metas`) não correspondem às tabelas reais. |
| Instruções do projeto | Citam uma pasta `portfolio/` na raiz; ela não existe: o portfólio é gerado em `_site/portfolio/` a partir de `modelos/`, `estatico/` e `dados/`. |

## 10. Riscos de segurança e manutenção

| # | Risco | Tipo | Probabilidade / impacto |
|---|---|---|---|
| R1 | Publicação travada por mudança em outro repositório (Sala de Ações), derrubando também o app | Manutenção | Alta / alto (já acontecendo) |
| R2 | Aplicar por engano o SQL de `dados.py sql` (B1) | Segurança | Baixa / alto |
| R3 | Backup incompleto: "Exportar dados" não baixa os arquivos do Storage, e o plano gratuito não faz backup. O backup do Meu Ano com metas, finanças e diário só existe lá | Perda de dados | Média / alto |
| R4 | Projeto gratuito pausa após 7 dias sem uso (documentado); se ficar pausado tempo demais, pode ser removido pelo Supabase (hipótese: conferir a regra atual no painel) | Disponibilidade | Média / alto |
| R5 | Redefinição de senha: o `redirectTo` aponta para `/#/configuracoes` com fluxo PKCE e rotas por hash. O código não trata o evento de recuperação de senha. Hipótese: o link do e-mail pode não abrir a sessão certa. Precisa de um teste real | Acesso | Média / médio |
| R6 | Duplicação de tarefa recorrente: concluir, reabrir e concluir de novo cria duas "próximas ocorrências" (P1) | Integridade | Média / baixo |
| R7 | Testes de RLS não cobrem todas as tabelas (B2): uma política errada numa tabela nova passaria no CI | Segurança | Baixa / alto |
| R8 | Repositório público com histórico: qualquer dado pessoal que entrar num commit fica para sempre. Hoje o `.gitignore` cobre `.env*` e `public/dados/`; o checador procura alguns termos proibidos só no portfólio, não no app nem em `docs/` | Privacidade | Baixa / alto |
| R9 | Dependências em versões muito novas (Vite 8, TypeScript 7, Vitest 5) sem atualização automática configurada (sem Dependabot) | Manutenção | Média / baixo |
| R10 | Um único job de CI faz tudo: um teste do portfólio bloqueia um conserto urgente do app, e vice-versa | Manutenção | Alta / médio |

### Problemas de código citados acima

- **P1:** `alternarConclusao` cria a próxima ocorrência sempre que uma tarefa recorrente é concluída; reabrir não
  desfaz a ocorrência criada.
- **P2:** concluir pelo painel de detalhes (status "Concluída") não cria a próxima ocorrência.
- **P3:** repetição mensal "escorrega": 31/01 → 28/02 → 28/03 (a data original se perde depois do primeiro ajuste).
- **P4:** exportação sem os arquivos do Storage (R3) e com versão do esquema fixa (B6).
- **P5:** troca de senha não pede a senha atual (aceitável com sessão ativa, mas uma sessão esquecida aberta permite
  trocar a senha).
- **P6:** os arquivos guardados no Storage (backups do Meu Ano e do Meu Treino) não aparecem em nenhuma tela; só pelo
  painel do Supabase.

## 11. Resumo por situação

- **Funciona:** login, sessão e tema sincronizados; Visão geral; Tarefas com subtarefas; Hábitos; Disciplinas,
  Avaliações e Horas de estudo; Sala de Ações com anotações privadas; busca global; captura rápida; exportação das
  tabelas; importação do Meu Ano; RLS e seus testes; build sem prévia.
- **Funciona parcialmente:** Calendário (sem repetição nem evento de vários dias); Materiais (texto das notas não
  aparece); exportação (sem Storage); redefinição de senha (não verificada).
- **Implementado, mas com problemas:** repetição de tarefas (P1, P2, P3); confirmação de exclusão inconsistente;
  rolagem horizontal em Horas de estudo no celular; anotações sem empresa invisíveis.
- **Só planejado (banco pronto, sem tela):** Projetos, Investimentos, Central de conhecimento, Vida financeira, Metas,
  Notificações.
- **Faltando (nem banco nem tela):** Explorar (sem definição), Treino, testes de navegador, testes das telas,
  monitoramento de erros, backup automático.

## 12. Melhorias recomendadas e plano de evolução

### Prioridade 1: corrigir já (antes de qualquer módulo novo)

1. **Destravar a publicação:** cadastrar em `dados/` o registro que cita `atividades-mentoria-alos3` (ou decidir que
   atividades novas da Sala geram aviso, não erro). Depois, rodar `gerar.py --checar` e conferir o restante das
   checagens, que hoje nem chegam a rodar.
2. **Separar o CI em jobs** (portfólio, app, banco) e publicar o app mesmo quando só o portfólio falhar, ou o
   contrário. Evita que outro repositório derrube o ANA OS.
3. **Eliminar o segundo esquema:** tirar `dados.py sql` do README e marcá-lo como obsoleto (ou removê-lo, com sua
   autorização), deixando `supabase/migrations/` como única fonte do banco. Alinhar as entidades privadas do
   `esquema/entidades.yaml` com o banco real ou retirá-las.
4. **Backup completo:** incluir os arquivos do Storage na exportação (ou listá-los com link de download) e mostrar os
   arquivos guardados em Configurações.
5. **Testar a redefinição de senha** de verdade e, se falhar, tratar o evento de recuperação com uma tela própria.

### Prioridade 2: qualidade dos módulos que já existem

6. Corrigir a repetição de tarefas (P1, P2, P3) com testes.
7. Padronizar a exclusão: um componente de confirmação único (ou "desfazer") para todos os módulos.
8. Generalizar o teste de RLS: para cada tabela do schema `public`, conferir automaticamente `user_id`, as 4 políticas e o
   isolamento entre contas; fazer o teste do app ler todas as migrações.
9. Corrigir a rolagem horizontal em Horas de estudo, mostrar o texto das notas de material e as anotações sem empresa.
10. Acessibilidade dos painéis: prender e devolver o foco, Esc global.
11. Atualizar `docs/ana-os.md` (lista de módulos, passo a passo em banco existente) e marcar
    `docs/diagnostico-e-plano.md` como histórico.

### Prioridade 3: evolução

12. Testes de navegador (Playwright) cobrindo login com conta de teste, criar e apagar em cada módulo.
13. Gerar os tipos TypeScript a partir do banco (`supabase gen types`) e validar JSON externo antes de usar.
14. Novos módulos, um de cada vez, só quando funcionarem de ponta a ponta. Ordem sugerida pelo uso que o banco e a
    importação já pedem: **Metas** (dados do Meu Ano esperando no Storage), **Projetos** (tarefas já têm `project_id`),
    **Vida financeira**, **Investimentos**, **Central de conhecimento**. "Explorar" precisa primeiro de uma definição.
15. Repetição de eventos no calendário e eventos de vários dias.
16. Dependabot (ou equivalente) para as dependências do app e das Actions.

## 13. Arquivos lidos

`README.md`, `CLAUDE.md`, `docs/ana-os.md`, `docs/diagnostico-e-plano.md`, `.github/workflows/site.yml`,
`.gitignore`, `app/**` (todo o código-fonte, testes, configuração e `public/`), `supabase/**` (migrações e testes),
`esquema/entidades.yaml`, `ferramentas/gerar.py`, `ferramentas/dados.py`, `ferramentas/hub/sala.py`,
`ferramentas/hub/checar.py`. O gerador do portfólio (`paginas.py`, `modelo.py`, `modelos/`) foi lido só no que toca o
app e a falha encontrada; a auditoria do portfólio em si fica fora deste escopo.
