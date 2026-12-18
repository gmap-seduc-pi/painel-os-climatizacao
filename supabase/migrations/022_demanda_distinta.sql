-- =====================================================================
-- 022 · Demanda distinta: confirmação ao emitir O.S. parecida com outra em aberto
--
-- Quando já existe O.S. em aberto (Emitida, Stand by ou Aguardando aprovação) na
-- mesma escola/entidade com pelo menos um serviço igual, quem emite precisa declarar
-- por que a nova O.S. é outra demanda. A declaração fica gravada na O.S.
-- (coluna "distinta") e no histórico, para quem consultar ou fiscalizar depois.
--
-- Regras:
--   * vale para solicitar/emitir, reenviar, editar, revisar e importar (todas passam
--     por _validar_os e _aplicar_os, que ganham um "envelope" aqui);
--   * na edição, só pergunta de novo se a escola mudou ou entrou serviço novo;
--   * a declaração precisa citar TODAS as O.S. parecidas em aberto no momento de
--     gravar (evita duas pessoas emitindo ao mesmo tempo sem ver a outra);
--   * motivos: Ambientes diferentes, Nova demanda no mesmo ambiente,
--     Complemento de O.S. anterior, Outro;
--   * "Ambientes diferentes" só vale sem explicação se os ambientes informados
--     não se sobrepõem aos das O.S. parecidas; senão, a explicação é obrigatória;
--     "Outro" sempre exige explicação (10 a 500 caracteres);
--   * O.S. já existentes não mudam (a coluna nasce vazia).
--
-- ATENÇÃO para migrações futuras: _validar_os e _aplicar_os passam a ser envelopes que
-- chamam _validar_os_base e _aplicar_os_base. Para mudar a validação ou o que é gravado,
-- altere as funções "_base"; recriar _validar_os/_aplicar_os sem o envelope desliga esta regra
-- (os testes em testes/banco/permissoes.mjs acusam).
--
-- Rodar uma vez no SQL Editor do Supabase. Pode rodar de novo.
-- =====================================================================
begin;

alter table public.os add column if not exists distinta jsonb;
comment on column public.os.distinta is 'Declaração de demanda distinta feita na emissão (motivo, texto, os_ids, por, por_nome, em).';

-- 1) guarda as funções originais com o sufixo _base (só na primeira vez)
do $$ begin
  if to_regprocedure('public._validar_os_base(jsonb)') is null then
    alter function public._validar_os(jsonb) rename to _validar_os_base;
  end if;
  if to_regprocedure('public._aplicar_os_base(bigint, jsonb)') is null then
    alter function public._aplicar_os(bigint, jsonb) rename to _aplicar_os_base;
  end if;
end $$;

-- 2) ambientes se sobrepõem? (sem ambientes de um dos lados = não dá para afirmar que são diferentes)
create or replace function public._amb_sobrepoe(a jsonb, b jsonb)
returns boolean language sql immutable as $$
  select coalesce(jsonb_array_length(case when jsonb_typeof(a) = 'array' then a else '[]' end), 0) = 0
      or coalesce(jsonb_array_length(case when jsonb_typeof(b) = 'array' then b else '[]' end), 0) = 0
      or exists (
        select 1 from jsonb_array_elements(a) x, jsonb_array_elements(b) y
        where lower(trim(x->>'ambiente')) = lower(trim(y->>'ambiente'))
          and (coalesce(trim(x->>'ident'), '') = '' or coalesce(trim(y->>'ident'), '') = ''
               or lower(trim(x->>'ident')) = lower(trim(y->>'ident'))))
$$;

-- 3) O.S. parecidas em aberto: mesma entidade e pelo menos um serviço em comum
create or replace function public._os_parecidas(p_id bigint, p_entidade text, p_servicos text)
returns setof public.os language sql stable security definer set search_path = public as $$
  select x.* from public.os x
  where x.id is distinct from p_id
    and x.entidade_id = p_entidade
    and x.status in ('Emitida', 'Stand by', 'Aguardando aprovação')
    and exists (select 1 from unnest(string_to_array(coalesce(x.descricao, ''), ',')) s1, unnest(string_to_array(coalesce(p_servicos, ''), ',')) s2
                where trim(s1) <> '' and upper(trim(s1)) = upper(trim(s2)))
  order by x.id
$$;

-- 4) confere a declaração; devolve o que gravar (ou null se não for preciso)
create or replace function public._demanda_distinta(p_id bigint, o public.os, v jsonb)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare a public.perfis; p jsonb := v->'distinta_pedida'; v_ids bigint[]; v_nums text; v_mot text; v_txt text; v_falt bigint[];
        v_sob boolean;
        v_mots text[] := array['Ambientes diferentes', 'Nova demanda no mesmo ambiente', 'Complemento de O.S. anterior', 'Outro'];
begin
  select array_agg(id order by id), string_agg(numero, ', ' order by id) into v_ids, v_nums
    from public._os_parecidas(p_id, v->>'entidade_id', v->>'descricao');
  if v_ids is null then return null; end if;
  -- edição sem mudar a escola e sem serviço novo: mantém o que já estava
  if o.entidade_id is not null and o.entidade_id = v->>'entidade_id'
     and not exists (select 1 from unnest(string_to_array(coalesce(v->>'descricao', ''), ',')) s
                     where trim(s) <> '' and upper(trim(s)) not in (select upper(trim(t)) from unnest(string_to_array(coalesce(o.descricao, ''), ',')) t)) then
    if o.distinta is null or (select bool_and(i = any (array(select jsonb_array_elements_text(o.distinta->'os_ids'))::bigint[])) from unnest(v_ids) i) then
      return null; end if;
  end if;
  if p is null or jsonb_typeof(p) <> 'object' then
    raise exception 'DEMANDA_DISTINTA: Já existe O.S. em aberto nesta escola com o mesmo serviço (%). Confirme que se trata de outra demanda.', v_nums;
  end if;
  select array_agg(i) into v_falt from unnest(v_ids) i
   where not (i = any (array(select jsonb_array_elements_text(coalesce(p->'os_ids', '[]')))::bigint[]));
  if v_falt is not null then
    raise exception 'DEMANDA_DISTINTA: Surgiu outra O.S. parecida em aberto nesta escola (%). Confira de novo antes de emitir.',
      (select string_agg(numero, ', ') from public.os where id = any (v_falt));
  end if;
  v_mot := trim(coalesce(p->>'motivo', ''));
  v_txt := nullif(trim(coalesce(p->>'texto', '')), '');
  if not (v_mot = any (v_mots)) then raise exception 'Escolha por que esta O.S. é outra demanda.'; end if;
  select bool_or(public._amb_sobrepoe(v->'ambientes', x.ambientes)) into v_sob from public._os_parecidas(p_id, v->>'entidade_id', v->>'descricao') x;
  if (v_mot = 'Outro' or (v_mot = 'Ambientes diferentes' and v_sob)) and char_length(coalesce(v_txt, '')) < 10 then
    raise exception '%', case when v_mot = 'Outro' then 'Explique por que esta O.S. é outra demanda (mínimo de 10 caracteres).'
      else 'Os ambientes informados coincidem (ou não foram informados) em uma das O.S. parecidas: explique a diferença (mínimo de 10 caracteres).' end;
  end if;
  if char_length(coalesce(v_txt, '')) > 500 then raise exception 'A explicação deve ter no máximo 500 caracteres.'; end if;
  select * into a from public.perfis where user_id = auth.uid();
  return jsonb_build_object('motivo', v_mot, 'texto', v_txt, 'os_ids', to_jsonb(v_ids), 'ambientes_distintos', not v_sob,
    'por', auth.uid(), 'por_nome', coalesce(a.nome, a.email), 'em', now());
end $$;

-- 5) envelopes: levam a declaração do formulário até a gravação
create or replace function public._validar_os(d jsonb)
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  return public._validar_os_base(d) || case when d ? 'distinta' and jsonb_typeof(d->'distinta') = 'object'
    then jsonb_build_object('distinta_pedida', d->'distinta') else '{}'::jsonb end;
end $$;

create or replace function public._aplicar_os(p_id bigint, v jsonb)
returns void language plpgsql security definer set search_path = public as $$
declare o public.os; v_d jsonb;
begin
  select * into o from public.os where id = p_id;
  v_d := public._demanda_distinta(p_id, o, v);
  perform public._aplicar_os_base(p_id, v - 'distinta_pedida');
  if v_d is not null then
    update public.os set distinta = v_d where id = p_id;
    perform public._evento(p_id, 'declarou demanda distinta',
      'Outra demanda em relação à(s) O.S. ' || (select string_agg(numero, ', ' order by id) from public.os where id in (select jsonb_array_elements_text(v_d->'os_ids')::bigint))
      || ': ' || (v_d->>'motivo') || coalesce(' (' || (v_d->>'texto') || ')', ''), true);
  end if;
end $$;

revoke all on function public._validar_os(jsonb), public._aplicar_os(bigint, jsonb), public._demanda_distinta(bigint, public.os, jsonb),
  public._os_parecidas(bigint, text, text), public._amb_sobrepoe(jsonb, jsonb) from public, anon, authenticated;

commit;
