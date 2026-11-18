alter function public.guild_load(text) security invoker;
alter function public.guild_save(text, jsonb, integer) security invoker;

grant select, insert, update on public.guild_saves to anon, authenticated;

create policy "Read the guild whose key is sent"
  on public.guild_saves for select
  to anon, authenticated
  using (id = coalesce(current_setting('request.headers', true)::json ->> 'x-guild-key', ''));

create policy "Create the guild whose key is sent"
  on public.guild_saves for insert
  to anon, authenticated
  with check (
    length(id) between 20 and 100
    and id = coalesce(current_setting('request.headers', true)::json ->> 'x-guild-key', '')
  );

create policy "Update the guild whose key is sent"
  on public.guild_saves for update
  to anon, authenticated
  using (id = coalesce(current_setting('request.headers', true)::json ->> 'x-guild-key', ''))
  with check (id = coalesce(current_setting('request.headers', true)::json ->> 'x-guild-key', ''));