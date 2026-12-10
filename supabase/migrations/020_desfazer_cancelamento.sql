-- =====================================================================
-- 020 · Desfazer o cancelamento de uma O.S.
--
-- Um administrador da GMAP pode desfazer o cancelamento de uma O.S., com
-- justificativa obrigatória, em até 30 dias depois do cancelamento.
--   * a O.S. volta para o status que tinha antes de ser cancelada: "Stand by",
--     se tinha um problema registrado, ou "Emitida";
--   * o motivo do cancelamento é apagado da O.S., mas o evento "cancelou"
--     continua no histórico; entra o evento "desfez o cancelamento";
--   * a empresa é avisada por e-mail;
--   * o prazo não muda (se já passou, a O.S. volta como vencida);
--   * a marcação "em atendimento" e a revisão não voltam sozinhas;
--   * só vale para O.S. canceladas pelo sistema (com o evento "cancelou");
--     as canceladas na planilha geral não têm esse registro.
--
-- Só acrescenta uma função. Não altera dados nem funções existentes.
-- Rodar uma vez no SQL Editor do Supabase. Pode rodar de novo.
-- =====================================================================

create or replace function public.os_desfazer_cancelamento(p_id bigint, p_justificativa text)
returns text language plpgsql security definer set search_path = public as $$
declare a public.perfis := public._ator(); o public.os; v_quando timestamptz; v_status text;
        v_just text := nullif(trim(coalesce(p_justificativa, '')), '');
begin
  if a.perfil <> 'gmap' then raise exception 'Somente a gerência desfaz o cancelamento.'; end if;
  perform public._exige_admin();
  o := public._os_para_acao(p_id);
  if o.status <> 'Cancelada' then raise exception 'Só uma O.S. cancelada pode ter o cancelamento desfeito.'; end if;
  select max(quando) into v_quando from public.os_eventos where os_id = p_id and acao = 'cancelou';
  if v_quando is null then
    raise exception 'Esta O.S. não foi cancelada pelo sistema (não há o registro do cancelamento). Não é possível desfazer por aqui.';
  end if;
  if v_quando < now() - interval '30 days' then
    raise exception 'O cancelamento foi há mais de 30 dias (em %). Não é possível desfazer.', to_char(v_quando at time zone 'America/Sao_Paulo', 'DD/MM/YYYY');
  end if;
  if length(coalesce(v_just, '')) < 10 then raise exception 'Explique por que o cancelamento está sendo desfeito (mínimo de 10 caracteres).'; end if;
  if length(v_just) > 500 then raise exception 'A justificativa pode ter até 500 caracteres.'; end if;

  v_status := case when o.standby_por is not null then 'Stand by' else 'Emitida' end;
  update public.os set status = v_status, motivo_cancelamento = null where id = p_id;
  perform public._evento(p_id, 'desfez o cancelamento', 'Voltou para "' || v_status || '". Justificativa: ' || v_just);
  perform public._email(p_id, o.empresa, 'O.S. ' || o.numero || ' reaberta',
    'O cancelamento desta O.S. foi desfeito pela GMAP. Ela voltou para "' || v_status || '".'
    || coalesce(' Prazo: ' || to_char(o.prazo, 'DD/MM/YYYY') || '.', '') || ' Motivo: ' || v_just);
  return v_status;
end $$;

revoke all on function public.os_desfazer_cancelamento(bigint, text) from public, anon;
grant execute on function public.os_desfazer_cancelamento(bigint, text) to authenticated;
