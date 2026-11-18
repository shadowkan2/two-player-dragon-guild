create table public.guild_saves (
  id text primary key,
  state jsonb not null,
  revision integer not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

grant all on public.guild_saves to service_role;

alter table public.guild_saves enable row level security;
-- Sem políticas de propósito: o acesso acontece só pelas funções abaixo, que exigem o código secreto.

create or replace function public.guild_load(_key text)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  r public.guild_saves;
begin
  if _key is null or length(_key) < 20 or length(_key) > 100 then
    raise exception 'Código da guilda inválido.';
  end if;
  select * into r from public.guild_saves where id = _key;
  if not found then
    return null;
  end if;
  return jsonb_build_object('state', r.state, 'revision', r.revision);
end;
$$;

create or replace function public.guild_save(_key text, _state jsonb, _expected integer)
returns integer
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  _rev integer;
begin
  if _key is null or length(_key) < 20 or length(_key) > 100 then
    raise exception 'Código da guilda inválido.';
  end if;
  if _state is null or jsonb_typeof(_state) <> 'object' then
    raise exception 'Dados da guilda inválidos.';
  end if;
  if pg_column_size(_state) > 2000000 then
    raise exception 'Dados da guilda grandes demais.';
  end if;

  if _expected = 0 then
    insert into public.guild_saves (id, state, revision) values (_key, _state, 1)
    on conflict (id) do nothing;
    if found then
      return 1;
    end if;
    return -1;
  end if;

  update public.guild_saves
     set state = _state, revision = revision + 1, updated_at = now()
   where id = _key and revision = _expected
  returning revision into _rev;

  return coalesce(_rev, -1);
end;
$$;

revoke all on function public.guild_load(text) from public;
revoke all on function public.guild_save(text, jsonb, integer) from public;
grant execute on function public.guild_load(text) to anon, authenticated, service_role;
grant execute on function public.guild_save(text, jsonb, integer) to anon, authenticated, service_role;