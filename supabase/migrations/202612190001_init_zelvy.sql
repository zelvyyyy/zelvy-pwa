-- Zelvy Achar Store: schema, least-privilege grants, RLS and COD order RPC.
create extension if not exists pgcrypto;

create or replace function public.is_store_admin()
returns boolean
language sql stable
set search_path = ''
as $$
  select coalesce((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin', false);
$$;

create table public.products (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 120),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  description text not null default '',
  category text not null default 'Achar',
  image_urls text[] not null default '{}',
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.product_variants (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  label text not null,
  weight_grams integer not null check (weight_grams > 0),
  price_paise integer not null check (price_paise > 0),
  stock_qty integer not null default 0 check (stock_qty >= 0),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  unique(product_id, weight_grams)
);

create type public.zelvy_order_status as enum ('new','confirmed','packing','dispatched','delivered','cancelled');
create type public.zelvy_payment_status as enum ('pending','collected');

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  order_number text not null unique,
  customer_name text not null check (char_length(customer_name) between 2 and 120),
  phone text not null check (phone ~ '^[6-9][0-9]{9}$'),
  email text,
  address text not null check (char_length(address) between 8 and 600),
  city text not null,
  state text not null,
  pincode text not null check (pincode ~ '^[0-9]{6}$'),
  notes text,
  total_paise bigint not null check (total_paise > 0),
  payment_method text not null default 'COD' check (payment_method = 'COD'),
  payment_status public.zelvy_payment_status not null default 'pending',
  status public.zelvy_order_status not null default 'new',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  variant_id uuid references public.product_variants(id) on delete set null,
  product_name text not null,
  variant_label text not null,
  quantity integer not null check (quantity between 1 and 50),
  unit_price_paise integer not null check (unit_price_paise > 0),
  line_total_paise bigint not null check (line_total_paise > 0)
);

create index products_active_idx on public.products(is_active, created_at desc);
create index variants_product_idx on public.product_variants(product_id, is_active);
create index orders_created_idx on public.orders(created_at desc);
create index orders_status_idx on public.orders(status, created_at desc);
create index order_items_order_idx on public.order_items(order_id);

-- Timestamp maintenance.
create or replace function public.set_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin new.updated_at = now(); return new; end; $$;
create trigger products_set_updated_at before update on public.products for each row execute function public.set_updated_at();
create trigger orders_set_updated_at before update on public.orders for each row execute function public.set_updated_at();

-- Public catalogue reads only. Admin writes require app_metadata.role = admin.
alter table public.products enable row level security;
alter table public.product_variants enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;

revoke all on public.products, public.product_variants, public.orders, public.order_items from anon, authenticated;
grant select on public.products, public.product_variants to anon, authenticated;
grant insert, update, delete on public.products, public.product_variants to authenticated;
grant select, update on public.orders to authenticated;
grant select on public.order_items to authenticated;

drop policy if exists "Public can view active products" on public.products;
create policy "Public can view active products" on public.products for select to anon, authenticated using (is_active or (select public.is_store_admin()));
drop policy if exists "Admins manage products" on public.products;
create policy "Admins manage products" on public.products for all to authenticated using ((select public.is_store_admin())) with check ((select public.is_store_admin()));

drop policy if exists "Public can view active variants" on public.product_variants;
create policy "Public can view active variants" on public.product_variants for select to anon, authenticated using (is_active and exists (select 1 from public.products p where p.id = product_id and p.is_active) or (select public.is_store_admin()));
drop policy if exists "Admins manage variants" on public.product_variants;
create policy "Admins manage variants" on public.product_variants for all to authenticated using ((select public.is_store_admin())) with check ((select public.is_store_admin()));

-- Customer PII and order items are admin-only. Customers create orders only through place_cod_order().
drop policy if exists "Admins read orders" on public.orders;
create policy "Admins read orders" on public.orders for select to authenticated using ((select public.is_store_admin()));
drop policy if exists "Admins update orders" on public.orders;
create policy "Admins update orders" on public.orders for update to authenticated using ((select public.is_store_admin())) with check ((select public.is_store_admin()));
drop policy if exists "Admins read order items" on public.order_items;
create policy "Admins read order items" on public.order_items for select to authenticated using ((select public.is_store_admin()));

-- Atomic COD checkout: validates and locks stock, snapshots prices, inserts order/items and decrements inventory.
create or replace function public.place_cod_order(
  p_customer_name text,
  p_phone text,
  p_email text,
  p_address text,
  p_city text,
  p_state text,
  p_pincode text,
  p_notes text,
  p_items jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_order_id uuid;
  v_order_number text;
  v_total bigint := 0;
  v_item jsonb;
  v_variant public.product_variants%rowtype;
  v_product public.products%rowtype;
  v_qty integer;
begin
  if char_length(trim(coalesce(p_customer_name,''))) not between 2 and 120
     or coalesce(p_phone,'') !~ '^[6-9][0-9]{9}$'
     or char_length(trim(coalesce(p_address,''))) not between 8 and 600
     or nullif(trim(p_city),'') is null or nullif(trim(p_state),'') is null
     or coalesce(p_pincode,'') !~ '^[0-9]{6}$'
     or p_items is null or jsonb_typeof(p_items) is distinct from 'array'
     or jsonb_array_length(p_items) < 1 or jsonb_array_length(p_items) > 30 then
    raise exception 'Please check your delivery details and cart.' using errcode = '22023';
  end if;

  -- Lock each variant in deterministic ID order to prevent overselling under concurrent checkouts.
  for v_item in
    select value from jsonb_array_elements(p_items)
    order by (value->>'variant_id')
  loop
    if (v_item->>'quantity') !~ '^[0-9]+$' then raise exception 'Invalid quantity.'; end if;
    v_qty := (v_item->>'quantity')::integer;
    if v_qty < 1 or v_qty > 50 then raise exception 'Quantity must be between 1 and 50.'; end if;
    select * into v_variant from public.product_variants
      where id = (v_item->>'variant_id')::uuid and is_active for update;
    if not found then raise exception 'One of the selected items is unavailable.'; end if;
    select * into v_product from public.products where id = v_variant.product_id and is_active;
    if not found then raise exception 'One of the selected products is unavailable.'; end if;
    if v_variant.stock_qty < v_qty then raise exception 'Not enough stock for % (%).', v_product.name, v_variant.label; end if;
    v_total := v_total + (v_variant.price_paise::bigint * v_qty);
  end loop;

  v_order_number := 'ZLV-' || upper(substr(replace(gen_random_uuid()::text,'-',''),1,10));
  insert into public.orders(order_number,customer_name,phone,email,address,city,state,pincode,notes,total_paise)
  values(v_order_number,trim(p_customer_name),p_phone,nullif(trim(coalesce(p_email,'')),''),trim(p_address),trim(p_city),trim(p_state),p_pincode,nullif(trim(coalesce(p_notes,'')),''),v_total)
  returning id into v_order_id;

  for v_item in select value from jsonb_array_elements(p_items) loop
    v_qty := (v_item->>'quantity')::integer;
    select * into v_variant from public.product_variants where id = (v_item->>'variant_id')::uuid for update;
    select * into v_product from public.products where id = v_variant.product_id;
    if v_variant.stock_qty < v_qty then raise exception 'Stock changed while placing order. Please retry.'; end if;
    insert into public.order_items(order_id,variant_id,product_name,variant_label,quantity,unit_price_paise,line_total_paise)
    values(v_order_id,v_variant.id,v_product.name,v_variant.label,v_qty,v_variant.price_paise,v_variant.price_paise::bigint*v_qty);
    update public.product_variants set stock_qty = stock_qty - v_qty where id = v_variant.id;
  end loop;
  return jsonb_build_object('order_id',v_order_id,'order_number',v_order_number,'total_paise',v_total,'payment_method','COD');
end;
$$;
revoke all on function public.place_cod_order(text,text,text,text,text,text,text,text,jsonb) from public, authenticated;
grant execute on function public.place_cod_order(text,text,text,text,text,text,text,text,jsonb) to anon, authenticated;

-- A cancelled order restores stock once. Delivered means COD has been collected by the admin.
create or replace function public.mark_cod_collected_on_delivery()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.status = 'delivered' then new.payment_status := 'collected'; end if;
  return new;
end; $$;
create trigger orders_mark_cod_collected before update of status on public.orders for each row execute function public.mark_cod_collected_on_delivery();

create or replace function public.restore_stock_on_cancel()
returns trigger language plpgsql set search_path = '' as $$
begin
  if old.status <> 'cancelled' and new.status = 'cancelled' then
    update public.product_variants pv set stock_qty = pv.stock_qty + oi.quantity
    from public.order_items oi where oi.order_id = old.id and oi.variant_id = pv.id;
  end if;
  return new;
end; $$;
create trigger orders_restore_stock after update of status on public.orders for each row execute function public.restore_stock_on_cancel();

-- Public image bucket; only store admins can upload, replace or delete objects.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('product-images','product-images',true,5242880,array['image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;
create policy "Public can view product images" on storage.objects for select to anon, authenticated using (bucket_id = 'product-images');
create policy "Admins upload product images" on storage.objects for insert to authenticated with check (bucket_id = 'product-images' and (select public.is_store_admin()));
create policy "Admins update product images" on storage.objects for update to authenticated using (bucket_id = 'product-images' and (select public.is_store_admin())) with check (bucket_id = 'product-images' and (select public.is_store_admin()));
create policy "Admins delete product images" on storage.objects for delete to authenticated using (bucket_id = 'product-images' and (select public.is_store_admin()));
