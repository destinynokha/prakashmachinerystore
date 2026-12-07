-- ===== Supabase Database Setup / Upgrade for Prakash Machinery Store =====
-- Run the WHOLE file in the Supabase SQL Editor (supabase.com/dashboard -> SQL Editor).
-- Safe to run again at any time: it never drops a table or deletes your rows.
-- It DOES replace the security policies on the store's tables with stricter ones.

begin;

create extension if not exists "uuid-ossp";

-- ===== TABLES =====
create table if not exists products (
  id uuid default uuid_generate_v4() primary key,
  name text not null,
  description text,
  category text,
  brand text,
  price numeric,
  mrp numeric,
  images text[] default '{}',
  in_stock boolean default true,
  specifications jsonb default '{}',
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);
alter table products add column if not exists return_policy_days int default 0;
alter table products add column if not exists terms_conditions text default '';
alter table products add column if not exists videos jsonb not null default '[]';
alter table products add column if not exists is_active boolean not null default true;
alter table products add column if not exists rating_avg numeric not null default 0;
alter table products add column if not exists rating_count int not null default 0;

create table if not exists categories (
  id uuid default uuid_generate_v4() primary key,
  name text not null unique,
  icon text default '',
  sort_order int default 0,
  created_at timestamptz default now()
);

create table if not exists orders (
  id uuid default uuid_generate_v4() primary key,
  user_id uuid,
  customer_name text,
  customer_email text,
  items jsonb default '[]',
  total numeric,
  status text default 'new',
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);
alter table orders add column if not exists customer_phone text;
alter table orders add column if not exists address jsonb;
alter table orders add column if not exists note text default '';
alter table orders add column if not exists store_message text default '';

create table if not exists wishlists (
  id uuid default uuid_generate_v4() primary key,
  user_id uuid not null,
  product_id uuid not null references products(id) on delete cascade,
  created_at timestamptz default now(),
  unique(user_id, product_id)
);

create table if not exists leads (
  id uuid default uuid_generate_v4() primary key,
  user_id uuid,
  name text,
  firm_name text,
  phone text,
  address text,
  country text,
  item_enquired text,
  created_at timestamptz default now()
);
alter table leads add column if not exists status text not null default 'new';
alter table leads add column if not exists note text default '';

create table if not exists profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  name text,
  firm_name text,
  phone text,
  country text default 'India',
  gstin text,
  updated_at timestamptz default now()
);

create table if not exists addresses (
  id uuid default uuid_generate_v4() primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  label text default 'Shop',
  name text not null,
  phone text not null,
  line1 text not null,
  city text not null,
  state text,
  pincode text,
  country text default 'India',
  is_default boolean not null default false,
  created_at timestamptz default now()
);

create table if not exists reviews (
  id uuid default uuid_generate_v4() primary key,
  product_id uuid not null references products(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  author_name text,
  rating int not null check (rating between 1 and 5),
  title text default '',
  body text default '',
  hidden boolean not null default false,
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  unique(product_id, user_id)
);

create table if not exists staff (
  email text primary key,
  name text default '',
  created_at timestamptz default now()
);

-- Dashboard settings, e.g. whether video upload to Google Drive is allowed.
create table if not exists settings (
  key text primary key,
  value jsonb not null default '{}',
  updated_at timestamptz default now()
);

create index if not exists orders_user_idx on orders(user_id);
create index if not exists reviews_product_idx on reviews(product_id);
create index if not exists addresses_user_idx on addresses(user_id);

-- ===== WHO IS STAFF =====
-- The owner address below must match PMS.OWNER_EMAIL in js/config.js.
create or replace function is_staff() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(
    lower(auth.jwt() ->> 'email') = 'prakashmachinerystore03@gmail.com'
    or exists (select 1 from staff where lower(email) = lower(auth.jwt() ->> 'email')),
    false);
$$;

-- ===== REPLACE ALL OLD POLICIES ON STORE TABLES =====
do $$
declare p record;
begin
  for p in
    select policyname, tablename from pg_policies
    where schemaname = 'public'
      and tablename in ('products','categories','orders','wishlists','leads','profiles','addresses','reviews','staff','settings')
  loop
    execute format('drop policy %I on public.%I', p.policyname, p.tablename);
  end loop;
end $$;

alter table products   enable row level security;
alter table categories enable row level security;
alter table orders     enable row level security;
alter table wishlists  enable row level security;
alter table leads      enable row level security;
alter table profiles   enable row level security;
alter table addresses  enable row level security;
alter table reviews    enable row level security;
alter table staff      enable row level security;
alter table settings   enable row level security;

create policy "products read"  on products for select using (is_active or is_staff());
create policy "products staff" on products for all using (is_staff()) with check (is_staff());

create policy "categories read"  on categories for select using (true);
create policy "categories staff" on categories for all using (is_staff()) with check (is_staff());

create policy "orders read"   on orders for select using (auth.uid() = user_id or is_staff());
create policy "orders insert" on orders for insert with check (auth.uid() = user_id or is_staff());
create policy "orders customer edit" on orders for update
  using (auth.uid() = user_id and status = 'new')
  with check (auth.uid() = user_id and status in ('new','cancelled'));
create policy "orders staff update" on orders for update using (is_staff()) with check (is_staff());
create policy "orders staff delete" on orders for delete using (is_staff());

create policy "wishlists own" on wishlists for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "leads capture" on leads for insert with check (user_id is null or user_id = auth.uid());
create policy "leads staff"   on leads for all using (is_staff()) with check (is_staff());

create policy "profiles own"        on profiles for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "profiles staff read" on profiles for select using (is_staff());

create policy "addresses own"        on addresses for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "addresses staff read" on addresses for select using (is_staff());

create policy "reviews read"   on reviews for select using (not hidden or auth.uid() = user_id or is_staff());
create policy "reviews insert" on reviews for insert with check (auth.uid() = user_id);
create policy "reviews update" on reviews for update using (auth.uid() = user_id or is_staff()) with check (auth.uid() = user_id or is_staff());
create policy "reviews delete" on reviews for delete using (auth.uid() = user_id or is_staff());

create policy "staff manage" on staff for all using (is_staff()) with check (is_staff());
create policy "settings staff" on settings for all using (is_staff()) with check (is_staff());

-- ===== ORDER GUARD: customers cannot set their own prices or status =====
create or replace function guard_order() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  item jsonb; prod products%rowtype; old_price jsonb;
  clean jsonb := '[]'; sum_total numeric := 0; q int; price numeric;
begin
  new.updated_at := now();
  -- Staff, and the SQL editor / service role (no JWT user), may change anything.
  if auth.uid() is null or is_staff() then return new; end if;

  if tg_op = 'INSERT' then
    new.status := 'new';
    new.user_id := auth.uid();
    new.customer_email := auth.jwt() ->> 'email';
    new.store_message := '';
    new.created_at := now();
  else
    new.user_id := old.user_id;
    new.customer_email := old.customer_email;
    new.store_message := old.store_message;
    new.created_at := old.created_at;
    if new.status = 'cancelled' then
      new.items := old.items; new.total := old.total; return new;
    end if;
  end if;

  for item in select * from jsonb_array_elements(coalesce(new.items, '[]'::jsonb)) loop
    q := greatest(1, least(9999, coalesce((item ->> 'qty')::int, 1)));
    old_price := null;
    if tg_op = 'UPDATE' then
      select e into old_price from jsonb_array_elements(old.items) e
        where e ->> 'productId' = item ->> 'productId' limit 1;
    end if;
    if old_price is not null then
      price := (old_price ->> 'price')::numeric;
      clean := clean || jsonb_build_array(old_price || jsonb_build_object('qty', q));
    elsif tg_op = 'INSERT' then
      select * into prod from products where id::text = item ->> 'productId' and is_active;
      if not found then raise exception 'Product is no longer available'; end if;
      price := prod.price;
      clean := clean || jsonb_build_array(jsonb_build_object(
        'productId', prod.id, 'name', prod.name, 'price', prod.price,
        'image', coalesce(prod.images[1], ''), 'qty', q));
    else
      raise exception 'Items cannot be added to an existing order';
    end if;
    sum_total := sum_total + coalesce(price, 0) * q;
  end loop;

  if jsonb_array_length(clean) = 0 then raise exception 'An order needs at least one item'; end if;
  new.items := clean;
  new.total := nullif(sum_total, 0);
  return new;
end $$;

drop trigger if exists orders_guard on orders;
create trigger orders_guard before insert or update on orders for each row execute function guard_order();

-- ===== REVIEWS: guard moderation flag, keep product rating up to date =====
create or replace function guard_review() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.updated_at := now();
  if auth.uid() is null or is_staff() then return new; end if;
  if tg_op = 'INSERT' then new.hidden := false;
  else new.hidden := old.hidden; new.user_id := old.user_id; new.product_id := old.product_id;
  end if;
  return new;
end $$;

drop trigger if exists reviews_guard on reviews;
create trigger reviews_guard before insert or update on reviews for each row execute function guard_review();

create or replace function refresh_rating() returns trigger
language plpgsql security definer set search_path = public as $$
declare pid uuid;
begin
  if tg_op = 'DELETE' then pid := old.product_id; else pid := new.product_id; end if;
  update products set
    rating_avg = coalesce((select round(avg(rating), 1) from reviews where product_id = pid and not hidden), 0),
    rating_count = (select count(*) from reviews where product_id = pid and not hidden)
  where id = pid;
  return null;
end $$;

drop trigger if exists reviews_rating on reviews;
create trigger reviews_rating after insert or update or delete on reviews for each row execute function refresh_rating();

-- Renaming a category moves its products with it.
create or replace function rename_category() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.name is distinct from old.name then
    update products set category = new.name where category = old.name;
  end if;
  return new;
end $$;

drop trigger if exists categories_rename on categories;
create trigger categories_rename after update on categories for each row execute function rename_category();

-- ===== DEFAULT CATEGORIES (only into an empty table) =====
insert into categories (name, sort_order)
select * from (values
  ('INGCO Tools', 1), ('Welding Machines', 2), ('Cutting Wheels', 3),
  ('Angle Grinders', 4), ('Power Tools', 5), ('Machinery Equipment', 6)) v(name, sort_order)
where not exists (select 1 from categories);

-- ===== IMAGE STORAGE: public read, staff write =====
insert into storage.buckets (id, name, public) values ('product-images', 'product-images', true)
on conflict (id) do nothing;

drop policy if exists "pms images read" on storage.objects;
create policy "pms images read" on storage.objects for select using (bucket_id = 'product-images');
drop policy if exists "pms images staff" on storage.objects;
create policy "pms images staff" on storage.objects for all
  using (bucket_id = 'product-images' and public.is_staff())
  with check (bucket_id = 'product-images' and public.is_staff());
-- "restrictive" policies also override any older, looser policy made in the dashboard.
drop policy if exists "pms images only staff insert" on storage.objects;
create policy "pms images only staff insert" on storage.objects as restrictive for insert
  with check (bucket_id <> 'product-images' or public.is_staff());
drop policy if exists "pms images only staff update" on storage.objects;
create policy "pms images only staff update" on storage.objects as restrictive for update
  using (bucket_id <> 'product-images' or public.is_staff());
drop policy if exists "pms images only staff delete" on storage.objects;
create policy "pms images only staff delete" on storage.objects as restrictive for delete
  using (bucket_id <> 'product-images' or public.is_staff());

commit;
