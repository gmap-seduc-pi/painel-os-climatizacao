-- =====================================================================
-- 018 · Marcação "Em atendimento" (com previsão de atendimento)
--
-- A empresa marca uma O.S. em aberto como "Em atendimento" e informa a previsão
-- de atendimento (obrigatória). O STATUS NÃO MUDA: a O.S. continua "Emitida",
-- então prazo, indicadores, fiscalização e planilha seguem como estão.
--   * só a empresa da O.S. marca, altera a previsão ou desmarca;
--   * a previsão não pode ser anterior a hoje;
--   * marcar, alterar a previsão e desmarcar ficam no histórico da O.S. (e no Feed);
--   * a marcação sai sozinha quando a O.S. deixa de estar em aberto
--     (atendida, cancelada ou com problema).
--
-- Só acrescenta colunas, duas funções e um gatilho novo. Não altera dados nem
-- funções existentes. Rodar uma vez no SQL Editor do Supabase. Pode rodar de novo.
-- =====================================================================

alter table public.os add column if not exists em_atend_desde timestamptz;
alter table public.os add column if not exists em_atend_previsao date;
alter table public.os add column if not exists em_atend_nome text;

-- marcar (ou alterar a previsão)
create or replace function public.os_em_atendimento(p_id bigint, p_previsao date)
returns void language plpgsql security definer set search_path = public as $$
declare a public.perfis := public._ator(); o public.os; v_hoje date := (now() at time zone 'America/Sao_Paulo')::date;
begin
  o := public._os_para_acao(p_id);
  if not (a.perfil = 'empresa' and o.empresa = a.empresa) then raise exception 'Só a empresa da O.S. marca o atendimento.'; end if;
  if o.status <> 'Emitida' then raise exception 'Só uma O.S. em aberto (emitida) pode ser marcada como em atendimento.'; end if;
  if p_previsao is null then raise exception 'Informe a previsão de atendimento.'; end if;
  if p_previsao < v_hoje then raise exception 'A previsão de atendimento não pode ser anterior a hoje.'; end if;
  if p_previsao > v_hoje + 365 then raise exception 'Previsão de atendimento muito distante. Confira a data.'; end if;
  if o.em_atend_desde is not null and o.em_atend_previsao = p_previsao then return; end if;
  update public.os set em_atend_desde = coalesce(o.em_atend_desde, now()), em_atend_previsao = p_previsao, em_atend_nome = coalesce(a.nome, a.email)
   where id = p_id;
  if o.em_atend_desde is null then
    perform public._evento(p_id, 'marcou em atendimento', 'Previsão de atendimento: ' || to_char(p_previsao, 'DD/MM/YYYY')
      || case when o.prazo is not null and p_previsao > o.prazo then ' (depois do prazo, ' || to_char(o.prazo, 'DD/MM/YYYY') || ')' else '' end);
  else
    perform public._evento(p_id, 'alterou a previsão', to_char(o.em_atend_previsao, 'DD/MM/YYYY') || ' → ' || to_char(p_previsao, 'DD/MM/YYYY')
      || case when o.prazo is not null and p_previsao > o.prazo then ' (depois do prazo, ' || to_char(o.prazo, 'DD/MM/YYYY') || ')' else '' end);
  end if;
end $$;

-- desmarcar
create or replace function public.os_sair_atendimento(p_id bigint, p_obs text default null)
returns void language plpgsql security definer set search_path = public as $$
declare a public.perfis := public._ator(); o public.os; v_obs text := nullif(trim(coalesce(p_obs, '')), '');
begin
  o := public._os_para_acao(p_id);
  if not (a.perfil = 'empresa' and o.empresa = a.empresa) then raise exception 'Só a empresa da O.S. desmarca o atendimento.'; end if;
  if o.em_atend_desde is null then return; end if;
  if length(coalesce(v_obs, '')) > 300 then raise exception 'A observação pode ter até 300 caracteres.'; end if;
  update public.os set em_atend_desde = null, em_atend_previsao = null, em_atend_nome = null where id = p_id;
  perform public._evento(p_id, 'desmarcou em atendimento', coalesce(v_obs, 'Sem observação.'));
end $$;

revoke all on function public.os_em_atendimento(bigint, date), public.os_sair_atendimento(bigint, text) from public, anon;
grant execute on function public.os_em_atendimento(bigint, date), public.os_sair_atendimento(bigint, text) to authenticated;

-- a marcação sai sozinha quando a O.S. deixa de estar em aberto
create or replace function public._em_atend_limpar()
returns trigger language plpgsql as $$
begin
  if new.status is distinct from old.status and new.status is distinct from 'Emitida' and new.em_atend_desde is not null then
    new.em_atend_desde := null; new.em_atend_previsao := null; new.em_atend_nome := null;
  end if;
  return new;
end $$;
drop trigger if exists os_em_atend_limpar on public.os;
create trigger os_em_atend_limpar before update of status on public.os for each row execute function public._em_atend_limpar();
