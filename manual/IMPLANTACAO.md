# Manual de implantação e manutenção

Painel de O.S. de Climatização · GMAP | SEDUC-PI. Público: equipe técnica da GMAP.

## 1. Como funciona

```
Planilhas das empresas
      │  (Apps Script atual consolida)
      ▼
Planilha geral, aba "Consolidado"
      │  Apps Script de sincronização, a cada 5 minutos (chave secreta)
      ▼
Supabase (PostgreSQL)
  · tabela os            → espelho da planilha
  · tabela perfis        → quem acessa e com qual perfil
  · regras de acesso     → GMAP, técnicos e Consultivo veem tudo; empresa vê só as próprias O.S.
  · histórico de status, registro de sincronizações e de acessos
      │  login com e-mail e senha (chave pública)
      ▼
Site do painel (GitHub Pages, Netlify ou Vercel)
```

A planilha continua sendo a fonte. O painel é só consulta. A separação por empresa é feita **no banco**: mesmo que alguém altere o site no navegador, o banco só entrega as O.S. permitidas para aquele login.

### Conteúdo da pasta

| Pasta / arquivo | Para que serve |
|---|---|
| `supabase/migrations/` | Estrutura do banco, uma alteração por arquivo numerado |
| `supabase/scripts/usuarios.sql` | Modelo para cadastrar, alterar e bloquear usuários |
| `supabase/scripts/consultas_uteis.sql` | Consultas de acompanhamento (sincronizações, acessos, histórico) |
| `apps-script/Codigo.gs` | Consolidação das planilhas das empresas (chama a sincronização no final) |
| `apps-script/Sincronizacao.gs` | Código que envia a planilha para o banco |
| `docs/` | O site do painel (HTML, CSS e JavaScript, sem etapa de compilação) |

## 2. Criar o banco (Supabase)

1. Crie uma conta em supabase.com e um projeto novo. Região: **South America (São Paulo)**. Guarde a senha do banco.
2. Abra **SQL Editor**, cole o conteúdo de `supabase/migrations/001_estrutura_inicial.sql` e execute. Pode executar de novo no futuro sem perder dados.
3. Em **Authentication**, nas configurações de cadastro:
   - **desative** a opção que permite novos usuários se cadastrarem sozinhos (só a GMAP cria usuários);
   - mantenha o login por **e-mail** ativo;
   - defina senha com **mínimo de 8 caracteres** (a partir da 2.9.0; antes eram 10).
4. Em **Project Settings > API** (ou **API Keys**), anote:
   - a **URL do projeto**;
   - a chave **pública** (`anon` ou `publishable`), que vai no site;
   - a chave **secreta** (`service_role` ou `sb_secret_...`), que vai **somente** no Apps Script.

> Plano gratuito: o Supabase pausa projetos sem atividade por 7 dias. A sincronização a cada 5 minutos mantém o projeto ativo.

## 3. Ligar a planilha ao banco (Apps Script)

1. Na planilha geral, abra **Extensões > Apps Script**.
2. Crie um arquivo `Sincronizacao.gs` e cole o conteúdo de `apps-script/Sincronizacao.gs`.
3. Em **Configurações do projeto > Propriedades do script**, adicione:

   | Propriedade | Valor |
   |---|---|
   | `SUPABASE_URL` | URL do projeto (ex.: `https://abcd.supabase.co`) |
   | `SUPABASE_SECRET_KEY` | chave secreta |
   | `ABA_CONSOLIDADA` | `Consolidado` (ou o nome exato da aba) |
   | `LINHA_CABECALHO` | só se os títulos não estiverem na linha 1 |

4. Menu na planilha (opcional): se o projeto já tem uma função `onOpen`, acrescente a linha `menuPainel();` dentro dela. Se não tem, crie:
   ```js
   function onOpen() { menuPainel(); }
   ```
5. Na mesma tela de propriedades, crie `PLANILHAS_ORIGEM` com a lista das planilhas das empresas, no formato:
   ```
   [{"id":"ID_DA_PLANILHA","nomeEmpresa":"CLASSE A"},{"id":"...","nomeEmpresa":"CONCRETIZAR"}]
   ```
   O ID é o trecho da URL da planilha entre `/d/` e `/edit`. Os IDs ficam fora do código para que o repositório no GitHub não exponha os endereços das planilhas.
6. Substitua o conteúdo de `Código.gs` pelo de `apps-script/Codigo.gs`. Ele consolida e, ao final, chama `sincronizar()` **somente se as quatro empresas foram lidas sem erro**. Assim uma falha de leitura nunca apaga do painel as O.S. de uma empresa.
7. Selecione a função `sincronizar`, clique em **Executar** e autorize. Confira no Supabase: **Table Editor > os** com todas as O.S. e **sincronizacoes** com uma linha.
8. Não é preciso criar outro gatilho: o gatilho existente de `consolidarPlanilhas` passa a atualizar o painel. A frequência do painel é a mesma da consolidação (`MINUTOS` em `criarGatilhoFrequente`).

### Regras da sincronização

- A chave de cada O.S. é **número + empresa** (o mesmo número pode existir em empresas diferentes).
- Se houver duas linhas com o mesmo número **e** a mesma empresa, a sincronização é recusada e o erro aparece no registro de execuções do Apps Script. Nada é apagado.
- Se a aba vier vazia, a sincronização é recusada para não apagar o banco.
- Colunas obrigatórias: `Nº DA OS`, `EMPRESA`, `STATUS`, `CRIADA EM`, `PRAZO`. Os títulos são comparados sem acento e sem diferença de maiúsculas. Se uma coluna for renomeada na planilha, ajuste o objeto `COLUNAS` no início do script.
- Cada mudança de status fica registrada em `os_historico`. A planilha só guarda o estado atual; o banco passa a guardar a evolução.

## 4. Publicar o site

1. Edite `docs/config.js` com a URL do projeto e a chave **pública**. Nunca coloque a chave secreta nesse arquivo.
2. Opção A, **GitHub Pages**: crie um repositório, envie a pasta inteira e, em **Settings > Pages**, publique a partir da branch `main`, pasta `/docs`. O repositório pode ser público: ele não contém dados nem chaves secretas.
   Opção B, **Netlify ou Vercel**: arraste a pasta `docs` para criar o site.
3. No Supabase, em **Authentication > URL Configuration**, informe o endereço do site como **Site URL**.

## 5. Usuários: cadastro com aprovação

1. No Supabase, em **Authentication**, **ative** o cadastro de novos usuários e **desative** a confirmação de e-mail (sem servidor de e-mail próprio, a confirmação não chega). A segurança vem da aprovação da GMAP.
2. A pessoa abre o painel, clica em **Solicitar acesso** e informa nome, e-mail, senha e o perfil pretendido (a empresa, no perfil Empresa; a função, no perfil Consultivo). A conta nasce **pendente** e não vê nenhum dado.
3. Um usuário GMAP abre **Usuários** (ícone de pessoas, no canto direito das abas), confere se a pessoa e o e-mail são de quem dizem ser, ajusta perfil ou empresa se necessário e clica em **Aprovar** ou **Recusar**. O ícone mostra um contador de pedidos pendentes.
4. Na mesma aba, **Bloquear** retira o acesso na hora e **Reativar** devolve. Ninguém altera o próprio acesso. Todas as decisões ficam em `perfis_log`.
   - **Editar:** nome, perfil, empresa e função de qualquer usuário. O próprio perfil só pode ser trocado por outra pessoa da gerência.
   - **Excluir:** antes de confirmar, o sistema mostra o que será afetado. Apaga o login e o cadastro (não dá para desfazer); o nome continua no histórico das O.S.; solicitações em andamento passam para quem excluiu. Para afastamentos temporários, prefira **Bloquear**.
   - **Minha conta** (todos os perfis): cada pessoa corrige o próprio nome e troca a senha.
   - **Fiscalização:** a gerência e o perfil Consultivo registram a conferência das O.S. atendidas (conferida, com ressalva ou glosada). Glosa e ressalva exigem ao menos um motivo da lista (ou "Outro" descrito). Técnicos só consultam. A empresa não vê as conferências. Cada fiscal só vê as empresas liberadas para ele (ou todas).
   - **Configurações** (engrenagem, só gerência): listas de motivos de glosa e de ressalva e a data a partir da qual a O.S. assinada em PDF passa a ser obrigatória (padrão 01/12/2026).
   - **Medição** (gerência, técnicos e fiscais da empresa): saldo de cada item por período de vigência e medição do mês. A gerência e os fiscais cadastram contratos, períodos (cada prorrogação renova o quantitativo), itens, preços (com versões e documento) e o consumo anterior à implantação (com o documento SEI). A empresa informa os itens no atendimento (obrigatório a partir da data em Configurações, padrão 01/01/2027) e o fiscal aceita ou glosa a quantidade de cada item. O saldo só avisa (80% e 100%); o registro continua. Empresas sem contrato (R.E. Soluções) ficam fora da medição: a gerência registra processo, empenho e valor na O.S.
   - **Tempo real** (migração 010): a tela se atualiza sozinha quando outra pessoa muda uma O.S., baixando só as O.S. alteradas (cerca de 1 a 2 KB por atualização); se a conexão cair, faz a mesma conferência mínima a cada 2 minutos. Acompanhe o tráfego em Supabase > Usage nas primeiras semanas.
   - **Feed** (migração 012): o selo "Novo" e o contador da aba comparam com a última visita ao Feed, guardada na conta (vale em qualquer navegador ou celular). "Marcar tudo como visto" zera os selos.
   - **Planilha** (migração 013): depois da virada, a aba só avisa o que mudou **na planilha** desde a leitura anterior; o que muda no sistema não gera aviso.
   - **Problema** (migração 014, antes "Stand by"): a empresa ou a GMAP registra o problema escolhendo o tipo (lista editável no Modelo). A gerência e os técnicos tratam pela aba Aprovações, em "Problemas informados": editar a O.S., marcar como resolvido ou cancelar (só a gerência). O prazo continua correndo.
   - **Edição e revisão**: gerência e técnicos editam O.S. em aberto, com o histórico do que mudou. A gerência pode pedir revisão aos técnicos.
   - **Ambientes e grade de serviços** (migração 015): na emissão, informe os ambientes e quantas máquinas há em cada um (com identificação opcional, ex.: Sala de aula 01) e, na grade, quantos serviços de cada tipo por faixa de BTU. As máquinas da O.S. são a soma dos ambientes; a grade nunca pode ter menos serviços que máquinas (pode ter mais, quando uma máquina recebe dois serviços). As colunas seguem o contrato da empresa. O.S. antigas continuam sem grade; ao editá-las, a grade em branco mantém os dados atuais.
   - **Administradores** (migração 016): só os administradores alteram Planilha, Empresas, Modelo da O.S., Configurações e Usuários; a gerência sem a marca só consulta essas telas. Logo depois de rodar a 016, marque os administradores no SQL Editor (troque pelos e-mails de login; só perfil gerência):
   - **Um serviço de cada tipo por máquina** (migração 017): na grade, nenhum tipo de serviço passa do total de máquinas dos ambientes.
   - **Pedido x informado** (2.14): no atendimento, a empresa vê o pedido da emissão e o aviso do que difere; a fiscalização tem o ponto de atenção "Diferente do pedido" e a aba "Pedido x informado" na exportação; o analítico ganhou a aba "Serviços por potência".
   - **Faturamento** (2.14): aba para as empresas (e, no menu da engrenagem, para a equipe e o consultivo) com o relatório das O.S. atendidas no período, resumo, analítico, exportação e versão para imprimir. Mostra os valores informados, sujeitos à conferência.
   - **Em atendimento** (migração 018): a empresa marca a O.S. em aberto como em atendimento, com a previsão obrigatória. O status continua Emitida e o prazo continua correndo. Todos veem o selo; previsão vencida aparece no Feed da empresa e na Auditoria.
   - **Auditoria e Consultivo** (2.17): comparação lado a lado e cancelamento com referência no backlog artificial, sugestão de qual manter nas duplicidades, "Como funciona" na Fiscalização e na Medição e "Para a sua conferência" no Feed do Consultivo. Só site.
   - **Ciência da empresa** (migração 019): a primeira vez que alguém da empresa abre uma O.S. fica registrada (data e nome). A empresa vê as O.S. novas em destaque (selo "Nova", contador na Fila e aviso no Feed); a equipe vê "Aberta pela empresa" no detalhe e o filtro "Ciência da empresa". Vale para as O.S. emitidas a partir do dia em que a migração rodou. Não gera evento no histórico nem conta como movimentação no Feed.
   - **Desfazer cancelamento** (migração 020): administradores reabrem uma O.S. cancelada pelo sistema em até 30 dias, com justificativa. Volta para o status anterior (Stand by ou Emitida), com o mesmo prazo; histórico e e-mail para a empresa.
   - **Notificações** (migração 021): sino para todos os perfis; a gerência envia para todos, um perfil, os usuários de uma empresa ou um usuário, marca como importante (janela ao entrar) e define até quando aparece; acompanha "lida por X de Y" e encerra.
     `update public.perfis set administrador = true where perfil = 'gmap' and email in ('email1@...', 'email2@...');`
     Depois disso, a marca é dada ou retirada pela aba Usuários, por um administrador. O sistema não deixa ficar sem nenhum administrador.
   - **O.S. impressa**: inclui campos para a empresa preencher no atendimento (data, acompanhante e telefone, patrimônio dos aparelhos) e o quadro "Serviços executados e peças trocadas", para anotar o que foi feito em cada aparelho.
   - **Feed** (aba antes da Visão geral): todas as movimentações das O.S., das mais recentes para as mais antigas, com filtros de período, tipo, empresa e busca; o contador da aba mostra o que mudou desde a última visita. Na Fila, o botão **Recentes** e o selo "Novo" (alteradas nos últimos 30 minutos).
   - **O.S. cancelada** fica só para consulta: não entra nos indicadores de ajuste, e a planilha não altera O.S. cancelada nem cancela O.S. atendida.
   - **Perfis:** gerência GMAP (tudo), técnico GMAP (solicita e acompanha O.S.), **Consultivo** (Diretoria, fiscais de contrato: consulta, exporta, confere e mantém o cadastro do contrato das empresas liberadas) e Empresa (só as próprias O.S.).
5. **Primeiro usuário GMAP:** como ainda não há quem aprove, ele se cadastra pelo site e é aprovado uma única vez pelo SQL Editor (comando no fim de `supabase/scripts/usuarios.sql`).

**Esqueceu a senha** (2.9.0): na tela de login, "Esqueci minha senha" envia ao e-mail do cadastro um link que vale por 1 hora e só pode ser usado uma vez. O link abre apenas a tela "Crie sua nova senha"; a pessoa só entra no painel depois de salvar a senha nova. A gerência também pode enviar o link pela tela **Usuários**: clique no usuário para abrir a ficha e use "Enviar link de nova senha" (2.26.0). A senha atual continua valendo até ser trocada. Em último caso, a gerência ainda pode definir uma senha temporária em **Authentication > Users**.

#### Configuração do envio de e-mail da recuperação (uma vez)
O serviço de e-mail que vem com o Supabase só entrega para a equipe do projeto. A recuperação usa o Gmail da conta que já envia os avisos do painel:
1. Na conta Google que envia os avisos (com verificação em duas etapas ligada), abra **myaccount.google.com/apppasswords**, crie uma senha de app chamada "Supabase painel" e copie os 16 caracteres. Essa senha vai **somente** no Supabase.
2. No Supabase, em **Authentication > Emails > SMTP Settings**, ligue **Enable custom SMTP** e preencha:
   - Sender email: o Gmail dessa conta; Sender name: `Painel de O.S. · GMAP SEDUC-PI`;
   - Host: `smtp.gmail.com`; Port: `465`; Username: o mesmo Gmail; Password: a senha de app;
   - Minimum interval between emails: `60` segundos.
3. Em **Authentication > URL Configuration**: Site URL `https://gmap-seduc-pi.github.io/painel-os-climatizacao/` e, em Redirect URLs, o mesmo endereço.
4. Em **Authentication > Emails > Templates > Reset password**, troque o assunto e o texto pelos que estão no CHANGELOG da 2.9.0 (em português).
5. Teste com o seu próprio e-mail antes de avisar a equipe.

## 6. Regras de negócio implementadas

| Regra | Como o painel calcula |
|---|---|
| Prazo | Coluna `PRAZO` da planilha, contado a partir de `CRIADA EM` |
| Vencida | O.S. em aberto (Pendente, Em andamento ou Problema) com prazo anterior à data de hoje (horário de Brasília) |
| A vencer | O.S. em aberto que vence em até 3 dias |
| Atendida no prazo | Data do atendimento até a data do prazo |
| Atendida antes da O.S. | Atendimento anterior à criação (chamado urgente regularizado depois). Conta como **dentro do prazo** |
| % no prazo | (no prazo + antes da O.S.) ÷ atendidas com datas válidas. Canceladas e atendidas sem data ficam fora |

Para mudar a janela de "a vencer", altere `AVENCER` no início de `docs/painel.js`.

### Auditoria dos dados (menu da engrenagem, só a gerência)

| Cartão | Critério |
|---|---|
| Provável backlog artificial | O.S. em aberto cuja escola (INEP) teve atendimento posterior que cobre todos os tipos de serviço pedidos, com quantidade de splits igual ou maior |
| Atendimento parcial posterior | Mesma situação, mas com outro serviço ou menos splits |
| Possível duplicidade em aberto | Pares de O.S. em aberto na mesma escola com tipo de serviço em comum (conta pares; clique no par para comparar lado a lado) |
| Vencida ou com problema sem justificativa | Coluna de justificativa da empresa vazia |
| Atendida sem data de atendimento | Status Atendida com a data em branco |
| Cadastro incompleto | Falta data de criação, prazo, prioridade, município ou INEP |
| Número de O.S. repetido | Mesmo número em mais de um registro |
| Atendidas antes da emissão | Informativo e positivo: chamados urgentes regularizados depois |

A planilha não identifica o aparelho (tombamento ou número de série). Por isso o backlog artificial é **provável**: a confirmação final é com a empresa ou a escola.

## 7. Segurança: lista de conferência

- [ ] **Despublicar a planilha da web** (Arquivo > Compartilhar > Publicar na web > Interromper publicação). Enquanto estiver publicada, qualquer pessoa com o link baixa todas as O.S.
- [ ] Chave secreta só nas propriedades do Apps Script. Se vazar, gere outra no Supabase e atualize a propriedade.
- [ ] Confirmação de e-mail desativada e todo pedido de acesso conferido antes da aprovação.
- [ ] Revisar a lista de perfis a cada mudança de equipe ou de contrato.
- [ ] Conferir os acessos de vez em quando (`supabase/scripts/consultas_uteis.sql`).

## 8. Teste de aceite (antes de liberar)

1. Login com usuário **GMAP**: três abas, todas as empresas, números iguais aos da planilha.
2. Login com usuário **Consultivo**: duas abas, todas as empresas, exportação liberada e nenhuma ação nas O.S.
3. Login com usuário de **empresa**: duas abas, só as O.S. dela; sem filtro de empresa; exportações só com as O.S. dela.
4. Alterar um status na planilha de uma empresa, rodar **Atualizar > Atualizar Planilha** e conferir no painel.
5. Exportar relatório sintético e analítico (Excel e PDF) e imprimir uma O.S. e um lote.
6. Bloquear um usuário de teste em **Usuários** e confirmar que ele não vê mais nada.

## 9. Manutenção

- Visual e textos: `docs/style.css` e `docs/index.html`. Cores do manual do Governo do Piauí: azul `#034ea2`, amarelo `#fdb913`, vermelho `#ef4123`, verde `#007932`, fonte Montserrat.
- Indicadores e telas: `docs/painel.js`.
- Login e carregamento dos dados: `docs/app.js`.
- Estrutura do banco: nunca edite uma migração já aplicada. Crie um arquivo novo em `supabase/migrations/` com o próximo número (ex.: `002_nova_coluna.sql`), aplique no SQL Editor e registre no `CHANGELOG.md`.

## 10. Versão 2.0.0: emissão de O.S. no sistema


**Ocorrência que não se confirma** (migração 011): nos cartões Provável backlog, Atendimento parcial, Possível duplicidade e Número repetido, a gerência usa "Não se confirma" (ou "Não é duplicidade") com motivo obrigatório. A ocorrência sai da contagem e fica em "Verificadas"; volta a contar sozinha se a evidência mudar (outro atendimento na escola, por exemplo) ou pelo botão "Voltar a contar". Tudo fica registrado com nome e data.

### Peças novas

| Peça | Onde fica | Para que serve |
|---|---|---|
| `supabase/migrations/003_emissao_de_os.sql` | SQL Editor do Supabase (uma vez) | Tabelas, regras de acesso, funções da emissão, conversão de status, pasta privada de PDFs |
| `supabase/migrations/004_fase_planilha.sql` | SQL Editor, logo depois da 003 | Fase planilha: sincronização espelha a planilha (inclusive O.S. novas) e a emissão pelo sistema fica desligada até a virada |
| `supabase/migrations/005_observacao_da_planilha.sql` | SQL Editor, depois da 004 | Depois da virada, a planilha continua sendo lida só para comparar: O.S. novas e mudanças viram avisos na aba Planilha |
| `apps-script/Sincronizacao.gs` | Projeto da planilha consolidada | Sincroniza durante a fase planilha |
| `apps-script/Entidades.gs` | Mesmo projeto da planilha consolidada | Importa a planilha ENTIDADES todo dia às 5h; cria e mantém a coluna ID SISTEMA |
| `apps-script/Emails.gs` | Projeto separado na conta gerenciagmap@gmail.com | Envia os avisos às empresas a cada 5 minutos |

### Propriedades dos scripts

| Projeto | Propriedade | Valor |
|---|---|---|
| Planilha consolidada | `ENTIDADES_ID` | ID da planilha ENTIDADES (trecho entre `/d/` e `/edit`) |
| Conta gerenciagmap | `SUPABASE_URL`, `SUPABASE_SECRET_KEY` | Os mesmos da planilha consolidada |
| Conta gerenciagmap | `PAINEL_URL` | Endereço do painel |
| Conta gerenciagmap | `RESPONDER_PARA` | (opcional) e-mail que recebe as respostas |

### Fase planilha (até a virada)

- A planilha continua sendo a fonte: a sincronização traz O.S. novas, atualiza e remove como antes, sem tocar em O.S. emitidas no sistema.
- No sistema, as O.S. da planilha ficam só para consulta (aviso "O.S. da planilha geral"). As abas Nova O.S. e Aprovações ficam escondidas e o banco recusa a emissão.
- Já funcionam: cadastro de e-mail e área das empresas, Modelo da O.S., aprovação de técnicos, base de entidades e auditoria.

### Regras principais (depois da virada)

- Só a equipe da GMAP (gerência e técnicos) emite. A solicitação do técnico recebe o número/ano na hora e espera a aprovação da gerência; o prazo começa na aprovação. A gerência emite direto.
- Número/ano em sequência única entre as empresas, continuando do maior número do ano (inclusive os da planilha). Recusada mantém o número.
- Só a gerência aprova, edita O.S. emitidas, cancela (motivo da lista) e altera empresas e o modelo.
- O técnico sugere correção (revisão): a O.S. sai das contagens e a empresa não registra atendimento até a gerência editar ou manter os dados.
- A empresa registra o atendimento com o PDF assinado (obrigatório) e justificativa se passou do prazo. Correção pede motivo. Desfazer o atendimento: só quem registrou ou a gerência, sempre com justificativa. O.S. atendida não pode ser cancelada.
- Stand by: a empresa (pendência que impede o serviço) ou a GMAP (depende da SEDUC). O prazo não para.
- Tudo fica em `os_eventos` com nome e perfil de quem fez.
- A O.S. guarda os dados da escola do momento da emissão. Mudanças na base aparecem na auditoria e só entram na O.S. por decisão da gerência; campo vazio na base nunca apaga o dado da O.S.

### Observação da planilha (depois da virada)

- A sincronização continua rodando no fim da consolidação, mas não altera nada no sistema: só compara.
- **O.S. nova lançada na planilha:** aparece em **Planilha** (menu da engrenagem, só gerência). **Importar** abre a Nova O.S. preenchida com os dados da planilha; a gerência completa motivo, origem e ambientes. O número da planilha é mantido se estiver livre no sistema (senão, a O.S. recebe outro e o da planilha fica registrado). A data de criação e o prazo da planilha são mantidos. Ao enviar, a O.S. é emitida na hora. **Descartar** pede explicação.
- **Mudança feita na planilha numa O.S. que já está no sistema** (status, data do atendimento, justificativa, motivo do cancelamento, prioridade, prazo): aparece com o valor no sistema e o da planilha. Duas saídas, na aba Planilha ou dentro da própria O.S.: **Aplicar no sistema** (marca quais campos recebem o valor da planilha, e o valor anterior fica no histórico) ou **Manter o sistema** (com justificativa, quando a planilha está errada ou desatualizada). Se a planilha mudar de novo, o aviso volta.
- **Atendida aplicada da planilha:** a O.S. fica **sem a O.S. assinada**. A empresa recebe e-mail, vê o aviso na visão geral e anexa o PDF dentro da O.S. com **Anexar O.S. assinada** (a gerência também pode). Enquanto falta o PDF, a O.S. aparece na aba Planilha e no filtro "Sem a O.S. assinada" da Fila.
- Para parar de observar a planilha de vez: `select public.encerrar_observacao();` no SQL Editor e, depois, apague a linha `sincronizar();` do `Codigo.gs`.

### Virada para o sistema (quando a gerência decidir)

1. Alinhe com as empresas a data da virada e confira na aba Empresas o e-mail e a área de cada uma.
2. Peça às empresas que deixem a planilha atualizada até a data combinada.
3. Rode a consolidação uma última vez (ela sincroniza no final) e confira "dados atualizados em" no painel.
4. No SQL Editor do Supabase, rode `select public.encerrar_planilha();`. A resposta confirma o encerramento e a ativação da emissão.
5. **Mantenha** a linha `sincronizar();` no `Codigo.gs`: depois da virada ela só observa a planilha (aba Planilha). Ela só sai quando a observação for encerrada.
6. Recarregue o painel (Ctrl+F5): as abas Nova O.S., Aprovações e Planilha aparecem para a equipe, e as O.S. antigas passam a ser atualizadas no sistema.
7. Avise as empresas: a partir de agora, todo atendimento é registrado no painel, com o PDF.
