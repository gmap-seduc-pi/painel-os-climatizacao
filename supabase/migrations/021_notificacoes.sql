-- =====================================================================
-- 021 · Notificações (sino)
--
-- A gerência (perfil GMAP) envia mensagens para dentro do sistema:
--   * para todos, para um perfil inteiro (gerência, técnicos, Consultivo ou
--     empresas), para os usuários de uma empresa ou para um usuário específico;
--   * "importante": além do sino, abre uma janela ao entrar, que a pessoa
--     fecha com "Li";
--   * data opcional em que a mensagem deixa de aparecer;
--   * quem envia vê quem já leu ("lida por X de Y") e pode encerrar a mensagem.
--
-- Os destinatários são os usuários aprovados no momento da leitura (quem for
-- aprovado depois também passa a ver as mensagens "para todos" ou do perfil).
-- Tudo passa por funções; as tabelas não são lidas nem alteradas direto.
--
-- Só acrescenta duas tabelas e funções novas. Não altera dados nem funções
-- existentes. Rodar uma vez no SQL Editor do Supabase. Pode rodar de novo.
-- =====================================================================

create table if not exists public.avisos (
  id           bigint generated always as identity primary key,
  criado_em    timestamptz not null default now(),
  autor        uuid not null,
  autor_nome   text not null,
  titulo       text not null check (length(titulo) between 3 and 80),
  texto        text not null check (length(texto) between 3 and 1000),
  alvo_tipo    text not null,
  alvo_perfil  text check (alvo_perfil in ('gmap', 'tecnico', 'consultivo', 'empresa')),
  alvo_empresa text,
  alvo_usuario uuid,
  importante   boolean not null default false,
  expira_em    date,
  encerrado_em timestamptz
);
-- destino: todos, um perfil, os usuários de uma empresa ou um usuário (refeito aqui para poder rodar de novo)
alter table public.avisos add column if not exists alvo_empresa text;
alter table public.avisos drop constraint if exists avisos_alvo_tipo_check;
alter table public.avisos drop constraint if exists avisos_alvo_ok;
alter table public.avisos add constraint avisos_alvo_ok check (
  (alvo_tipo = 'todos'   and alvo_perfil is null and alvo_empresa is null and alvo_usuario is null) or
  (alvo_tipo = 'perfil'  and alvo_perfil is not null and alvo_empresa is null and alvo_usuario is null) or
  (alvo_tipo = 'empresa' and alvo_empresa is not null and alvo_perfil is null and alvo_usuario is null) or
  (alvo_tipo = 'usuario' and alvo_usuario is not null and alvo_perfil is null and alvo_empresa is null));
create table if not exists public.avisos_leituras (
  aviso_id bigint not null references public.avisos(id) on delete cascade,
  user_id  uuid not null,
  lido_em  timestamptz not null default now(),
  primary key (aviso_id, user_id)
);
alter table public.avisos enable row level security;
alter table public.avisos_leituras enable row level security;
revoke all on public.avisos, public.avisos_leituras from public, anon, authenticated;

-- a mensagem é para esta pessoa? (aprovada, dentro do alvo)
create or replace function public._aviso_para(av public.avisos, p public.perfis)
returns boolean language sql stable set search_path = public as $$
  select p.situacao = 'aprovado' and p.ativo
     and (av.alvo_tipo = 'todos'
       or (av.alvo_tipo = 'perfil' and av.alvo_perfil = p.perfil)
       or (av.alvo_tipo = 'empresa' and p.perfil = 'empresa' and p.empresa = av.alvo_empresa)
       or (av.alvo_tipo = 'usuario' and av.alvo_usuario = p.user_id))
$$;
-- a mensagem ainda aparece? (não encerrada e não expirada)
create or replace function public._aviso_vivo(av public.avisos)
returns boolean language sql stable set search_path = public as $$
  select av.encerrado_em is null and (av.expira_em is null or av.expira_em >= (now() at time zone 'America/Sao_Paulo')::date)
$$;

-- enviar (toda a gerência)
drop function if exists public.aviso_enviar(text, text, text, text, uuid, boolean, date);
create or replace function public.aviso_enviar(p_titulo text, p_texto text, p_alvo_tipo text, p_alvo_perfil text, p_alvo_empresa text,
                                               p_alvo_usuario uuid, p_importante boolean, p_expira date)
returns bigint language plpgsql security definer set search_path = public as $$
declare a public.perfis := public._ator(); v_id bigint; v_t text := trim(coalesce(p_titulo, '')); v_x text := trim(coalesce(p_texto, ''));
        v_hoje date := (now() at time zone 'America/Sao_Paulo')::date;
begin
  if a.perfil <> 'gmap' then raise exception 'Somente a gerência envia notificações.'; end if;
  if length(v_t) < 3 or length(v_t) > 80 then raise exception 'O título deve ter de 3 a 80 caracteres.'; end if;
  if length(v_x) < 3 or length(v_x) > 1000 then raise exception 'A mensagem deve ter de 3 a 1000 caracteres.'; end if;
  if coalesce(p_alvo_tipo, '') not in ('todos', 'perfil', 'empresa', 'usuario') then raise exception 'Escolha para quem é a notificação.'; end if;
  if p_alvo_tipo = 'empresa' and not exists (select 1 from public.empresas where nome = p_alvo_empresa) then raise exception 'Escolha a empresa.'; end if;
  if p_alvo_tipo = 'perfil' and coalesce(p_alvo_perfil, '') not in ('gmap', 'tecnico', 'consultivo', 'empresa') then raise exception 'Escolha o perfil.'; end if;
  if p_alvo_tipo = 'usuario' and not exists (select 1 from public.perfis where user_id = p_alvo_usuario and situacao = 'aprovado' and ativo) then
    raise exception 'Escolha um usuário ativo.'; end if;
  if p_expira is not null and (p_expira < v_hoje or p_expira > v_hoje + 365) then raise exception 'A data final deve ser de hoje até um ano.'; end if;
  insert into public.avisos (autor, autor_nome, titulo, texto, alvo_tipo, alvo_perfil, alvo_empresa, alvo_usuario, importante, expira_em)
  values (a.user_id, coalesce(a.nome, a.email), v_t, v_x, p_alvo_tipo,
          case when p_alvo_tipo = 'perfil' then p_alvo_perfil end, case when p_alvo_tipo = 'empresa' then p_alvo_empresa end,
          case when p_alvo_tipo = 'usuario' then p_alvo_usuario end,
          coalesce(p_importante, false), p_expira)
  returning id into v_id;
  insert into public.avisos_leituras (aviso_id, user_id) values (v_id, a.user_id) on conflict do nothing;   -- quem envia já leu
  return v_id;
end $$;

-- minhas notificações (as que ainda aparecem)
create or replace function public.avisos_meus()
returns table (id bigint, criado_em timestamptz, autor_nome text, titulo text, texto text, importante boolean, expira_em date, lido_em timestamptz)
language plpgsql stable security definer set search_path = public as $$
declare a public.perfis := public._ator();
begin
  return query
    select av.id, av.criado_em, av.autor_nome, av.titulo, av.texto, av.importante, av.expira_em, l.lido_em
      from public.avisos av
      left join public.avisos_leituras l on l.aviso_id = av.id and l.user_id = a.user_id
     where public._aviso_vivo(av) and public._aviso_para(av, a)
     order by av.criado_em desc
     limit 100;
end $$;

-- marcar como lida
create or replace function public.aviso_ler(p_id bigint)
returns void language plpgsql security definer set search_path = public as $$
declare a public.perfis := public._ator(); av public.avisos;
begin
  select * into av from public.avisos where id = p_id;
  if av.id is null or not public._aviso_para(av, a) then return; end if;
  insert into public.avisos_leituras (aviso_id, user_id) values (p_id, a.user_id) on conflict do nothing;
end $$;

-- enviadas, com a contagem de leitura (gerência)
create or replace function public.avisos_enviados()
returns table (id bigint, criado_em timestamptz, autor_nome text, titulo text, texto text, alvo_tipo text, alvo_perfil text,
               alvo_nome text, importante boolean, expira_em date, encerrado_em timestamptz, ativo boolean, destinatarios int, lidos int)
language plpgsql stable security definer set search_path = public as $$
declare a public.perfis := public._ator();
begin
  if a.perfil <> 'gmap' then raise exception 'Somente a gerência acompanha as notificações.'; end if;
  return query
    select av.id, av.criado_em, av.autor_nome, av.titulo, av.texto, av.alvo_tipo, av.alvo_perfil,
           case when av.alvo_tipo = 'empresa' then av.alvo_empresa
                else (select coalesce(p.nome, p.email) from public.perfis p where p.user_id = av.alvo_usuario) end,
           av.importante, av.expira_em, av.encerrado_em, public._aviso_vivo(av),
           (select count(*)::int from public.perfis p where public._aviso_para(av, p) and p.user_id <> av.autor),
           (select count(*)::int from public.perfis p join public.avisos_leituras l on l.aviso_id = av.id and l.user_id = p.user_id
             where public._aviso_para(av, p) and p.user_id <> av.autor)
      from public.avisos av
     order by av.criado_em desc
     limit 200;
end $$;

-- quem leu e quem não leu uma notificação (gerência)
create or replace function public.aviso_leituras(p_id bigint)
returns table (nome text, perfil text, empresa text, lido_em timestamptz)
language plpgsql stable security definer set search_path = public as $$
declare a public.perfis := public._ator(); av public.avisos;
begin
  if a.perfil <> 'gmap' then raise exception 'Somente a gerência acompanha as notificações.'; end if;
  select * into av from public.avisos where id = p_id;
  if av.id is null then raise exception 'Notificação não encontrada.'; end if;
  return query
    select coalesce(p.nome, p.email), p.perfil, p.empresa, l.lido_em
      from public.perfis p left join public.avisos_leituras l on l.aviso_id = av.id and l.user_id = p.user_id
     where public._aviso_para(av, p) and p.user_id <> av.autor
     order by l.lido_em nulls first, coalesce(p.nome, p.email);
end $$;

-- encerrar (some do sino de todos; continua na lista de enviadas)
create or replace function public.aviso_encerrar(p_id bigint)
returns void language plpgsql security definer set search_path = public as $$
declare a public.perfis := public._ator();
begin
  if a.perfil <> 'gmap' then raise exception 'Somente a gerência encerra notificações.'; end if;
  update public.avisos set encerrado_em = now() where id = p_id and encerrado_em is null;
end $$;

revoke all on function public._aviso_para(public.avisos, public.perfis), public._aviso_vivo(public.avisos) from public, anon, authenticated;
revoke all on function public.aviso_enviar(text, text, text, text, text, uuid, boolean, date), public.avisos_meus(), public.aviso_ler(bigint),
  public.avisos_enviados(), public.aviso_leituras(bigint), public.aviso_encerrar(bigint) from public, anon;
grant execute on function public.aviso_enviar(text, text, text, text, text, uuid, boolean, date), public.avisos_meus(), public.aviso_ler(bigint),
  public.avisos_enviados(), public.aviso_leituras(bigint), public.aviso_encerrar(bigint) to authenticated;
