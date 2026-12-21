-- Separate namespace for routines which need elevated permissions. Only the
-- public RPC wrapper is exposed through the Data API. Do not expose cg_private.
create schema cg_private;
revoke all on schema cg_private from public, anon, authenticated;
grant usage on schema cg_private to anon, authenticated;

create table public.cg_admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.cg_admins enable row level security;
revoke all on public.cg_admins from public, anon, authenticated;
grant select on public.cg_admins to authenticated;
create policy cg_self on public.cg_admins for select to authenticated
  using (user_id = (select auth.uid()));

-- Admin membership is never derived from user-editable metadata. Only the
-- operator of the database can grant access to a verified Supabase account.
create function public.cg_is_admin() returns boolean
language sql stable security invoker set search_path = '' as $$
  select exists(select from public.cg_admins where user_id = (select auth.uid()))
$$;
revoke all on function public.cg_is_admin() from public, anon, authenticated;
grant execute on function public.cg_is_admin() to authenticated;

create table public.cg_categories (
  id text primary key default gen_random_uuid()::text check (length(id) between 1 and 150),
  slug text unique not null check (slug ~ '^[a-z0-9][a-z0-9-]{0,149}$'),
  name_en text not null check (length(btrim(name_en)) between 1 and 150),
  name_so text not null default '',
  image text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table public.cg_products (
  id text primary key default gen_random_uuid()::text check (length(id) between 1 and 150),
  category_id text not null references public.cg_categories(id) on delete restrict,
  category text not null default '',
  name_en text not null check (length(btrim(name_en)) between 1 and 255),
  name_so text not null default '',
  description_en text not null default '',
  description_so text not null default '',
  image text not null check (length(btrim(image)) between 1 and 2048),
  price numeric(10,2) not null check (price > 0 and price < 1000000),
  "originalPrice" numeric(10,2) default 0 check ("originalPrice" >= 0),
  rating numeric(2,1) not null default 0 check (rating between 0 and 5),
  "reviewCount" integer not null default 0 check ("reviewCount" >= 0),
  stock integer not null default 0 check (stock >= 0),
  featured boolean not null default false,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index cg_products_category on public.cg_products(category_id);
create index cg_products_recent on public.cg_products(created_at desc, id) where active;

create table public.cg_delivery_zones (
  id text primary key default gen_random_uuid()::text check (length(id) between 1 and 150),
  city text not null check (length(btrim(city)) between 2 and 100),
  district text check (length(district) <= 100),
  -- NULL means the store must quote this destination. Zero means free.
  fee numeric(10,2) check (fee between 0 and 100000),
  active boolean not null default true,
  eta text not null default '',
  updated_at timestamptz not null default now()
);
create unique index cg_zone_name on public.cg_delivery_zones(lower(btrim(city)),lower(coalesce(btrim(district),'')));

-- Only public storefront values belong here. Gateway credentials remain in
-- server environment variables and are never returned by the settings API.
create table public.cg_settings (
  key text primary key check (key in ('whatsapp','phone','address','hours',
    'announcement_en','announcement_so','hero_en','hero_so','hero_image','zaad','edahab','stripe_enabled')),
  value jsonb not null check (
    case when key = 'stripe_enabled' then jsonb_typeof(value) = 'boolean'
         else jsonb_typeof(value) = 'string' and length(value::text) <= 4096 end
  ),
  updated_at timestamptz not null default now()
);
insert into public.cg_settings(key,value) values
  ('whatsapp','"252633800999"'), ('phone','"+252633800999"'),
  ('address','"Suuqa Hadhwanaag Mall, Hargeisa"'), ('hours','"Sat–Thu 8am–8pm, Fri closed"'),
  ('announcement_en','""'),('announcement_so','""'),('hero_en','""'),('hero_so','""'),('hero_image','""'),
  ('zaad','""'),('edahab','""'),('stripe_enabled','false');

create table public.cg_orders (
  id uuid primary key default gen_random_uuid(),
  idempotency_key uuid not null unique,
  request_hash bytea not null,
  customer_name text not null,
  customer_phone text not null,
  items jsonb not null check (jsonb_typeof(items) = 'array' and jsonb_array_length(items) between 1 and 50),
  subtotal numeric(14,2) not null check (subtotal > 0),
  delivery_option text not null check (delivery_option in ('pickup','delivery')),
  zone_id text,
  city text,
  district text,
  address text,
  notes text,
  delivery_fee numeric(10,2) check (delivery_fee between 0 and 100000),
  total numeric(14,2) generated always as (subtotal + delivery_fee) stored,
  payment_method text not null check (payment_method in ('cash','zaad','edahab','stripe')),
  payment_reference text,
  payment_status text not null default 'pending'
    check (payment_status in ('pending','review','paid','failed','refunded')),
  status text not null default 'pending'
    check (status in ('pending','confirmed','processing','shipped','delivered','cancelled')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (delivery_fee is not null or (status in ('pending','cancelled') and payment_status <> 'paid')),
  check (delivery_option = 'delivery' or delivery_fee = 0)
);
create index cg_orders_latest on public.cg_orders(created_at desc);
create index cg_orders_status on public.cg_orders(status, created_at desc);
create index cg_orders_phone on public.cg_orders(customer_phone, created_at desc);
-- Unverified claims must not lock out a real payment. Enforce uniqueness
-- once staff independently verify the receipt or the provider confirms it.
create unique index cg_paid_receipts on public.cg_orders(payment_method,lower(payment_reference))
  where payment_reference is not null and payment_status in ('paid','refunded');

create function cg_private.touch_updated() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;
revoke all on function cg_private.touch_updated() from public, anon, authenticated;

alter table public.cg_categories enable row level security;
alter table public.cg_products enable row level security;
alter table public.cg_delivery_zones enable row level security;
alter table public.cg_settings enable row level security;
alter table public.cg_orders enable row level security;
revoke all on public.cg_categories,public.cg_products,public.cg_delivery_zones,public.cg_settings,public.cg_orders
  from public, anon, authenticated, service_role;
grant select on public.cg_categories,public.cg_products,public.cg_delivery_zones,public.cg_settings to anon,authenticated;
grant insert,update,delete on public.cg_categories,public.cg_products,public.cg_delivery_zones,public.cg_settings to authenticated;
grant select, update (status,payment_status,delivery_fee) on public.cg_orders to authenticated;
grant select, update (status,payment_status,payment_reference) on public.cg_orders to service_role;
grant select on public.cg_categories,public.cg_products,public.cg_delivery_zones,public.cg_settings to service_role;

create policy cg_categories_read on public.cg_categories for select to anon,authenticated using (true);
create policy cg_settings_read on public.cg_settings for select to anon,authenticated using (true);
create policy cg_products_public on public.cg_products for select to anon using (active);
create policy cg_products_read on public.cg_products for select to authenticated using (active or (select public.cg_is_admin()));
create policy cg_zones_public on public.cg_delivery_zones for select to anon using (active);
create policy cg_zones_read on public.cg_delivery_zones for select to authenticated using (active or (select public.cg_is_admin()));
create policy cg_orders_read on public.cg_orders for select to authenticated using ((select public.cg_is_admin()));
create policy cg_orders_edit on public.cg_orders for update to authenticated
  using ((select public.cg_is_admin())) with check ((select public.cg_is_admin()));

do $$
declare t text;
begin
  foreach t in array array['cg_categories','cg_products','cg_delivery_zones','cg_settings'] loop
    execute format('create trigger cg_stamp before update on public.%I for each row execute function cg_private.touch_updated()', t);
    execute format('create policy cg_add on public.%I for insert to authenticated with check ((select public.cg_is_admin()))', t);
    execute format('create policy cg_edit on public.%I for update to authenticated using ((select public.cg_is_admin())) with check ((select public.cg_is_admin()))', t);
    execute format('create policy cg_remove on public.%I for delete to authenticated using ((select public.cg_is_admin()))', t);
  end loop;
end $$;

-- No default grants on storage.objects are changed for other buckets.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('cg-images','cg-images',true,5242880,array['image/jpeg','image/png','image/webp','image/avif']);
create policy cg_images_admin on storage.objects for all to authenticated
  using (bucket_id = 'cg-images' and (select public.cg_is_admin()))
  with check (bucket_id = 'cg-images' and (select public.cg_is_admin()));
