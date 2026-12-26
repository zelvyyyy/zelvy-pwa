-- Zelvy commerce upgrade: manual UPI payment submission + admin verification,
-- store settings, flat shipping configuration, customer-safe order lookup.
-- Apply AFTER 202612190001_init_zelvy.sql.

-- Payment status moves from the original COD-only enum to a constrained text field
-- so UPI can use pending -> submitted -> paid/rejected while COD uses pending -> collected.
alter table public.orders alter column payment_status drop default;
alter table public.orders alter column payment_status type text using payment_status::text;
alter table public.orders alter column payment_status set default 'pending';
alter table public.orders drop constraint if exists orders_payment_status_check;
alter table public.orders add constraint orders_payment_status_check
  check (payment_status in ('pending','submitted','paid','collected','rejected','refunded'));
drop type if exists public.zelvy_payment_status;

alter table public.orders drop constraint if exists orders_payment_method_check;
alter table public.orders add constraint orders_payment_method_check
  check (payment_method in ('COD','UPI_MANUAL'));

alter table public.orders
  add column if not exists shipping_paise integer not null default 0 check (shipping_paise >= 0),
  add column if not exists payment_reference text,
  add column if not exists payment_submitted_at timestamptz,
  add column if not exists payment_reviewed_at timestamptz,
  add column if not exists payment_reviewed_by uuid references auth.users(id) on delete set null,
  add column if not exists payment_review_note text,
  add column if not exists tracking_number text;

create unique index if not exists orders_payment_reference_unique
  on public.orders (lower(payment_reference)) where payment_reference is not null;

create table if not exists public.store_settings (
  id integer primary key default 1 check (id = 1),
  store_name text not null default 'Zelvy',
  upi_id text,
  upi_name text not null default 'Zelvy',
  upi_qr_url text,
  enable_upi boolean not null default false,
  enable_cod boolean not null default true,
  shipping_fee_paise integer not null default 0 check (shipping_fee_paise >= 0),
  free_shipping_threshold_paise integer check (free_shipping_threshold_paise is null or free_shipping_threshold_paise >= 0),
  support_whatsapp text,
  updated_at timestamptz not null default now()
);
insert into public.store_settings(id, store_name, enable_upi, enable_cod)
values (1, 'Zelvy', false, true)
on conflict (id) do nothing;

create table if not exists public.payment_events (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  event_type text not null check (event_type in ('customer_submitted','admin_marked_paid','admin_rejected','admin_refunded')),
  payment_reference text,
  note text,
  actor_user_id uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists payment_events_order_idx on public.payment_events(order_id, created_at desc);

alter table public.store_settings enable row level security;
alter table public.payment_events enable row level security;
revoke all on public.store_settings, public.payment_events from anon, authenticated;
grant select on public.store_settings to anon, authenticated;
grant insert, update on public.store_settings to authenticated;
grant select on public.payment_events to authenticated;

drop policy if exists "Public can read store settings" on public.store_settings;
create policy "Public can read store settings" on public.store_settings
  for select to anon, authenticated using (true);
drop policy if exists "Admins manage store settings" on public.store_settings;
create policy "Admins manage store settings" on public.store_settings
  for all to authenticated using ((select public.is_store_admin()))
  with check ((select public.is_store_admin()));
drop policy if exists "Admins read payment events" on public.payment_events;
create policy "Admins read payment events" on public.payment_events
  for select to authenticated using ((select public.is_store_admin()));

-- Public order creation. Customer pays externally by UPI or chooses COD.
-- Price, shipping and inventory are calculated server-side, never trusted from browser values.
create or replace function public.place_store_order(
  p_customer_name text,
  p_phone text,
  p_email text,
  p_address text,
  p_city text,
  p_state text,
  p_pincode text,
  p_notes text,
  p_items jsonb,
  p_payment_method text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_order_id uuid;
  v_order_number text;
  v_subtotal bigint := 0;
  v_shipping integer := 0;
  v_total bigint := 0;
  v_item jsonb;
  v_variant public.product_variants%rowtype;
  v_product public.products%rowtype;
  v_qty integer;
  v_settings public.store_settings%rowtype;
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
  if p_payment_method is null or p_payment_method not in ('COD','UPI_MANUAL') then
    raise exception 'Unsupported payment method.' using errcode = '22023';
  end if;
  select * into v_settings from public.store_settings where id = 1;
  if not found then raise exception 'Store checkout is not configured.'; end if;
  if p_payment_method = 'COD' and not v_settings.enable_cod then raise exception 'Cash on Delivery is currently unavailable.'; end if;
  if p_payment_method = 'UPI_MANUAL' and (not v_settings.enable_upi or nullif(trim(v_settings.upi_id),'') is null) then
    raise exception 'UPI payments are not currently available.';
  end if;

  -- Lock variants in deterministic ID order to avoid simultaneous overselling.
  for v_item in select value from jsonb_array_elements(p_items) order by (value->>'variant_id') loop
    if coalesce(v_item->>'quantity','') !~ '^[0-9]+$' then raise exception 'Invalid quantity.'; end if;
    v_qty := (v_item->>'quantity')::integer;
    if v_qty < 1 or v_qty > 50 then raise exception 'Quantity must be between 1 and 50.'; end if;
    select * into v_variant from public.product_variants
      where id = (v_item->>'variant_id')::uuid and is_active for update;
    if not found then raise exception 'One of the selected jar sizes is unavailable.'; end if;
    select * into v_product from public.products where id = v_variant.product_id and is_active;
    if not found then raise exception 'One of the selected products is unavailable.'; end if;
    if v_variant.stock_qty < v_qty then raise exception 'Not enough stock for % (%).', v_product.name, v_variant.label; end if;
    v_subtotal := v_subtotal + (v_variant.price_paise::bigint * v_qty);
  end loop;

  if v_settings.free_shipping_threshold_paise is not null
     and v_subtotal >= v_settings.free_shipping_threshold_paise then
    v_shipping := 0;
  else
    v_shipping := v_settings.shipping_fee_paise;
  end if;
  v_total := v_subtotal + v_shipping;
  v_order_number := 'ZLV-' || upper(substr(replace(gen_random_uuid()::text,'-',''),1,10));
  insert into public.orders(
    order_number, customer_name, phone, email, address, city, state, pincode, notes,
    total_paise, shipping_paise, payment_method, payment_status
  ) values (
    v_order_number, trim(p_customer_name), p_phone, nullif(trim(coalesce(p_email,'')),''),
    trim(p_address), trim(p_city), trim(p_state), p_pincode,
    nullif(trim(coalesce(p_notes,'')),''), v_total, v_shipping, p_payment_method, 'pending'
  ) returning id into v_order_id;

  for v_item in select value from jsonb_array_elements(p_items) loop
    v_qty := (v_item->>'quantity')::integer;
    select * into v_variant from public.product_variants where id = (v_item->>'variant_id')::uuid for update;
    select * into v_product from public.products where id = v_variant.product_id;
    if v_variant.stock_qty < v_qty then raise exception 'Stock changed while placing the order. Please retry.'; end if;
    insert into public.order_items(order_id, variant_id, product_name, variant_label, quantity, unit_price_paise, line_total_paise)
    values (v_order_id, v_variant.id, v_product.name, v_variant.label, v_qty, v_variant.price_paise, v_variant.price_paise::bigint * v_qty);
    update public.product_variants set stock_qty = stock_qty - v_qty where id = v_variant.id;
  end loop;

  return jsonb_build_object(
    'order_id', v_order_id, 'order_number', v_order_number,
    'subtotal_paise', v_subtotal, 'shipping_paise', v_shipping,
    'total_paise', v_total, 'payment_method', p_payment_method,
    'payment_status', 'pending'
  );
end;
$$;
revoke all on function public.place_store_order(text,text,text,text,text,text,text,text,jsonb,text) from public, authenticated;
grant execute on function public.place_store_order(text,text,text,text,text,text,text,text,jsonb,text) to anon, authenticated;

create or replace function public.lookup_zelvy_order(p_order_number text, p_phone text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_order public.orders%rowtype;
  v_items jsonb;
begin
  if upper(coalesce(p_order_number,'')) !~ '^ZLV-[A-F0-9]{10}$' or coalesce(p_phone,'') !~ '^[6-9][0-9]{9}$' then
    raise exception 'Enter a valid order number and 10-digit mobile number.' using errcode = '22023';
  end if;
  select * into v_order from public.orders
    where order_number = upper(p_order_number) and phone = p_phone;
  if not found then raise exception 'Order not found. Check the order number and mobile number.'; end if;
  select coalesce(jsonb_agg(jsonb_build_object(
    'product_name', oi.product_name, 'variant_label', oi.variant_label,
    'quantity', oi.quantity, 'line_total_paise', oi.line_total_paise
  ) order by oi.id), '[]'::jsonb) into v_items
  from public.order_items oi where oi.order_id = v_order.id;
  return jsonb_build_object(
    'order_number', v_order.order_number, 'status', v_order.status,
    'payment_method', v_order.payment_method, 'payment_status', v_order.payment_status,
    'total_paise', v_order.total_paise, 'shipping_paise', v_order.shipping_paise,
    'created_at', v_order.created_at, 'tracking_number', v_order.tracking_number,
    'payment_reference', v_order.payment_reference,
    'payment_review_note', v_order.payment_review_note, 'items', v_items
  );
end;
$$;
revoke all on function public.lookup_zelvy_order(text,text) from public, authenticated;
grant execute on function public.lookup_zelvy_order(text,text) to anon, authenticated;

-- Customer confirms that they have transferred money. This DOES NOT mark it paid.
-- Both the hard-to-guess order number and checkout phone must match.
create or replace function public.submit_zelvy_payment(
  p_order_number text,
  p_phone text,
  p_payment_reference text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_order public.orders%rowtype;
begin
  if upper(coalesce(p_order_number,'')) !~ '^ZLV-[A-F0-9]{10}$'
     or coalesce(p_phone,'') !~ '^[6-9][0-9]{9}$'
     or coalesce(p_payment_reference,'') !~ '^[A-Za-z0-9-]{6,64}$' then
    raise exception 'Enter a valid order number, mobile number and UPI reference.' using errcode = '22023';
  end if;
  select * into v_order from public.orders
    where order_number = upper(p_order_number) and phone = p_phone for update;
  if not found then raise exception 'Order not found. Check the order number and mobile number.'; end if;
  if v_order.payment_method <> 'UPI_MANUAL' then raise exception 'This order is not a UPI payment order.'; end if;
  if v_order.status = 'cancelled' then raise exception 'This order has been cancelled.'; end if;
  if v_order.payment_status = 'paid' then raise exception 'This order is already marked paid.'; end if;
  if v_order.payment_status = 'submitted' then raise exception 'Payment is already waiting for Zelvy verification.'; end if;
  if v_order.payment_status not in ('pending','rejected') then raise exception 'This order is not accepting another payment reference.'; end if;

  update public.orders set payment_status = 'submitted', payment_reference = upper(trim(p_payment_reference)),
    payment_submitted_at = now(), payment_reviewed_at = null, payment_reviewed_by = null, payment_review_note = null
  where id = v_order.id;
  insert into public.payment_events(order_id, event_type, payment_reference, note)
  values (v_order.id, 'customer_submitted', upper(trim(p_payment_reference)), 'Customer submitted a UPI transaction reference.');
  return public.lookup_zelvy_order(v_order.order_number, v_order.phone);
end;
$$;
revoke all on function public.submit_zelvy_payment(text,text,text) from public, authenticated;
grant execute on function public.submit_zelvy_payment(text,text,text) to anon, authenticated;

-- Customer-safe lookup; returns no address, email, full phone, or internal admin notes.


-- Only an authenticated store admin can approve/reject a submitted UPI payment.
create or replace function public.admin_review_zelvy_payment(
  p_order_id uuid,
  p_decision text,
  p_note text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_order public.orders%rowtype;
begin
  if not public.is_store_admin() then raise exception 'Administrator permission required.' using errcode = '42501'; end if;
  if p_decision is null or p_decision not in ('paid','rejected') then raise exception 'Decision must be paid or rejected.'; end if;
  select * into v_order from public.orders where id = p_order_id for update;
  if not found then raise exception 'Order not found.'; end if;
  if v_order.payment_method <> 'UPI_MANUAL' or v_order.payment_status <> 'submitted' then
    raise exception 'This order does not have a payment waiting for review.';
  end if;
  update public.orders set payment_status = p_decision, payment_reviewed_at = now(),
    payment_reviewed_by = auth.uid(), payment_review_note = nullif(trim(coalesce(p_note,'')),'')
  where id = p_order_id;
  insert into public.payment_events(order_id, event_type, payment_reference, note, actor_user_id)
  values (p_order_id, case when p_decision = 'paid' then 'admin_marked_paid' else 'admin_rejected' end,
    v_order.payment_reference, nullif(trim(coalesce(p_note,'')),''), auth.uid());
end;
$$;
revoke all on function public.admin_review_zelvy_payment(uuid,text,text) from public, anon;
grant execute on function public.admin_review_zelvy_payment(uuid,text,text) to authenticated;

-- Admin-only status changes; a manually prepaid order cannot be dispatched until verified.
create or replace function public.admin_update_zelvy_order_status(p_order_id uuid, p_status text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_order public.orders%rowtype;
begin
  if not public.is_store_admin() then raise exception 'Administrator permission required.' using errcode = '42501'; end if;
  if p_status is null or p_status not in ('new','confirmed','packing','dispatched','delivered','cancelled') then raise exception 'Invalid order status.'; end if;
  select * into v_order from public.orders where id = p_order_id for update;
  if not found then raise exception 'Order not found.'; end if;
  if v_order.payment_method = 'UPI_MANUAL' and v_order.payment_status <> 'paid'
     and p_status in ('confirmed','packing','dispatched','delivered') then
    raise exception 'Verify the UPI payment before processing or dispatching this order.';
  end if;
  update public.orders set status = p_status::public.zelvy_order_status where id = p_order_id;
end;
$$;
revoke all on function public.admin_update_zelvy_order_status(uuid,text) from public, anon;
grant execute on function public.admin_update_zelvy_order_status(uuid,text) to authenticated;

-- The original trigger marked EVERY delivered order as collected. Keep that for COD only.
create or replace function public.mark_cod_collected_on_delivery()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.status = 'delivered' and new.payment_method = 'COD' then
    new.payment_status := 'collected';
  end if;
  return new;
end;
$$;

-- Existing stock-restoration trigger remains in place and restores stock on cancellation.

-- Disable the original COD-only checkout function so every new checkout obeys
-- the payment-method switch and shipping settings above.
revoke all on function public.place_cod_order(text,text,text,text,text,text,text,text,jsonb) from public, anon, authenticated;
