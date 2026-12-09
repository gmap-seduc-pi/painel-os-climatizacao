-- =====================================================================
-- 019 · Ciência da empresa: quando a empresa abriu a O.S. pela primeira vez
--
-- Na primeira vez que alguém da empresa abre o detalhe de uma O.S. dela, o
-- sistema guarda a data e o nome de quem abriu. Serve para:
--   * a empresa ver em destaque as O.S. novas, que ninguém da empresa abriu;
--   * a GMAP ver, no detalhe da O.S., quando a empresa tomou ciência.
--
-- Vale só para as O.S. emitidas a partir da data desta migração (vista_desde),
-- para não marcar como "novas" as O.S. antigas. O registro é feito uma vez e
-- não muda depois. Não gera evento no histórico, para não contar como
-- movimentação no Feed.
--
-- Só acrescenta colunas e uma função. Não altera dados nem funções existentes.
-- Rodar uma vez no SQL Editor do Supabase. Pode rodar de novo.
-- =====================================================================

alter table public.os add column if not exists vista_empresa_em timestamptz;
alter table public.os add column if not exists vista_empresa_nome text;

-- a partir de quando o registro vale (a data em que esta migração rodou)
alter table public.sistema_config add column if not exists vista_desde date;
update public.sistema_config set vista_desde = (now() at time zone 'America/Sao_Paulo')::date
 where id = 1 and vista_desde is null;

-- registra a primeira abertura pela empresa; para os demais perfis, não faz nada
create or replace function public.os_marcar_vista(p_id bigint)
returns timestamptz language plpgsql security definer set search_path = public as $$
declare a public.perfis := public._ator(); o public.os;
        v_desde date := (select vista_desde from public.sistema_config where id = 1);
begin
  if a.perfil <> 'empresa' then return null; end if;
  select * into o from public.os where id = p_id;
  if o.id is null or o.empresa is distinct from a.empresa then return null; end if;
  if o.vista_empresa_em is not null then return o.vista_empresa_em; end if;
  if v_desde is null or o.criada_em is null or o.criada_em < v_desde then return null; end if;
  if o.status not in ('Emitida', 'Stand by', 'Atendida', 'Cancelada') then return null; end if;
  update public.os set vista_empresa_em = now(), vista_empresa_nome = coalesce(a.nome, a.email)
   where id = p_id and vista_empresa_em is null;
  return now();
end $$;

revoke all on function public.os_marcar_vista(bigint) from public, anon;
grant execute on function public.os_marcar_vista(bigint) to authenticated;
