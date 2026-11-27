-- =====================================================================
-- ALMOXARIFADO TG 02-076 — BANCO DE DADOS + AUTENTICAÇÃO
-- Cole TUDO no Supabase: SQL Editor → New query → Run.
-- Pode ser executado mais de uma vez (é idempotente) e NÃO apaga dados
-- que já existam nas tabelas itens, historico, categorias e locais.
-- =====================================================================


-- ---------------------------------------------------------------------
-- 1) TABELAS DO ALMOXARIFADO (criadas só se ainda não existirem)
-- ---------------------------------------------------------------------
create table if not exists public.categorias (
  nome text primary key
);

create table if not exists public.locais (
  nome text primary key
);

create table if not exists public.itens (
  id         bigint generated always as identity primary key,
  nome       text    not null,
  categoria  text    not null,
  local      text    not null,
  quantidade integer not null default 0 check (quantidade >= 0),
  minimo     integer not null default 0 check (minimo >= 0)
);

create table if not exists public.historico (
  id             bigint generated always as identity primary key,
  data           timestamptz not null default now(),
  item_id        bigint references public.itens(id) on delete set null,
  codigo_item    text,
  nome_item      text,
  categoria_item text,
  tipo           text not null check (tipo in ('entrada', 'saida')),
  quantidade     integer not null check (quantidade > 0),
  responsavel    text not null,
  observacao     text
);

create index if not exists historico_data_idx    on public.historico (data desc);
create index if not exists historico_item_id_idx on public.historico (item_id);


-- ---------------------------------------------------------------------
-- 2) PERFIS DE USUÁRIO (nome + papel), ligados ao Supabase Auth
--    papel: 'admin'  = cadastra/edita/remove itens, categorias e locais
--           'usuario'= consulta e registra movimentações
-- ---------------------------------------------------------------------
create table if not exists public.profiles (
  id         uuid primary key references auth.users(id) on delete cascade,
  nome       text not null,
  email      text,
  papel      text not null default 'usuario' check (papel in ('admin', 'usuario')),
  criado_em  timestamptz not null default now()
);

-- Cria o perfil automaticamente quando alguém se cadastra.
-- O PRIMEIRO usuário cadastrado vira administrador; os demais são 'usuario'.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_papel text := 'usuario';
begin
  if not exists (select 1 from public.profiles) then
    v_papel := 'admin';
  end if;

  insert into public.profiles (id, nome, email, papel)
  values (
    new.id,
    coalesce(nullif(trim(new.raw_user_meta_data ->> 'nome'), ''), split_part(new.email, '@', 1)),
    new.email,
    v_papel
  );
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Contas que já existiam antes deste script ganham perfil (a mais antiga vira admin).
insert into public.profiles (id, nome, email, papel)
select u.id,
       coalesce(nullif(trim(u.raw_user_meta_data ->> 'nome'), ''), split_part(u.email, '@', 1)),
       u.email,
       case when u.id = (select id from auth.users order by created_at limit 1)
                 and not exists (select 1 from public.profiles where papel = 'admin')
            then 'admin' else 'usuario' end
from auth.users u
on conflict (id) do nothing;

-- Função auxiliar usada nas políticas: o usuário logado é admin?
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where id = (select auth.uid()) and papel = 'admin'
  );
$$;


-- ---------------------------------------------------------------------
-- 3) SEGURANÇA (RLS): só usuários logados acessam os dados
-- ---------------------------------------------------------------------
alter table public.profiles   enable row level security;
alter table public.categorias enable row level security;
alter table public.locais     enable row level security;
alter table public.itens      enable row level security;
alter table public.historico  enable row level security;

-- Remove políticas antigas (ex.: acesso público "anon") para começar limpo.
do $$
declare r record;
begin
  for r in
    select schemaname, tablename, policyname
    from pg_policies
    where schemaname = 'public'
      and tablename in ('profiles','categorias','locais','itens','historico')
  loop
    execute format('drop policy %I on %I.%I', r.policyname, r.schemaname, r.tablename);
  end loop;
end $$;

-- Sem login (anon) não há acesso a nada.
revoke all on public.profiles, public.categorias, public.locais, public.itens, public.historico from anon;
grant select, insert, update, delete on public.categorias, public.locais, public.itens to authenticated;
grant select, insert on public.historico to authenticated;
grant select on public.profiles to authenticated;
grant usage, select on all sequences in schema public to authenticated;

-- profiles: cada um vê o próprio perfil; admin vê todos e pode mudar papéis.
create policy "profiles: ver o proprio ou admin ve todos" on public.profiles
  for select to authenticated
  using (id = (select auth.uid()) or public.is_admin());

create policy "profiles: admin altera" on public.profiles
  for update to authenticated
  using (public.is_admin()) with check (public.is_admin());
grant update on public.profiles to authenticated;

-- categorias e locais: todos leem; só admin escreve.
create policy "categorias: ler"   on public.categorias for select to authenticated using (true);
create policy "categorias: admin" on public.categorias for all    to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy "locais: ler"   on public.locais for select to authenticated using (true);
create policy "locais: admin" on public.locais for all    to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- itens: todos leem e atualizam (movimentação altera a quantidade);
-- só admin cria e remove. Usuário comum só pode alterar a quantidade (trigger abaixo).
create policy "itens: ler"          on public.itens for select to authenticated using (true);
create policy "itens: admin insere" on public.itens for insert to authenticated with check (public.is_admin());
create policy "itens: atualizar"    on public.itens for update to authenticated using (true) with check (true);
create policy "itens: admin remove" on public.itens for delete to authenticated using (public.is_admin());

create or replace function public.itens_restringe_update()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() and (
       new.nome      is distinct from old.nome or
       new.categoria is distinct from old.categoria or
       new.local     is distinct from old.local or
       new.minimo    is distinct from old.minimo
     ) then
    raise exception 'Apenas administradores podem editar os dados do item.';
  end if;
  return new;
end;
$$;

drop trigger if exists itens_restringe_update on public.itens;
create trigger itens_restringe_update
  before update on public.itens
  for each row execute function public.itens_restringe_update();

-- historico: todos leem e registram; ninguém edita nem apaga (livro de registro).
create policy "historico: ler"     on public.historico for select to authenticated using (true);
create policy "historico: inserir" on public.historico for insert to authenticated with check (true);


-- ---------------------------------------------------------------------
-- 4) (OPCIONAL) PROMOVER / REBAIXAR ADMINISTRADORES
--    Troque o e-mail e rode separadamente quando precisar.
-- ---------------------------------------------------------------------
-- update public.profiles set papel = 'admin'   where email = 'fulano@email.com';
-- update public.profiles set papel = 'usuario' where email = 'fulano@email.com';
