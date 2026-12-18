# Testes e demonstração do Painel de O.S.

Esta pasta **não vai para o site** (o GitHub Pages publica só `docs/`). Ela guarda tudo o que é preciso para
testar cada versão e gerar a demonstração, para que nada dependa de um computador ou ambiente específico.

Só há **dados fictícios** aqui (escolas "Escola Estadual Modelo 001", INEP 2299xxxx, usuários `@demo`).
Nenhuma chave, ID de planilha ou dado real entra nesta pasta: o repositório é público.

## Como funciona

- O banco dos testes e da demo é montado com **as mesmas migrações** de `supabase/migrations`, num PostgreSQL
  de verdade (PGlite, que roda no Node e no navegador). Regras de acesso (RLS) e funções são as de produção.
- `banco/supabase_stub.sql` simula só o mínimo do Supabase que as migrações usam: papéis (`anon`,
  `authenticated`, `service_role`), `auth.users`, `auth.uid()` e o armazenamento de arquivos.
- `demo/supabase_demo.js` substitui o `supabase-js` na demonstração: traduz `from()`, `rpc()`, login e
  armazenamento para SQL, executando como o usuário logado (como o PostgREST faz).
- `demo/semente.mjs` gera os dados fictícios, com datas relativas ao dia de referência.

## Comandos

```bash
cd testes
npm install                         # uma vez (PGlite, Chart.js, SheetJS e Playwright)
bash rodar.sh                       # todos os testes; DATA_REF=2026-12-14 bash rodar.sh fixa a data
node demo/montar_demo.mjs           # só gera a demo em testes/saida/
node banco/permissoes.mjs           # só os testes de banco
node e2e/fila.js saida/Demonstracao_Painel_OS_vX.html   # um teste de tela
bash banco/montar.sh                # opcional: PostgreSQL 16 local com as migrações (porta 5499), para usar com psql
```

Os testes de tela usam o Chrome instalado (`/usr/bin/google-chrome`, ou a variável `CHROME`). As bibliotecas que a
demo busca na internet são servidas da pasta `node_modules`, então os testes rodam sem internet.

## Usuários da demonstração (senha `demo123456`)

| E-mail | Perfil |
|---|---|
| gmap@demo | Gerência, administradora |
| gerencia@demo | Gerência (sem marca de administrador) |
| tecnico@demo, tecnico2@demo | Técnico GMAP |
| diretoria@demo | Consultivo (fiscal da Classe A) |
| classea@demo | Empresa Classe A |
| concretizar@demo | Empresa Concretizar |
| pendente@demo | Pedido de acesso pendente |

## O que está coberto

| Arquivo | O que verifica |
|---|---|
| `banco/permissoes.mjs` | Quem lê o quê (RLS) por perfil; escrita direta bloqueada; funções restritas; fluxo da O.S. (ciência, em atendimento, atendimento, cancelar e desfazer); aprovação de acesso; notificações; demanda distinta (022) |
| `e2e/fumaca.js` | A demo abre, cada perfil entra e vê a fila, sem erros no console |
| `e2e/fila.js` | Fila de O.S.: colunas, valores conferidos com o banco, ordenação, celular (360 px) |
| `e2e/atendimento_sem_data.js` | O.S. "Atendida" sem data: a empresa informa data e itens pelo Corrigir atendimento; itens seguem a data digitada; regressão do registrar atendimento |
| `e2e/demanda_distinta.js` | Emissão de O.S. parecida com outra em aberto: pergunta, comparação de ambientes, voltar, declaração no detalhe, na Auditoria e para a empresa, celular |
| `e2e/ambiente_restrito.js` | A demo abre em visualizadores restritos (sem IndexedDB e com rede intermediada), como a pré-visualização do app do Claude |

Regra: **toda mudança no site ou no banco vem com o teste correspondente nesta pasta, no mesmo PR.**
