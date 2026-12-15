# Instruções para o Claude neste repositório

Parte pública do Academic & Career Hub da Ana. Tudo em português do Brasil.

- Repositório PÚBLICO, histórico incluído: nada privado entra aqui, nem "escondido". Notas, reuniões,
  tarefas, metas, processos seletivos, currículo com telefone e materiais de terceiros ficam na parte
  privada (planejada com Supabase), nunca em arquivo deste repositório.
- Não citar a disciplina TPAE nem nomes de colegas, professores ou coordenação; trabalho coletivo = "em equipe".
- Nada sem fonte; não simular funcionalidade que não existe (nada de botão ou seção vazia "em breve").
- Sala de Ações: não copiar conteúdo; citar atividades pelo id. Não quebrar endereços de lá.
- Visual: vinho #4b0f2c, rosé #f5dcd6, Instrument Serif (títulos) + Hanken Grotesk (texto). O nome aparece
  uma vez, na abertura. Sem cards, sem ícones decorativos, sem rótulos em caixa alta. Mostrar prévias antes do merge.
- Antes do PR: `python ferramentas/gerar.py --checar`.
- Dados: um YAML por registro em `dados/`, validado por `esquema/entidades.yaml`. Campos e entidades
  `privado`/`privada` nunca recebem valor aqui (vão para o Supabase). Não invente cursos, notas, datas,
  níveis de competência; campo sem informação fica vazio. Testes: `python -m unittest discover -s testes`.
