# ANA OS: como configurar e manter

O ANA OS é o app privado publicado na raiz de https://laurentinoanabia.github.io/. O portfólio público
foi para `/portfolio/` (os endereços antigos redirecionam). O código é público; os dados ficam só no
Supabase, protegidos por Row Level Security (RLS). O plano completo está no documento da Fase 1.

## Estrutura

```
app/                    React + TypeScript + Vite + Tailwind (o app)
  src/lib/              sessão, tema, rotas (#/...), cliente Supabase, exportação
  src/componentes/      casca (barra lateral no computador, inferior no celular), captura, recados com "Desfazer", login, tela de "não conectado"
  src/modulos/          um arquivo por módulo; MODULOS em lib/modulos.ts liga cada um quando fica pronto
supabase/migrations/    SQL do banco (tabelas, RLS, Storage), na ordem em que é aplicado
supabase/testes/        testes de segurança: sobem um Postgres temporário e tentam invadir os dados
```

### Visual, navegação e página Hoje

As cores e fontes ficam em `src/estilo.css` (tokens; o modo escuro troca só os valores). A navegação sai de
`lib/modulos.ts`: módulos por área da vida, um só item aceso por vez, e só aparece o que tem `pronto: true`.
Na página Hoje, prioridades, hábitos e compromissos são fixos; os outros blocos ela liga, desliga e ordena em
"Ajustar página", salvo em `user_preferences.dashboard_sections`. Bloco novo: entrada em `SECOES`
(`modulos/visao/visao-logica.ts`) e o conteúdo em `VisaoGeral.tsx`. "Ideia" na captura vira uma nota solta em
`knowledge_notes` (sem disciplina nem projeto), que aparece na caixa de entrada.

### Projetos, metas e notas

- **Projetos** (`modulos/projetos/`): tarefas ligadas por `tasks.project_id` (a tabela `project_tasks` existe, mas não é
  usada). O progresso é concluídas sobre as não canceladas; sem tarefas, não há percentual. Apagar o projeto solta as
  tarefas e notas, não as apaga.
- **Metas** (`modulos/metas/`): `goals` + `goal_milestones`. O progresso é o das etapas; o horizonte sugere o período.
- **Notas** (`modulos/notas/`): `knowledge_notes`, com etiquetas em `knowledge_tags`/`knowledge_note_tags` (esta sem `id`:
  use `apagarOnde`). Caixa de entrada = nota sem disciplina, projeto nem etiqueta. `JanelaNota` abre uma nota de qualquer tela.
- Projetos e notas com estrela aparecem em Favoritos, na barra lateral e em "Mais".

### Finanças

`modulos/financas/`: `transactions` (um lançamento por linha) e `budgets` (limite por categoria e por mês, `month` = dia 1º).
Somas em centavos (`lib/dinheiro.ts`). `recurrence` preenchida quer dizer "todo mês": nada é lançado sozinho, o fixo aparece
em "Fixos a lançar" até ela confirmar, e deixa de aparecer quando o último é desmarcado. Compra parcelada vira um lançamento
por mês. O saldo é só do mês, sem acumular. Investimentos (`investments`, `investment_transactions`) ainda não têm tela.

### Processos seletivos, cursos e leituras

- `modulos/carreira/`: `opportunities` + `opportunity_steps`. O fim da inscrição (enquanto a situação é "Quero me inscrever")
  e as fases com data aparecem em Hoje e no Calendário só para leitura (`comoEventos`); nada é copiado para `events`.
- `modulos/cursos/`: `courses`, `certificates` e `readings`. O PDF do certificado vai para o bucket privado
  `anexos/<user_id>/certificates/` com linha em `attachments` (`lib/arquivos.ts`) e abre por endereço temporário.
- Migração ainda não rodada: `useTabela` devolve `ausente` (não é erro), só a página do módulo avisa (`FaltaInstalar`).

### Apagar, desfazer e repetir

Para apagar algo que ela criou, use `apagarComVolta` (`lib/lixeira.ts`), não `apagar`: ele lê antes o registro e o que
depende dele e oferece "Desfazer", que devolve tudo com o mesmo id. Tabela nova com chave estrangeira entra em `FILHOS`
(cascata) ou `VINCULOS` (`on delete set null`). Repetição de tarefas e eventos é RRULE em `lib/recorrencia.ts`. A tarefa
cria a próxima ao ser concluída; o evento fica uma linha só no banco e as datas são calculadas na tela (`expandir`),
sem exceções: mudar ou apagar vale para a série toda.

### Importar do Meu Ano 2027

Configurações › Importar do Meu Ano: lê o backup do app antigo (JSON do localStorage, exportado lá em
Configurações) no próprio aparelho e grava no Supabase (`src/lib/meuano.ts`). Entram agenda → `events`
(`legacy_id meuano:agenda:<id>`), faculdade → `academic_subjects`/`academic_assessments`/`knowledge_notes`
(disciplina já existente, por código ou nome no mesmo semestre, só tem campos vazios completados), hábitos →
`habits`/`habit_logs`, metas e objetivos do trimestre → `goals`/`goal_milestones` (repetida = mesmo nome no mesmo
horizonte e trimestre), lançamentos e limites → `transactions`/`budgets` (no dia 1º, porque lá só havia o mês), livros → `readings` e notícias da Sala → `investment_notes`. O backup inteiro, como veio, vai para o bucket
privado `anexos/<user_id>/importacoes/` (com linha em `attachments`): caixinhas, diário, listas e o Meu
Treino ficam lá até ganharem módulo. Rodar de novo não duplica nada.

### Aba Sala de Ações

Mostra a carteira do Setor Básico, os boletins, o painel e as atividades a partir de `/dados/sala.json`,
que o `ferramentas/gerar.py` monta do repositório Sala_de_acoes (`ferramentas/hub/sala.py`) a cada publicação
(e todo dia às 07:10). Só dados que já são públicos lá; sem nomes de pessoas; nenhum preço sem data (entrada em
31/12/2025 e cotação de referência de cada boletim). As anotações por empresa são privadas: tabelas `companies` e
`investment_notes` no Supabase. Para a prévia local, copie `_site/dados/` para `app/public/dados/` (não versionado).

## Ligar o Supabase (uma vez)

1. Crie o projeto em https://supabase.com/dashboard (região São Paulo).
2. SQL Editor: cole e rode, na ordem dos nomes, cada arquivo de `supabase/migrations/`.
3. Authentication › Sign In / Providers: desligue "Allow new users to sign up".
4. Authentication › Users › Add user: crie a sua conta (e-mail e senha forte, "Auto confirm").
5. Authentication › URL Configuration: Site URL `https://laurentinoanabia.github.io` e, em Redirect URLs,
   `https://laurentinoanabia.github.io/**`.
6. A Project URL e a chave publicável do projeto atual já estão no workflow (são públicas por natureza).
   Para trocar de projeto, crie as variáveis `SUPABASE_URL` e `SUPABASE_PUBLISHABLE_KEY` em Settings ›
   Secrets and variables › Actions › Variables. Nunca a service_role/secret key nem a senha do banco.

## Google Agenda (opcional, uma vez)

O Calendário e a página Hoje mostram, com contorno (os do app são rosé) e só para leitura, os eventos da sua Google Agenda. Quem lê é a função
`supabase/functions/agenda-google` (no Supabase, não no navegador), a cada vez que você abre o calendário:
nada é copiado para o banco, então o que você muda no Google aparece aqui na hora, sem rotina agendada.
Sem a função instalada, o calendário funciona como antes.

1. Google Agenda (computador) › Configurações › a sua agenda › Integrar agenda › copie o
   "Endereço secreto no formato iCal". Ele dá acesso de leitura à agenda inteira: nunca cole em arquivo do
   repositório, chat ou issue. Se vazar, use "Redefinir" ali mesmo e troque o segredo do passo 3.
2. Supabase › Edge Functions › Deploy a new function › Via Editor: nome `agenda-google`, cole o conteúdo de
   `supabase/functions/agenda-google/index.ts` e publique (deixe "Verify JWT" ligado).
3. Supabase › Edge Functions › Secrets: crie `GOOGLE_ICAL_URL` (o endereço do passo 1) e `AGENDA_DONA_ID`
   (o seu User UID, em Authentication › Users). Só esse usuário consegue chamar a função.

Limites: o Google atualiza o endereço iCal com alguns minutos de atraso; eventos de outras agendas (feriados,
agendas compartilhadas) não entram, só a agenda do endereço copiado.

## Desenvolver

```
cd app && npm ci
cp .env.example .env.local      # preencha; .env.local nunca é versionado
npm run dev                     # app ligado ao Supabase de verdade
VITE_PREVIA=1 npm run dev       # só visual, sem banco (não existe no build publicado)
npm test                        # testes do app
bash ../supabase/testes/rodar.sh  # testes de segurança do banco (precisa do PostgreSQL 15+)
```

Mudança no banco = nova migração em `supabase/migrations/` (nunca editar uma já aplicada), incluída também
no teste de segurança, e aplicada no SQL Editor depois do merge.

## Backup

O plano gratuito não faz backup. Use Configurações › Exportar dados toda semana e guarde o JSON fora do
repositório público. O projeto pausa após 7 dias sem uso; reative no painel.
