# Instruções para o Claude neste repositório

Raiz = ANA OS (app privado em `app/`, banco em `supabase/`, manual em `docs/ana-os.md`); portfólio público
em `/portfolio/` (gerador Python). Tudo em português do Brasil.

- ANA OS: dados só no Supabase, nunca no repositório. Toda tabela nova com `user_id`, RLS ligada (sem FORCE) e entrada
  no teste `supabase/testes/rls.sql`. Só URL e chave publicável no front. Módulo só aparece na barra lateral
  (`pronto: true`) quando funciona de verdade. Antes do PR: `cd app && npm test && npm run build` e
  `bash supabase/testes/rodar.sh`.

- Repositório PÚBLICO, histórico incluído: nada privado entra aqui, nem "escondido". Notas, reuniões,
  tarefas, metas, processos seletivos, currículo com telefone e materiais de terceiros ficam na parte
  privada (planejada com Supabase), nunca em arquivo deste repositório.
- Não citar a disciplina TPAE nem nomes de colegas, professores ou coordenação; trabalho coletivo = "em equipe".
- Nada sem fonte; não simular funcionalidade que não existe (nada de botão ou seção vazia "em breve").
- Sala de Ações: não copiar conteúdo; citar atividades pelo id. Não quebrar endereços de lá.
- Visual do portfólio: vinho #4b0f2c, rosé #f5dcd6, Instrument Serif (títulos) + Hanken Grotesk (texto). O nome aparece
  uma vez, na abertura. Sem cards, sem ícones decorativos, sem rótulos em caixa alta. O ANA OS usa outro visual
  (conceito de agenda: barra de navegação bordô, folhas claras; cores em `app/src/estilo.css`, mesmas fontes, ícones Lucide). Mostrar prévias antes do merge.
- Antes do PR: `python ferramentas/gerar.py --checar`.
- Dados: um YAML por registro em `dados/`, validado por `esquema/entidades.yaml`. Campos e entidades
  `privado`/`privada` nunca recebem valor aqui (vão para o Supabase). Não invente cursos, notas, datas,
  níveis de competência; campo sem informação fica vazio. Testes: `python -m unittest discover -s testes`.
