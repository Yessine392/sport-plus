-- Copie en ligne des données FORGE : une ligne par compte, lisible et modifiable par son seul propriétaire.
create table if not exists public.forge_data (
  user_id uuid primary key references auth.users(id) on delete cascade,
  data jsonb not null,
  updated_at timestamptz not null default now()
);
alter table public.forge_data enable row level security;
create policy "lire ses données" on public.forge_data for select to authenticated using ((select auth.uid()) = user_id);
create policy "créer ses données" on public.forge_data for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "modifier ses données" on public.forge_data for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "effacer ses données" on public.forge_data for delete to authenticated using ((select auth.uid()) = user_id);

-- Suppression du compte par l'utilisateur lui-même (les données partent avec, par cascade).
create or replace function public.forge_delete_me() returns void
language sql security definer set search_path = '' as $$
  delete from auth.users where id = auth.uid();
$$;
revoke execute on function public.forge_delete_me() from public, anon;
grant execute on function public.forge_delete_me() to authenticated;
