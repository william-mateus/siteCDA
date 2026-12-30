-- ============================================================================
-- AcordeVault - Schema de Perfis e Controle de Acesso (Supabase)
-- Aplicado como migration no projeto Supabase.
-- ============================================================================

create schema if not exists private;

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null unique,
  full_name text not null default '',
  role text not null default 'user' check (role in ('admin', 'user')),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Indice para checagens rapidas de admin
create index if not exists profiles_role_active_idx
  on public.profiles (role, is_active)
  where role = 'admin' and is_active = true;

-- Atualiza automaticamente updated_at (em schema privado, nao exposto na API)
create or replace function private.handle_profiles_updated_at()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists set_profiles_updated_at on public.profiles;
create trigger set_profiles_updated_at
  before update on public.profiles
  for each row execute function private.handle_profiles_updated_at();

-- Cria perfil automaticamente ao adicionar um usuario em auth.users.
-- Por seguranca, sempre inicia como 'user' (promocao a admin somente via SQL ou Edge Function server-side).
create or replace function private.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, email, full_name, role, is_active)
  values (
    new.id,
    coalesce(new.email, ''),
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    'user',
    true
  )
  on conflict (id) do update
    set email = excluded.email;
  return new;
end;
$$;

revoke all on function private.handle_new_auth_user() from public, anon, authenticated;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_auth_user();

-- Helper em schema privado (fora da API publica) para checar admin sem recursao em RLS
create or replace function private.is_admin()
returns boolean
language sql
security definer
stable
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles
    where id = (select auth.uid())
      and role = 'admin'
      and is_active = true
  );
$$;

grant usage on schema private to authenticated;
revoke all on function private.is_admin() from public, anon;
grant execute on function private.is_admin() to authenticated;

-- Exposicao controlada na Data API: sem acesso para anon
revoke all on public.profiles from anon;
grant select, insert, update, delete on public.profiles to authenticated;

-- Habilita Row Level Security
alter table public.profiles enable row level security;

-- Remove policies antigas (idempotente)
drop policy if exists "profiles_select_own" on public.profiles;
drop policy if exists "profiles_select_admin" on public.profiles;
drop policy if exists "profiles_insert_admin" on public.profiles;
drop policy if exists "profiles_update_admin" on public.profiles;
drop policy if exists "profiles_delete_admin" on public.profiles;

-- Usuarios autenticados leem apenas o proprio perfil (ou admins ativos leem todos)
create policy "profiles_select_own_or_admin"
  on public.profiles
  for select
  to authenticated
  using ((select auth.uid()) = id or (select private.is_admin()));

-- Apenas admins ativos podem criar, alterar ou excluir perfis
create policy "profiles_insert_admin"
  on public.profiles
  for insert
  to authenticated
  with check ((select private.is_admin()));

create policy "profiles_update_admin"
  on public.profiles
  for update
  to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));

create policy "profiles_delete_admin"
  on public.profiles
  for delete
  to authenticated
  using ((select private.is_admin()));
