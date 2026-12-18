# Histórico de versões

Formato baseado em [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/). Versões no padrão `MAIOR.MENOR.CORREÇÃO`.

## [Não publicado]

## [2.29.0] - 2026-12-18

**Tem migração: `supabase/migrations/022_demanda_distinta.sql`** (rodar no Supabase antes de publicar o site).

### Adicionado
- **Demanda distinta.** Ao emitir, solicitar, reenviar ou editar uma O.S. quando já há O.S. em aberto (Emitida, Stand by ou Aguardando aprovação) na mesma escola com pelo menos um serviço igual, o sistema mostra as O.S. parecidas, compara os ambientes e pede para declarar por que é outra demanda: "Ambientes diferentes", "Nova demanda no mesmo ambiente", "Complemento de O.S. anterior" ou "Outro". Se for a mesma demanda, basta voltar e não emitir.
- "Ambientes diferentes" só vale sem explicação quando os ambientes informados não coincidem com os das O.S. parecidas; "Outro" sempre exige explicação.
- A declaração fica gravada na O.S. e no histórico (interno da GMAP) e aparece no detalhe da O.S. para todos os perfis (a empresa só vê o número das O.S. que ela mesma pode ver), na aprovação e na Auditoria ("Possível duplicidade em aberto" marca o par como declarado e o leva para o fim da lista). Ao cancelar como duplicada, o sistema avisa que houve declaração.
- O banco também confere: recusa a gravação sem declaração e quando surge outra O.S. parecida entre abrir a tela e gravar (duas pessoas emitindo ao mesmo tempo). Na edição, só pergunta de novo se a escola mudar ou entrar serviço novo.
- Não vai para o PDF.

### Banco (022)
- Nova coluna `os.distinta` (vazia nas O.S. existentes). `_validar_os` e `_aplicar_os` viram envelopes das funções originais, renomeadas para `_validar_os_base` e `_aplicar_os_base`. Pode rodar de novo.

### Testes
- `testes/banco/permissoes.mjs` ganha 12 verificações da regra no banco; novo `testes/e2e/demanda_distinta.js` (16). A semente da demo passa a ter ambientes nas O.S.

## [2.28.0] - 2026-12-15

Só o site muda (sem migração).

### Alterado
- **Corrigir atendimento com itens pela data digitada.** O campo "Itens do contrato executados" passa a seguir a data informada no formulário (antes usava a data antiga da O.S.). Assim, uma O.S. importada da planilha como "Atendida" **sem data** recebe a data e os serviços e peças pelo botão "Corrigir atendimento", e os itens entram no faturamento com o preço vigente nessa data. Sem data, o campo pede a data primeiro; numa data sem contrato, avisa que os itens não se aplicam; ao trocar de período do contrato, pede para escolher os itens de novo.
- Na correção para uma data sem contrato, os itens declarados antes deixam de valer.

### Corrigido
- Histórico da correção de atendimento sem ponto duplo quando o motivo termina com ponto.

### Testes
- Novo `testes/e2e/atendimento_sem_data.js` (16 verificações). A semente da demo passa a ter O.S. "Atendida" sem data, como na importação real, e faixas de potência no formato real ("9.000 a 12.000").

## [2.27.0] - 2026-12-14

Só o site muda (sem migração).

### Alterado
- **Fila de O.S.:** as colunas **Criada** e **Prazo** deram lugar a **Splits** e **Serviços** (ordenáveis pelo cabeçalho). A data do prazo continua na dica da "Situação do prazo" (passe o mouse) e no detalhe da O.S.; ordenar por Criada ou Prazo continua possível em "Ordenar por". No celular, o cartão mostra "3 splits · Preventiva" numa linha própria, no lugar de "Prazo dd/mm/aaaa".

### Testes
- Nova pasta **`testes/`** no repositório, com tudo o que é preciso para testar e gerar a demonstração. O banco dos testes e da demo é montado com as **mesmas migrações** do Supabase (PostgreSQL rodando no Node e no navegador), então as regras de acesso testadas são as de produção. Só dados fictícios. Veja `testes/README.md`.
- Cobertura inicial: permissões por perfil e fluxo da O.S. no banco (35 verificações), abertura da demo por perfil (9), a fila (23) e a abertura da demo em visualizadores restritos (3).

## [2.26.0] - 2026-12-11

Só o site muda (sem migração).

### Adicionado
- **Linha laranja do backlog** no gráfico "Emitidas x atendidas por mês" (Visão geral), com eixo próprio à direita: quantas O.S. estavam em aberto no fim de cada mês. Conta todo o histórico, então com o filtro de período a linha já começa com o saldo que veio de antes; os demais filtros (empresa, GRE, município, prioridade etc.) valem. Ficam de fora as canceladas (a data do cancelamento não é guardada), as que estão em revisão, as sem data de criação e as atendidas sem data de atendimento.

### Alterado
- **Usuários cadastrados mais limpo.** As linhas não têm mais botões: mostram nome, e-mail, perfil (com as marcas Administrador e Você), situação e último acesso. Clicar na linha (ou Enter pelo teclado) abre a **ficha do usuário** ao lado, com todos os dados e as ações agrupadas em **Cadastro** (Editar, Enviar link de nova senha, Tornar ou Retirar administrador) e **Acesso** (Bloquear ou Reativar, Excluir), cada uma com a explicação do efeito. A ficha continua aberta e atualizada depois de cada ação.
- **Busca e filtros** no topo do bloco: por nome ou e-mail (ignora acentos e maiúsculas), por perfil e por situação, com a contagem de usuários exibidos. Quem só consulta também pode buscar e abrir a ficha, sem ações.

## [2.25.0] - 2026-12-11

Só o site muda (sem migração).

### Alterado
- **Usuários dentro da engrenagem.** O ícone de Usuários sai do cabeçalho e vira o item "Usuários" no menu da engrenagem, entre "Modelo da O.S." e "Configurações", para quem já tinha acesso. Os pedidos de acesso pendentes aparecem no item e somam no número da engrenagem.
- **Minha conta e Sair como ícones** também no computador (pessoa e porta de saída), com a descrição ao passar o mouse.

## [2.24.0] - 2026-12-11

**Exige a migração 021** no Supabase (só acrescenta duas tabelas e funções).

### Adicionado
- **Notificações (sino).** Ícone de sino ao lado da engrenagem, para todos os perfis, com o número de não lidas. A lista mostra título, mensagem, quem enviou e quando; clicar marca como lida, e há "Marcar todas como lidas".
- **Enviar notificação (toda a gerência).** "Nova notificação" no sino: para todos, para um perfil inteiro (empresas, técnicos, Consultivo ou gerência) para os usuários de uma empresa (ex.: todos da Classe A) ou para um usuário específico; título, mensagem, "Importante" e data opcional até quando aparece.
- **Importantes:** além do sino, abrem numa janela quando a pessoa entra no sistema, fechada com "Li".
- **Acompanhamento:** em Enviadas, cada notificação mostra para quem foi e "Lida por X de Y", com a lista de quem leu e quem não leu. "Encerrar" tira a notificação do sino de todos; ela continua nas enviadas.
- Quem for aprovado depois também passa a ver as notificações ainda ativas para "todos" ou para o perfil dele.

## [2.23.0] - 2026-12-11

Só o site muda (sem migração).

### Alterado
- **PDF da O.S.:** deixam de sair a justificativa de empresa fora da área sugerida, "Aberta pela empresa" e "Situação do prazo". Continuam no detalhe da O.S. no sistema.
- **"A vencer" passa a ser em até 5 dias** (era 3): vale para o cartão da Visão geral, o selo e o filtro de situação do prazo e o cartão "Em atendimento".
- **Em atendimento para a empresa:** a empresa também vê o quadro, no singular ("Suas O.S. em atendimento", sem a coluna Empresa), com um texto que incentiva a marcar as O.S. em andamento.

## [2.22.0] - 2026-12-11

Só o site muda (sem migração).

### Alterado
- **Usuários: ações como ícones.** Editar, Enviar link de nova senha, Tornar/Retirar administrador, Bloquear, Reativar e Excluir (e Aprovar, Editar e Recusar nos pedidos de acesso) viram botões de ícone, com a descrição ao passar o mouse; no celular, a descrição aparece escrita embaixo do ícone. Bloquear e Excluir continuam em vermelho.
- **Fila da empresa: O.S. novas primeiro.** Na ordem padrão, as O.S. que ninguém da empresa abriu ainda (as do contador da aba Fila) aparecem no topo, com o selo "Nova".

## [2.21.0] - 2026-12-10

Só o site muda (sem migração).

### Alterado
- **Menu da engrenagem em grupos**, separados por linhas: 1) Fiscalização e Medição; 2) Faturamento; 3) Auditoria dos dados, Planilha, Empresas, Modelo da O.S. e Configurações. Cada perfil continua vendo só os itens a que tem acesso, e a linha de separação some quando um grupo fica vazio.

## [2.20.0] - 2026-12-10

Só o site muda (sem migração).

### Adicionado
- **Visão geral: cartão "Em atendimento".** Total de O.S. que as empresas marcaram como em atendimento, quantas estão com a previsão vencida e quantas vencem nos próximos 3 dias. Clicar abre a Fila filtrada.
- **Visão geral: quadro "Em atendimento por empresa".** Para cada empresa: O.S. em aberto, em atendimento, percentual das em aberto, previsão vencida e a próxima previsão, com total. Os números levam à Fila filtrada, mantendo os filtros já escolhidos. A empresa vê só o cartão, com os números dela.

## [2.19.0] - 2026-12-10

**Exige a migração 020** no Supabase (só acrescenta uma função).

### Adicionado
- **Desfazer o cancelamento de uma O.S.** Botão no detalhe da O.S. cancelada, só para administradores, com justificativa obrigatória e até 30 dias depois do cancelamento. A O.S. volta para o status que tinha (Stand by, se havia problema registrado, ou Emitida), com o mesmo prazo. O evento "cancelou" continua no histórico e entra "desfez o cancelamento", com o nome e a justificativa. A empresa é avisada por e-mail. Se a O.S. foi cancelada como duplicada, a janela lembra de conferir a outra. O.S. canceladas na planilha geral não podem ser reabertas por aqui.

### Alterado
- A janela de cancelar deixa de dizer que o cancelamento não pode ser desfeito e explica a nova regra.

## [2.18.0] - 2026-12-09

**Exige a migração 019** no Supabase (só acrescenta colunas e uma função).

### Adicionado
- **Ciência da empresa.** Na primeira vez que alguém da empresa abre o detalhe de uma O.S. dela, o sistema registra a data e o nome de quem abriu. O registro é feito uma vez e não muda. Vale para as O.S. emitidas a partir do dia em que a migração rodou.
- **Empresa: O.S. novas em destaque.** Na Fila, as O.S. que ninguém da empresa abriu ainda aparecem com o selo "Nova" e a linha destacada, e a aba Fila mostra quantas são. O Feed da empresa avisa as novas, com o botão "Ver na Fila". Filtro "Ciência da empresa: Novas".
- **Equipe: quando a empresa tomou ciência.** O detalhe da O.S. mostra "Aberta pela empresa" com data, hora e nome, ou "Ainda não aberta por ninguém da empresa". Filtro "Ciência da empresa" com "A empresa ainda não abriu" e "A empresa já abriu".
- A abertura não gera evento no histórico nem conta como movimentação no Feed.

## [2.17.0] - 2026-12-09

Só o site muda (sem migração).

### Adicionado
- **Auditoria: comparar e cancelar o backlog artificial.** Em "Provável backlog artificial" e "Atendimento parcial posterior", clicar na linha abre a comparação lado a lado entre a O.S. em aberto e a O.S. atendida depois na mesma escola (com os itens informados no atendimento). Quando há mais de uma atendida, dá para escolher com qual comparar. O botão "Cancelar a … (já atendida pela …)" abre o cancelamento com o motivo "Demanda já estava atendida" e a referência à O.S. que resolveu já preenchidos. No atendimento parcial, um aviso pede conferência antes de cancelar.
- **Auditoria: sugestão de qual manter nas duplicidades.** A comparação indica qual O.S. manter e por quê: primeiro a que a empresa marcou em atendimento; depois a mais completa; no empate, a mais antiga. O botão da sugerida fica em destaque, e a pessoa pode cancelar qualquer uma.
- **Auditoria:** botões de ação em cima e embaixo da comparação; a lista do backlog não fica mais presa numa caixa com rolagem.
- **Auditoria: cartões redesenhados e nova ordem.** Cada cartão traz o número em destaque e o título, com uma faixa de cor indicando a gravidade (prioritária, verificar, informativa), e os mais graves vêm primeiro. Cartões zerados ficam em cinza. Cabem em duas linhas no computador; a descrição aparece na lista e ao passar o mouse. Os cartões também podem ser escolhidos pelo teclado. A lista do cartão escolhido vem logo abaixo dos cartões; a Base de entidades vem em seguida e os gráficos de O.S. canceladas ficam no fim da aba.
- **Fiscalização e Medição: "Como funciona".** Bloco curto e recolhível com o passo a passo, aberto na primeira visita do Consultivo e recolhido para a equipe. A escolha fica lembrada no navegador.
- **Feed do Consultivo: "Para a sua conferência".** Mostra quantas O.S. atendidas faltam conferir em cada um dos últimos 6 meses, com o botão "Conferir", que abre a Fiscalização no mês já filtrada em "A conferir".

## [2.16.2] - 2026-12-09

Só o site muda (sem migração).

### Corrigido
- **Janelas e painel de detalhe fechavam sem querer.** Ao arrastar o mouse para selecionar um texto e soltar o botão fora do quadro, a janela (cancelar, registrar problema, atender e demais ações) fechava e o que foi digitado se perdia. O mesmo acontecia no painel lateral de detalhe da O.S. Agora o clique no fundo escuro só fecha quando começa e termina no fundo. O clique simples fora do quadro continua fechando, como antes.

## [2.16.1] - 2026-12-01

Só o site muda (sem migração).

### Adicionado
- **Faturamento: navegação por mês.** Lista "Mês do atendimento" com todos os meses desde o primeiro atendimento da empresa até o mês atual, cada um com a quantidade de O.S. atendidas, e botões ‹ e › para ir ao mês anterior ou seguinte. As datas continuam editáveis; quando o intervalo não é um mês inteiro, a lista mostra "Período personalizado". Atalhos "Mês atual" e "Últimos 30 dias".
- **Faturamento: período sem O.S.** Em vez de só mostrar a tabela vazia, informa a data do último atendimento registrado da empresa, com o botão "Ir para <mês>".

### Corrigido
- **Faturamento:** os controles podiam ficar ligados aos da Fiscalização quando a gerência abria a Fiscalização antes (por exemplo, trocar a empresa no Faturamento não fazia efeito). Os identificadores internos da aba foram separados.
- **Fiscalização:** quando o mês padrão (mês anterior) não tinha atendimentos, ele não aparecia na lista "Período" e a caixa mostrava outro mês, embora os dados fossem do mês anterior. Agora o mês anterior sempre aparece.
- **Faturamento:** cartões de valores ocupam a largura toda e o espaçamento entre os blocos ficou uniforme (como na Medição); filtros alinhados no mesmo padrão da Medição.

## [2.16.0] - 2026-11-30

Só o site muda (sem migração).

### Alterado
- **Aba Medição mais compacta:**
  - **Avisos recolhíveis:** o bloco de avisos mostra só a contagem (e quantos são graves) e a lista de títulos; clicar num aviso mostra "O que fazer" e as ações. O bloco inteiro pode ser recolhido.
  - **Ordem:** a "Medição do mês" vem antes do "Saldo por item".
  - **Seções recolhíveis:** "Medição do mês" e "Saldo por item" abrem e fecham pelo título; recolhidas, mostram o resumo (declarado e aceito; itens esgotados e acima de 80%). Os botões do título (Exportar, Imprimir, Novo item) continuam funcionando.
  - O que foi recolhido fica lembrado no navegador.
  - **Cartões de valores** (contratado, consumido, esgotados e aceito) ocupam a largura toda, alinhados ao bloco de cima (antes sobrava um espaço vazio à direita).

## [2.15.0] - 2026-11-30

Requer a migração `supabase/migrations/018_em_atendimento.sql` (depois da 017).

### Adicionado
- **Marcação "Em atendimento".** A empresa marca uma O.S. em aberto como em atendimento e informa a **previsão de atendimento** (obrigatória; não pode ser anterior a hoje). Se a previsão passar do prazo, o sistema pede confirmação e lembra que a justificativa do atraso continua obrigatória.
  - **O status não muda:** a O.S. continua "Emitida"; prazo, indicadores, fiscalização e planilha seguem iguais.
  - Só a empresa da O.S. marca, altera a previsão ou desmarca (com motivo opcional); tudo fica no histórico da O.S. e no Feed.
  - A marcação sai sozinha quando a O.S. é atendida, cancelada ou recebe um problema.
  - **Todos os perfis veem o selo** "Em atendimento · prev. dd/mm" na Fila e no detalhe; com a previsão vencida, o selo fica vermelho ("Previsão vencida").
  - Fila: novo filtro "Em atendimento" (marcadas, previsão vencida, em aberto sem marcação).
  - **Previsão vencida:** aviso no topo do Feed da empresa, com atalho para a Fila filtrada; cartão "Previsão de atendimento vencida" na Auditoria dos dados (gerência).

## [2.14.0] - 2026-11-27

Requer a migração `supabase/migrations/017_grade_um_servico_por_maquina.sql` (depois da 016).

### Alterado
- **Emissão: no máximo um serviço de cada tipo por máquina.** O total de cada tipo de serviço na grade (preventiva, corretiva, instalação, desinstalação) não pode passar do total de máquinas dos ambientes. Ex.: 10 máquinas e 12 preventivas é recusado. Continua valendo que o total de serviços não pode ser menor que as máquinas. O formulário aponta o tipo que passou e não envia; o banco confere a mesma regra. O.S. já gravadas não mudam.

### Adicionado
- **Atendimento e itens do contrato:** o diálogo mostra o **pedido na emissão** (ambientes e grade de serviços por potência) como referência. Enquanto a empresa informa os itens, aparece se os serviços **conferem** com o pedido ou **o que difere** (ex.: "Manutenção preventiva 12.000 a 18.000 BTU: pedido 3, informado 2"). Ao registrar diferente do pedido, o sistema pede confirmação ("Voltar e corrigir" ou "Registrar assim mesmo"); não bloqueia. Vale também na correção do atendimento e em "Alterar itens".
- **Detalhe da O.S.:** a diferença entre pedido e informado aparece junto aos itens do contrato.
- **Fiscalização:** novo ponto de atenção "Diferente do pedido" (com filtro); a conferência de uma O.S. mostra o pedido e a diferença; na conferência em lote, avisa quantas têm diferença.
- **Exportações:**
  - Fiscalização: nova aba **"Pedido x informado"**, com uma linha por O.S., serviço e faixa (pedido, informado, diferença e situação: confere, abaixo ou acima do pedido).
  - Relatório analítico: colunas "Ambientes e máquinas" e "Serviços solicitados por potência", e nova aba **"Serviços por potência"**, com uma linha por O.S., serviço e faixa, pronta para somar e filtrar.

- **Peças acima do número de máquinas:** no atendimento (e na correção e em "Alterar itens"), se um tipo de peça somar mais unidades do que as máquinas da O.S. (ex.: 3 compressores para 2 máquinas), aparece o aviso ao vivo e a confirmação ao registrar; não bloqueia. Também aparece no detalhe da O.S. e como ponto de atenção "Peças acima das máquinas" na Fiscalização.
- **Aba Faturamento.** Relatório das O.S. atendidas num período, para a empresa usar na solicitação de pagamento:
  - período pela data do atendimento (com atalhos: mês anterior, mês atual, últimos 30 dias) e campo do processo SEI, que sai no cabeçalho;
  - resumo executivo: O.S., valor total, serviços e peças; resumo por item (quantidade, valor unitário e total), por GRE e por município; pendências que podem atrasar o pagamento (itens não informados, falta do PDF assinado, valor não informado);
  - analítico com uma linha por O.S.; cada O.S. pode ser **desmarcada** para ficar fora do resumo (a escolha e o processo SEI ficam guardados no navegador);
  - exportação em Excel (resumo, O.S., itens por O.S. e desmarcadas) e versão para imprimir ou salvar em PDF;
  - mostra os valores informados pela empresa, com a nota "sujeitos à conferência da fiscalização" (a conferência continua sem aparecer para a empresa);
  - a empresa vê só as próprias O.S.; a equipe e o consultivo escolhem a empresa (no menu da engrenagem).

### Observações
- A comparação com o pedido considera só os itens de **serviço** e só as O.S. emitidas com a grade (a partir da 2.12). O aviso de peças vale para todas as O.S. com número de máquinas informado.
- Demonstração: passa a apagar os dados guardados de versões anteriores; antes, o espaço do navegador enchia e as alterações se perdiam ao trocar de perfil.

## [2.13.0] - 2026-11-26

Requer a migração `supabase/migrations/016_administradores.sql` (depois da 015) e, logo em seguida, marcar os administradores (manual, passo da 2.13).

### Adicionado
- **Administradores do sistema.** Uma marca dada a pessoas da gerência. Só os administradores alteram:
  - **Planilha:** importar ou descartar O.S. nova, aplicar ou manter diferença (também no detalhe da O.S.);
  - **Empresas:** e-mail de aviso, GREs e municípios;
  - **Modelo da O.S.;**
  - **Configurações:** motivos de glosa e ressalva, datas de exigência do PDF e dos itens;
  - **Usuários:** aprovar, recusar, editar, bloquear, reativar, excluir, enviar link de senha e dar ou retirar a marca.
- A gerência sem a marca continua vendo essas telas, **só para consulta**, com a faixa "Somente consulta". O banco também recusa as alterações, não só a tela.
- **Proteções:** o sistema nunca fica sem administrador; para bloquear, excluir ou tirar da gerência um administrador, é preciso retirar a marca antes; dar e retirar a marca fica no histórico de usuários.
- Aba Usuários: selo "Administrador" e botão "Tornar administrador" / "Retirar administrador" nas pessoas da gerência.

### Alterado
- Pré-visualização do Modelo da O.S. mostra os ambientes como no formulário da 2.12 (identificação e "máq.").

### Técnico
- As 10 funções críticas do banco foram renomeadas para `_adm_<nome>` (corpo intacto) e ganharam uma função de mesmo nome que confere a marca. Para alterar uma delas no futuro, altere a `_adm_<nome>`.

## [2.12.0] - 2026-11-26

Requer a migração `supabase/migrations/015_grade_servicos_solicitados.sql` (depois da 014).

### Alterado
- **Emissão: "4. Ambientes e máquinas"**, obrigatório nas O.S. novas: em cada ambiente, quantas máquinas há. Cada linha tem uma **identificação opcional** (ex.: sala 01, Bloco B), e o mesmo ambiente pode repetir com identificações diferentes ("Sala de aula 01", "Sala de aula 04"). A quantidade aparece com "máq.". **As máquinas da O.S. são a soma dos ambientes.**
- **Emissão: "5. Serviços solicitados por potência"**, uma grade obrigatória nas O.S. novas que substitui as caixas de tipo de serviço e o campo de splits. Tem uma linha por serviço (preventiva, corretiva, instalação, desinstalação) e uma coluna por faixa de BTU. Só serviços, sem peças.
  - **Regra:** o total de serviços na grade nunca pode ser menor que o total de máquinas dos ambientes, porque toda máquina precisa de ao menos um serviço. Pode ser maior, quando uma máquina recebe mais de um serviço (ex.: desinstalar numa sala e instalar em outra). O formulário mostra "Máquinas nos ambientes: X · Serviços na grade: Y", avisa o que falta e não envia. O banco confere a mesma regra.
  - As colunas seguem o contrato da empresa escolhida (a de 9.000 BTU aparece só para quem tem a faixa no contrato); célula fora do contrato fica bloqueada. Sem contrato cadastrado, a grade usa as faixas comuns.
  - Ao trocar de empresa, o que não existir no contrato da nova empresa sai da grade, com aviso do que saiu.
  - O tipo de serviço da O.S. passa a vir da grade. A equipe da GMAP vê o valor estimado pelos preços do contrato.
- **Detalhe e O.S. impressa:** tabela "Serviços solicitados por potência" no lugar da linha "Serviço"; ambientes no formato "Sala de aula 01 (2 máq.)"; linha "Máquinas" com o total. Na impressa, o espaço de anotações se ajusta; em O.S. muito extensas, as assinaturas passam para a segunda folha.
- **Modelo:** a opção "Ambientes obrigatórios" passa a valer só para O.S. antigas editadas sem a grade.

### Compatibilidade
- O.S. emitidas antes da 2.12 continuam como estão (sem grade). Ao editar uma delas, ou ao importar uma O.S. da planilha, a grade pode ficar em branco: os serviços e splits atuais são mantidos. Preenchida, valem as regras acima, e o histórico registra a grade anterior e a nova.
- O banco ainda aceita o formato antigo (sem grade) por um tempo, para quem estiver com o site antigo aberto no navegador.

## [2.11.0] - 2026-11-25

Requer a migração `supabase/migrations/014_problema_e_revisao.sql` (depois da 013).

### Alterado
- **"Stand by" passa a se chamar "Problema"** em todas as telas, filtros, relatórios e exportações. O valor no banco continua o mesmo (usado em várias regras), e o prazo continua correndo.
- **Registrar problema** (empresa e GMAP): escolhe o tipo numa lista e detalha. Tipos iniciais:
  - Atendida por serviço particular contratado pela entidade;
  - Demanda já atendida em outra O.S.;
  - Endereço não encontrado;
  - Escola fechada ou sem acesso ao local;
  - Responsável da entidade não autorizou o serviço;
  - Falta de infraestrutura no local (energia, ponto elétrico, suporte);
  - Equipamento não localizado ou já retirado;
  - Dados da O.S. incorretos (serviço, quantidade ou ambiente);
  - Outro problema (com descrição obrigatória).
  A gerência edita a lista no **Modelo** ("Tipos de problema"). Quando a GMAP registra um problema, a empresa é avisada por e-mail; quando a GMAP marca como resolvido, também.
- **Técnicos da GMAP editam O.S. em aberto** (antes só a gerência). O histórico registra cada campo alterado, com o valor anterior e o novo, e quem editou (gerência ou técnico).
- **Revisão:** a gerência pode "Pedir revisão aos técnicos"; os técnicos continuam podendo sugerir correção. Técnicos e gerência concluem editando a O.S. ou encerram a revisão sem alterar, com motivo.
- O.S. sem data de emissão (antigas da planilha) não quebram mais a tela de edição.

### Adicionado
- **Aba Aprovações: "Problemas informados"**, para a gerência e os técnicos, com o tipo, o detalhe, quem informou e quando. Ações: abrir, editar (corrigir a O.S.), marcar como resolvido e cancelar (só a gerência; o motivo e o detalhe já vêm sugeridos a partir do problema). O técnico pode **sugerir o cancelamento**, que vai para a revisão da gerência. Os problemas entram no contador da aba.
- **Edição de O.S. antiga** (que veio da planilha) ou sem escola ligada à base: quadro "Dados atuais desta O.S." no topo do formulário, e a escola é sugerida pela base (pelo INEP, se só uma bater; senão, pelo nome).
- Feed: "Registrou problema" e "Resolveu o problema", no tipo "Problema, cancelamento e revisão".

## [2.10.1] - 2026-11-25

Só arquivos do site (sem migração).

### Alterado
- **O.S. impressa conforme a situação:**
  - em aberto (emitida ou em stand by): campos de atendimento e o quadro "Serviços executados e peças trocadas", como na 2.10.0;
  - atendida: sem campos em branco; mostra o atendimento registrado no sistema (data e serviços e peças informados) e mantém as assinaturas, para colher a assinatura quando faltar a O.S. assinada;
  - cancelada: só o registro, com o aviso de que não deve ser executada, sem campos nem assinaturas.

## [2.10.0] - 2026-11-25

Requer a migração `supabase/migrations/013_planilha_so_mudancas_da_planilha.sql` (depois da 012).

### Corrigido
- **Aba Planilha avisava mudanças feitas no sistema.** A leitura comparava a planilha com o estado atual do sistema; como a planilha parou na virada, todo atendimento, prazo ou cancelamento registrado no sistema aparecia como "mudança na planilha". Agora o banco guarda a última leitura de cada linha da planilha e só avisa quando **a planilha** muda, e só nos campos em que o valor novo dela é diferente do sistema.
  - a primeira leitura depois da atualização só registra a planilha como está (nenhum aviso);
  - as pendências de mudança abertas até agora foram encerradas como alarme falso, com registro em "Já tratados" (decisão da gerência);
  - as O.S. novas lançadas na planilha continuam como antes;
  - cada aviso mostra o valor que a planilha tinha, o novo e o do sistema.

### Alterado
- Aba Planilha: "Abrir a O.S.", "Aplicar no sistema" e "Manter o sistema" viraram ícones, com o texto ao passar o cursor (e embaixo do ícone em telas de toque).

### Adicionado
- **O.S. impressa** com espaço para a empresa preencher no atendimento: data do atendimento, quem acompanhou na unidade e telefone, números de patrimônio dos aparelhos atendidos e um quadro **"Serviços executados e peças trocadas"** com linhas, ocupando o restante da página, para o colaborador anotar o que foi feito em cada aparelho e servir de base para a confirmação no sistema. A O.S. completa continua cabendo numa folha A4.

## [2.9.1] - 2026-11-25

Requer a migração `supabase/migrations/012_feed_visitas.sql` (depois da 011).

### Corrigido
- **Feed: movimentações antigas aparecendo como novas.** A data da última visita ao Feed ficava guardada no navegador; em outro navegador ou no celular, valia a data antiga daquele aparelho. Agora ela fica na conta (banco) e vale em qualquer lugar. Vale sempre a data mais recente entre a conta e o navegador; na primeira vez, a data que já estava no navegador é levada para a conta.

### Adicionado
- Botão **"Marcar tudo como visto"** no Feed (aparece quando há movimentações novas).

### Armazenamento e consumo
- Uma linha pequena por usuário, que não cresce com o uso (cada gravação substitui a anterior). Simulação de 1 ano com 100 pessoas e 500 gravações cada: cerca de 80 KB.
- O painel grava no banco no máximo uma vez a cada 2 minutos por pessoa, e só quando a data avança.

## [2.9.0] - 2026-11-25

Só arquivos do site (sem migração). Exige configurar o envio de e-mail no Supabase (passo a passo no manual, "Configuração do envio de e-mail da recuperação").

### Adicionado
- **Esqueci minha senha** na tela de login: a pessoa informa o e-mail e recebe um link para criar uma senha nova (vale 1 hora, uso único).
  - a resposta na tela é sempre a mesma, exista ou não o cadastro (ninguém usa a tela para descobrir e-mails);
  - o link abre só a tela "Crie sua nova senha", mesmo que a página seja recarregada; a pessoa só entra no painel depois de salvar a senha (ou cancela e volta ao login);
  - link vencido ou já usado: aviso claro no login;
  - pedido repetido em menos de 1 minuto: aviso para aguardar.
- **Usuários (gerência): "Enviar link de nova senha"** para usuários ativos. A gerência não vê nem define a senha; a atual continua valendo até ser trocada.

### Alterado
- Senha mínima passa de **10 para 8 caracteres** (cadastro, Minha conta e nova senha). Ajustar também no Supabase: Authentication, configurações do login por e-mail, campo "Minimum password length" = 8.

### Modelo do e-mail (Authentication > Emails > Templates > Reset password)
Assunto: `Painel de O.S.: crie uma senha nova`

```html
<p>Olá,</p>
<p>Recebemos um pedido para criar uma senha nova no Painel de O.S. de Climatização (GMAP · SEDUC-PI).</p>
<p><a href="{{ .ConfirmationURL }}">Criar minha senha nova</a></p>
<p>O link vale por 1 hora e só pode ser usado uma vez. Se você não fez esse pedido, ignore esta mensagem: sua senha atual continua valendo.</p>
<p>GMAP · Secretaria de Estado da Educação do Piauí</p>
```

## [2.8.0] - 2026-11-22

Requer a migração `supabase/migrations/011_auditoria_verificacoes.sql` (depois da 010).

### Adicionado
- **Auditoria: ocorrência que não se confirma.** Nos cartões Provável backlog artificial, Atendimento parcial posterior, Possível duplicidade em aberto e Número de O.S. repetido, a gerência pode tirar uma ocorrência da contagem com o botão "Não se confirma" (na duplicidade, "Não é duplicidade"):
  - o motivo é obrigatório (10 a 500 caracteres) e fica registrado com o nome e a data;
  - as ocorrências tiradas ficam em "Verificadas", com o botão "Voltar a contar"; o cartão mostra quantas estão fora da contagem;
  - se a evidência mudar (por exemplo, outro atendimento na mesma escola), a ocorrência volta a contar sozinha, com o aviso e o motivo anterior já preenchido para nova conferência;
  - desfazer não apaga: o histórico fica no banco.
- **Duplicidade lado a lado:** cada par de O.S. aparece uma vez; clicar no par abre a comparação campo a campo (empresa, status, datas, prazo, origem, SEI, serviço, splits, ambientes, motivos e o restante do cadastro), com as diferenças em destaque e a escola no topo. Dali mesmo: abrir cada O.S., "Não é duplicidade" ou cancelar a duplicada com o motivo "Demanda duplicada" e o detalhe "Duplicada da O.S. nº ..." já preenchidos (pede confirmação e avisa a empresa por e-mail, como o cancelamento comum).
- Exportação da Auditoria inclui as verificadas (com motivo, quem e quando) e, na duplicidade, as duas O.S. de cada par.

### Alterado
- **Possível duplicidade em aberto** passa a contar **pares** de O.S. (antes contava cada O.S. do par, então um par valia 2).
- A aba **Auditoria dos dados** fica só para a gerência (os técnicos deixam de vê-la).

## [2.7.1] - 2026-11-22

Só arquivos do site (sem migração).

### Corrigido
- **O.S. canceladas por motivo** (Auditoria): o gráfico e a coluna "Motivo mais frequente" contam pelo motivo principal, sem o detalhe. Antes, "Atraso superior a 60 dias: Atendida depois na mesma escola..." virava uma barra para cada texto diferente; agora todas entram em "Atraso superior a 60 dias". O texto completo continua no detalhe da O.S.

## [2.7.0] - 2026-11-19

Requer a migração `supabase/migrations/010_tempo_real.sql` (liga o Realtime do Supabase para as O.S. e o histórico).

### Adicionado
- **Tempo real:** quando outra pessoa muda uma O.S. ou registra algo no histórico, a tela se atualiza sozinha (Feed, Fila, Visão geral, contadores), com um aviso discreto "Atualizado: há novas movimentações".
  - **economia de dados:** o painel pergunta ao banco só quais movimentações são novas e baixa apenas as O.S. envolvidas, com os itens e a conferência delas (cerca de 1 a 2 KB por atualização, contra cerca de 1,7 MB de uma recarga completa). Recarga completa só quando mais de 50 O.S. mudam de uma vez;
  - junta várias mudanças em 1,5 s; com uma janela de diálogo aberta, a aba escondida ou a pessoa digitando, espera e atualiza depois (o cursor volta ao mesmo campo);
  - telas de gestão (Usuários, Configurações, Modelo, Empresas, Planilha, Nova O.S.) não se redesenham sozinhas: só os contadores mudam, para não perder uma escolha ainda não salva;
  - ao voltar para uma aba que estava escondida, confere o que mudou nesse tempo;
  - se a O.S. aberta no detalhe mudar, aparece "Esta O.S. foi alterada por ..." com o botão "Ver a versão atual" (o detalhe não muda sozinho no meio da leitura);
  - as próprias ações não geram atualização repetida;
  - se a conexão em tempo real cair, o painel faz a mesma consulta mínima a cada 2 minutos (o cabeçalho mostra "atualização automática a cada 2 min");
  - cada pessoa só recebe o aviso das linhas que já pode ver (as regras de acesso do banco valem também aqui); o painel ouve só inclusões e alterações, nunca exclusões.
- **Avisos da Medição** explicam o que é cada um e o que fazer, com atalho ("Abrir o contrato", "Ver os itens esgotados") e o botão **Ciente**, que tira o aviso do contador (o de vigência volta nas etapas de 90 e 60 dias). A dica do contador da aba diz quais são os avisos. Novo filtro "Esgotados" no saldo por item.

## [2.6.1] - 2026-11-18

Só banco: requer a migração `supabase/migrations/009_correcao_configuracoes.sql`. O site não muda.

### Corrigido
- **Salvar as Configurações** dava o erro "UPDATE requires a WHERE clause" (proteção do Supabase que exige dizer qual linha muda). Afetava a data dos itens do contrato e também os motivos de glosa e de ressalva e a data da O.S. assinada. As duas funções que salvam foram refeitas com `where id = 1`.
- Os testes passaram a conferir todas as migrações: nenhum UPDATE ou DELETE sem WHERE.

## [2.6.0] - 2026-11-18

Só arquivos do site (sem migração).

### Adicionado
- Aba **Feed**, antes da Visão geral (ao entrar no sistema, a Visão geral continua sendo a primeira tela):
  - todas as movimentações das O.S., das mais recentes para as mais antigas, agrupadas por dia (Hoje, Ontem, data), com horário, ação, quem fez, escola e empresa;
  - filtros próprios: período (hoje, 7, 30 ou 90 dias), tipo (emissão e aprovação, atendimento, stand by/cancelamento/revisão, fiscalização e medição, planilha), empresa e busca;
  - clicar abre a O.S., com as setas percorrendo as O.S. do feed;
  - contador na aba com as O.S. que mudaram desde a última visita ao Feed (sem contar o que a própria pessoa fez); as novidades aparecem destacadas como "Novo";
  - a empresa vê só as movimentações públicas das O.S. dela; a gestão vê também as internas, marcadas.

### Alterado
- O card "Movimentações recentes" saiu da Visão geral (o conteúdo agora está no Feed). O botão "Recentes" e o selo "Novo" da Fila continuam.
- **Sair** responde na hora: mostra "Saindo…" e bloqueia a tela; o servidor tem no máximo 1,5 s para confirmar e a sessão do navegador é apagada de qualquer jeito.
- Nas abas sem os filtros gerais (Fiscalização, Medição, Usuários etc.), a linha "Mostrando todas as O.S." não aparece mais.

## [2.5.0] - 2026-11-18

Só arquivos do site (sem migração).

### Alterado
- **Topo mais limpo** na Visão geral e na Fila:
  - filtros recolhidos atrás do botão **Filtros (n)**, também no computador; os filtros ativos aparecem ao lado como etiquetas, cada uma com × para remover, e "Limpar filtros";
  - a faixa do dia (geradas hoje, aguardando aprovação, em revisão, lançamentos na planilha, stand by, sem a O.S. assinada) virou uma linha de etiquetas compactas; itens zerados ficam esmaecidos e o detalhe aparece ao passar o mouse; no celular, em duas colunas.
- Ordenação por prazo: "data mais antiga primeiro" e "data mais recente primeiro" (antes "mais próximo", que confundia com as vencidas).

## [2.4.0] - 2026-11-18

Requer a migração `supabase/migrations/008_medicao.sql` (depois da 007).

### Adicionado
- **Medição pelos itens do contrato** (aba Medição: principal para o perfil Consultivo; no menu da engrenagem para a equipe da GMAP):
  - cadastro de contratos, **períodos de vigência** (cada prorrogação abre um período e renova o quantitativo, copiado do período anterior), itens (serviços e peças por faixa de BTU), **preços com histórico de versões** (cada versão vale a partir de uma data, com o documento: contrato ou apostilamento) e quantidade por período;
  - **consumo anterior à implantação** por item, informado pela GMAP com o documento SEI dos pagamentos já feitos no período;
  - saldo por item (contratado, anterior, aceito, a conferir), com aviso em 80% e em 100%; o que passa do contratado continua registrado e aparece como "acima do contratado", para eventual pagamento indenizatório;
  - medição do mês por O.S. (valor declarado e aceito), com Excel (por O.S. e por item) e impressão;
  - aviso de fim de vigência 120, 90 e 60 dias antes, e de item esgotado, no contador da aba.
- **Itens no atendimento:** a empresa informa os itens do contrato executados (serviço ou peça, faixa e quantidade), com o total calculado na hora. Obrigatório nos atendimentos a partir de uma data configurável (padrão 01/01/2027). Antes da conferência, a empresa pode corrigir os itens com motivo; a GMAP também pode informar pela empresa.
- **Conferência por item** na Fiscalização: na glosa, o fiscal informa a quantidade aceita de cada item e o motivo; conferida e com ressalva aceitam todos os itens. A empresa não vê o resultado, só que os itens já foram conferidos. Glosa em lote não vale para O.S. com itens.
- Fiscalização: valor declarado e aceito na lista, no resumo e no Excel; ponto de atenção "Sem itens do contrato".
- **Empresas sem contrato** (pagas por nota de empenho, como a R.E. Soluções): ficam fora da medição; a gerência registra na O.S. o processo (PACTUE extra), a nota de empenho e o valor.
- Configurações: data a partir da qual os itens do contrato são exigidos.
- **Movimentações recentes**, para achar rápido o que acabou de mudar:
  - Visão geral: card com as 6 O.S. movimentadas por último (ação, quem fez e quando), que abre o detalhe;
  - Fila: botão **Recentes** (só as O.S. movimentadas nos últimos 7 dias, mais recentes primeiro), ordenação "Última movimentação" e, na coluna Status, "há 5 min", "ontem às 14:20" etc.; a O.S. alterada nos últimos 30 minutos aparece destacada com "Novo";
  - a última movimentação vem do último evento público do histórico (a empresa não vê eventos internos, como a conferência).
- Carga inicial: Contrato 119/2024 (Classe A, período do 3º Termo Aditivo, quantidades do 1º TA) e Contrato 012/2026 (Concretizar), com os 91 itens conferidos com os totais dos documentos.

### Alterado
- Desfazer o atendimento apaga os itens declarados (a empresa informa de novo ao registrar).

## [2.3.0] - 2026-11-17

Requer a migração `supabase/migrations/007_fiscalizacao.sql` (depois da 006).

### Adicionado
- Aba **Fiscalização** (aba principal para o perfil Consultivo; no menu da engrenagem para a equipe da GMAP), para conferir os atendimentos antes do pagamento:
  - escolhe empresa, período (mês, já aberto no mês anterior, ou datas livres) e GRE; o período considera a data do atendimento informada pela empresa;
  - resumo: O.S. atendidas, splits, % no prazo, fora do prazo com atraso médio, sem O.S. assinada e andamento da conferência; quebra por tipo de serviço, prioridade e GRE;
  - pontos de atenção clicáveis: fora do prazo, sem O.S. assinada, registro tardio (mais de 7 dias depois da data informada), data anterior à emissão, mesma escola e serviço no período, pendências relatadas e atendimento alterado depois da conferência;
  - lista com a O.S. assinada (Ver PDF), quando foi registrada no sistema e a situação da conferência;
  - botão **Limpar filtros**;
  - **conferência** pela gerência e pelo Consultivo: conferida, com ressalva ou glosada, uma a uma ou em lote. Glosa e ressalva pedem um ou mais **motivos rápidos** (listas separadas, incluindo "Outro" com descrição livre) e têm um campo de **observação** à parte; pode ser desfeita. A O.S. não muda, cada conferência fica registrada (quem, função, quando) e aparece no histórico interno da O.S.; a empresa não vê;
  - **Exportar Excel** (resumo, lista completa e pontos de atenção), **Imprimir relatório** (com espaço de assinatura do fiscal) e **Baixar O.S. assinadas** num único arquivo .zip para anexar ao processo de pagamento.
- **Configurações** (engrenagem, só gerência): motivos de glosa e de ressalva (incluir, reordenar, remover) e a data a partir da qual a O.S. assinada em PDF é obrigatória, com histórico de alterações.
- **O.S. assinada obrigatória só para O.S. emitidas a partir de 01/12/2026** (data editável em Configurações). Antes disso o anexo é opcional e não gera pendência; a Fiscalização mostra "não exigida".
- Perfil **Consultivo por empresa**: no cadastro o fiscal escolhe as empresas que vai acompanhar (ou "Todas as empresas", para a Diretoria); a gerência confirma e pode alterar. O fiscal só vê e confere O.S. dessas empresas (regra aplicada no banco).
- Painel de detalhe da O.S.: setas **anterior / próxima** (e teclas ← →) para percorrer a lista de onde a O.S. foi aberta, com a posição "x de N".
- Fila de O.S.: filtro **Atendidas de / até**.
- O sistema passa a guardar quando o atendimento foi registrado (para comparar com a data informada).

### Alterado
- **O.S. cancelada fica só para consulta** e sai dos indicadores que pedem ajuste ou verificação:
  - Auditoria dos dados: "Cadastro incompleto" e "Número de O.S. repetido" não listam canceladas (a O.S. ativa com o mesmo número de uma cancelada continua aparecendo); base de entidades: "O.S. sem vínculo com a base" também;
  - Planilha: lançamento da planilha numa O.S. cancelada não entra nos contadores e vai para o bloco "Lançamentos da planilha em O.S. canceladas", só para consulta. O banco recusa aplicar ou decidir sobre ele;
  - as estatísticas de canceladas (por motivo e na síntese) continuam como estavam.
- A planilha não cancela mais O.S. atendida (mesma regra do botão Cancelar). O aviso pode ser resolvido com "Manter o sistema".
- Usuários do perfil Consultivo que já existiam passam a ver **todas as empresas**; a gerência deve editar os fiscais para limitar as empresas de cada um.
- Celular: nos cartões, o nome do campo não se sobrepõe mais ao campo seguinte quando quebra em duas linhas.

## [2.2.0] - 2026-11-17

Requer a migração `supabase/migrations/006_perfis_e_usuarios.sql` (depois da 005).

### Adicionado
- Perfil **Consultivo** (substitui "Diretoria"), com a função da pessoa (Diretoria, Fiscal de contrato ou outra). Vê a Visão geral e a Fila de todas as empresas e exporta relatórios, sem nenhuma ação sobre as O.S. Quem era Diretoria passa a Consultivo (Diretoria) automaticamente.
- **Minha conta** (antes "Alterar senha"): cada usuário corrige o próprio nome e, se quiser, troca a senha.
- Usuários (gerência):
  - **Editar** nome, perfil, empresa e função de qualquer usuário (o próprio perfil não pode ser trocado), com confirmação ao mudar o perfil e aviso quando a pessoa tem solicitações em andamento;
  - **Excluir** usuário, mostrando antes o que será afetado. O login e o cadastro são apagados; o nome continua no histórico das O.S.; solicitações em andamento passam para quem excluiu (as devolvidas voltam para a aprovação). Não é possível excluir a si mesmo nem o último usuário da gerência. Tudo fica registrado em `perfis_log`.
- Fila de O.S.: ordenar por qualquer coluna clicando no título (1º clique ordena, 2º inverte, 3º volta à ordem padrão). "Situação do prazo" começa pelas mais atrasadas. No celular, o seletor "Ordenar" faz o mesmo. A ordem vale também para a busca, a seleção e as exportações.

### Alterado
- Nomes de escolas e entidades mantêm siglas e tipologias em maiúsculas (CETI, CEJA, U E, GRE, UAB, numerais romanos como II e XXIII) e o restante em "Primeira Maiúscula" (CETI Antônio Freitas, Pau D'Arco do Piauí).

## [2.1.0] - 2026-11-16

Requer a migração `supabase/migrations/005_observacao_da_planilha.sql` (depois da 003 e da 004).

### Adicionado
- Observação da planilha depois da virada: a sincronização continua lendo a planilha só para comparar, sem alterar o sistema.
- Aba Planilha (só gerência): O.S. novas lançadas na planilha, com Importar (formulário preenchido; número, data e prazo da planilha mantidos; número novo se o da planilha já existir no sistema) e Descartar (com explicação); mudanças feitas na planilha em O.S. do sistema, com valor no sistema e na planilha, e duas ações: **Aplicar no sistema** (gerência escolhe os campos; valor anterior e novo ficam no histórico) ou **Manter o sistema** (com justificativa, quando a planilha está errada); histórico do que foi tratado.
- A diferença da planilha também aparece dentro da O.S., com as mesmas ações.
- O.S. marcada como Atendida a partir da planilha fica "sem a O.S. assinada": a empresa recebe e-mail, vê o aviso na visão geral e anexa o PDF dentro da O.S. (a gerência também pode anexar). A pendência some sozinha quando o PDF chega. Lista na aba Planilha e filtro na Fila.
- Técnicos veem todas as solicitações aguardando aprovação e as O.S. em revisão (antes, só as próprias). A aba passa a se chamar Aprovações para todos.
- Descrição dos botões de ícone não é mais cortada pelo painel da O.S.
- Visão geral: contador "Lançamentos na planilha". Detalhe da O.S.: "Lançada na planilha como".
- E-mail à empresa explica quando a O.S. foi lançada na planilha e registrada no sistema.
- `encerrar_observacao()` para parar de observar a planilha.

### Alterado
- Virada (`encerrar_planilha()`): continua observando a planilha em vez de recusar a sincronização. A linha `sincronizar();` do `Codigo.gs` permanece até o fim da observação.
- O.S. assinada por foto: no registro e na correção do atendimento e em "Anexar O.S. assinada", além de escolher um PDF, dá para tirar fotos (uma por página; no celular abre a câmera). As fotos são reduzidas e juntadas num PDF no próprio aparelho antes do envio, com miniaturas para conferir e remover páginas.
- Celular (revisão completa):
  - cabeçalho compacto, com engrenagem, usuários e alterar senha como ícones ao lado de Sair; abas principais com nomes curtos ("Geral", "Fila") dividindo a largura;
  - filtros recolhidos atrás do botão "Filtros" (mostra quantos estão ativos);
  - fila em cartões compactos (número, status, escola, empresa, prioridade, situação e prazo) e demais tabelas em cartões com o nome de cada campo;
  - quadro "Atendimento dentro do prazo" rola para o lado com a coluna da empresa fixa;
  - detalhe da O.S. com cabeçalho e barra de ações fixos (as ações ficam visíveis sem rolar) e abrindo sempre do topo;
  - campos com letra de 16 px (o iPhone deixa de dar zoom ao tocar), caixas de marcar maiores e botões com área de toque de pelo menos 40 px;
  - rótulos longos dos gráficos quebram em linhas em vez de serem cortados; textos longos (número SEI, endereço) quebram sem invadir a coluna ao lado;
  - barra de salvar do Modelo da O.S. numa linha só.
- Navegação: Planilha, Auditoria dos dados, Empresas e Modelo da O.S. ficam no menu da engrenagem; Usuários vira um ícone. Os dois mostram o número de avisos.
- Cabeçalho: na fase planilha mostra a última sincronização; depois da virada, "dados em tempo real".

## [2.0.0] - 2026-11-16

Emissão de O.S. no sistema. Requer as migrações `003_emissao_de_os.sql` e `004_fase_planilha.sql` e os scripts novos.
Começa na **fase planilha**: a planilha segue como fonte e a emissão pelo sistema fica desligada até a virada (`select public.encerrar_planilha();`).

### Adicionado
- Perfil Técnico GMAP: emite e audita, sem acesso à aba Usuários.
- Nova O.S.: escola pela base de entidades, empresa sugerida pela área (fora da área exige justificativa), prioridade com prazo (Urgente 2, Alta 10, Normal 30 dias corridos), tipo de serviço, motivos (um ou mais), ambientes com splits, responsável pela entidade (sugerido na próxima O.S.), origem (Redmine, SEI ou gerência), campos adicionais do modelo, aviso de O.S. em aberto na mesma escola, rascunho guardado.
- Número/ano gerado na solicitação, em sequência única entre as empresas; recusadas mantêm o número.
- Aprovação da gerência antes da emissão (individual ou em lote), devolução para correção e recusa; a gerência emite direto. O prazo começa na aprovação.
- Ações na O.S. por perfil: registrar e corrigir atendimento (PDF assinado obrigatório, justificativa após o prazo), desfazer atendimento (sempre com justificativa), stand by e retomar, revisão sugerida pelo técnico, edição e cancelamento pela gerência (motivos da lista).
- Histórico de cada O.S. com nome e perfil de quem fez; eventos internos não aparecem para a empresa.
- Visão geral: O.S. geradas hoje, aguardando aprovação, em revisão e em stand by. O.S. em revisão saem das contagens.
- Abas Aprovações, Nova O.S., Empresas (área e e-mail de aviso, avisos enviados) e Modelo da O.S. (listas, regras, campos adicionais, pré-visualização e histórico de versões).
- Auditoria: seção Base de entidades (O.S. diferente da base com correção pela gerência, entidade removida, escola sem INEP, INEP repetido ou fora do padrão, campos vazios, O.S. sem vínculo, mudanças da última importação).
- PDF da O.S. assinada no armazenamento do Supabase (pasta privada), aberto por link temporário.
- Avisos por e-mail às empresas pela conta gerenciagmap@gmail.com (`apps-script/Emails.gs`).
- Importação diária da planilha ENTIDADES (`apps-script/Entidades.gs`), com a coluna ID SISTEMA.
- Avisos em destaque listando o que falta preencher; ações da O.S. em ícones com descrição.

### Alterado
- Status: Pendente e Em andamento viram Emitida; Problema vira Stand by.
- Sincronização com a planilha: na fase planilha, espelha a planilha como antes (inclusive O.S. novas) e nunca toca nas O.S. emitidas no sistema; as O.S. da planilha ficam só para consulta no sistema. Depois da virada, o banco recusa a sincronização.
- Fase planilha: abas Nova O.S. e Aprovações escondidas e emissão recusada pelo banco; empresas, modelo, usuários, base de entidades e auditoria já funcionam.

### Corrigido
- Botões e confirmações que dependiam do envio nativo de formulário ou de caixas do navegador não funcionavam em páginas protegidas; agora usam janelas próprias.

## [1.1.6] - 2026-11-12

### Adicionado
- Fila de O.S.: barra de seleção com o total de selecionadas, "Ver só as selecionadas", "Imprimir" e "Limpar seleção". A seleção não depende mais da pesquisa: dá para desmarcar sem digitar o texto de novo.
- Aviso "N fora desta lista" quando há O.S. selecionadas que o filtro atual esconde, para evitar imprimir um lote sem perceber.
- No celular, a barra de seleção fica fixa no rodapé da tela.

## [1.1.5] - 2026-11-12

### Adicionado
- Visão geral, "Maiores atrasos em aberto": seletor "Ver por" O.S., Escola, GRE ou Município. Nos agrupamentos, mostra O.S. vencidas, maior atraso e atraso médio; clicar abre a fila já filtrada.

## [1.1.4] - 2026-11-12

### Alterado
- Telas de login, de solicitar acesso e de aviso: logotipo e textos centralizados.

## [1.1.3] - 2026-11-11

### Alterado
- Relatório sintético (Excel e PDF): removidas as colunas "Vencidas" e "A vencer", que quebravam o layout. Colunas: Total, Em aberto, Atendidas, Canceladas e % atendidas no prazo.

## [1.1.2] - 2026-11-11

### Corrigido
- Botão "Sair" não encerrava a sessão quando o servidor de login respondia com erro; agora a sessão do navegador é sempre apagada.
- Navegadores mantinham versões antigas dos arquivos do site em cache; os arquivos agora são carregados com o número da versão (`?v=1.1.2`).

## [1.1.1] - 2026-11-11

### Corrigido
- Relatório sintético (Excel e PDF): nova coluna "Canceladas", para que Total = Em aberto + Atendidas + Canceladas em todas as linhas.
- Relatório sintético: linha "Não informada" nas tabelas por prioridade e por GRE, para que as linhas sempre somem o total.
- Relatório sintético: nota explicando que Vencidas e A vencer são parte das Em aberto.

## [1.1.0] - 2026-11-11

### Adicionado
- Tela "Solicitar acesso": a pessoa se cadastra e escolhe o perfil pretendido; o acesso fica pendente até a aprovação.
- Aba "Usuários" (só GMAP): aprovar, recusar, bloquear e reativar acessos, com contador de pedidos pendentes e último acesso de cada usuário.
- Registro de todas as decisões sobre acessos (`perfis_log`).
- Migração `002_cadastro_com_aprovacao.sql`.
- Aviso no registro de execução do Apps Script quando uma linha sem número de O.S. deixa de ser enviada ao painel.

### Alterado
- Situação do acesso passa a ser `pendente`, `aprovado`, `recusado` ou `bloqueado`; a coluna `ativo` agora é calculada.

## [1.0.0] - 2026-11-11

### Adicionado
- Painel com abas Visão geral, Fila de O.S. e Auditoria dos dados (só GMAP).
- Login por e-mail e senha, perfis GMAP, diretoria e empresa, com separação por empresa no banco (RLS).
- Relatórios sintético e analítico em Excel e PDF; impressão de O.S. única e em lote.
- Sincronização da aba "Consolidado" com o Supabase ao final da consolidação, só quando todas as empresas são lidas sem erro.
- Histórico de mudanças de status, registro de sincronizações e de acessos.
- Identidade visual do Governo do Piauí (assinatura da SEDUC, Montserrat e cores oficiais).

### Corrigido
- Função `sincronizar_os`: `DELETE` com cláusula `WHERE`, exigida pelo Supabase.

### Segurança
- IDs das planilhas das empresas movidos do código para a propriedade `PLANILHAS_ORIGEM` do Apps Script.
