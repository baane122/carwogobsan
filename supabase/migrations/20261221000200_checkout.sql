-- This is the sole guest write path. It never trusts a line price, fee,
-- item name, total, stock count or payment status supplied by a browser.
create function cg_private.create_order(payload jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  req_key uuid;
  req_hash bytea;
  buyer text := btrim(payload->>'customer_name');
  phone text := regexp_replace(payload->>'customer_phone','[ ()-]','','g');
  method text := payload->>'payment_method';
  transport text := payload->>'delivery_option';
  ref text := nullif(btrim(payload->>'payment_reference'),'');
  dest text := nullif(btrim(payload->>'address'),'');
  note text := nullif(btrim(payload->>'notes'),'');
  zone public.cg_delivery_zones%rowtype;
  saved public.cg_orders%rowtype;
  product public.cg_products%rowtype;
  line jsonb;
  qty integer;
  amount numeric(14,2) := 0;
  lines jsonb := '[]';
begin
  if jsonb_typeof(payload) is distinct from 'object' or octet_length(payload::text)>32768
     or coalesce(payload->>'idempotency_key','') !~* '^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$'
  then raise exception 'invalid_order' using errcode='22023'; end if;
  req_key := (payload->>'idempotency_key')::uuid;
  req_hash := sha256(convert_to(payload::text,'UTF8'));

  -- Lock the request key before checking for a replay. If a request was
  -- retried after a timeout, it returns its receipt without reserving twice.
  perform pg_advisory_xact_lock(5100, hashtext(req_key::text));
  select * into saved from public.cg_orders where idempotency_key = req_key;
  if found then
    if saved.request_hash <> req_hash then raise exception 'key_conflict'; end if;
    if saved.status = 'cancelled' then raise exception 'order_closed'; end if;
  else
    if coalesce(length(buyer),0) not between 2 and 120 or coalesce(phone,'') !~ '^[+]?[0-9]{7,15}$'
       or length(note)>1000 then raise exception 'invalid_contact' using errcode='22023'; end if;
    if jsonb_typeof(payload->'items') is distinct from 'array' then
      raise exception 'invalid_items' using errcode='22023';
    end if;
    if jsonb_array_length(payload->'items') not between 1 and 50
       or jsonb_array_length(payload->'items') <> (select count(distinct x->>'product_id') from jsonb_array_elements(payload->'items') as x)
    then raise exception 'invalid_items' using errcode='22023'; end if;

    if transport = 'pickup' then
      zone.fee := 0;
      dest := null;
    elsif transport = 'delivery' then
      if coalesce(length(dest),0) not between 3 and 300
        then raise exception 'invalid_delivery' using errcode='22023'; end if;
      select * into zone from public.cg_delivery_zones
        where id = (payload->>'zone_id') and active for share;
      if not found then raise exception 'zone_unavailable'; end if;
      if zone.id = 'other' then
        zone.city := btrim(payload->>'city');
        if coalesce(length(zone.city),0) not between 2 and 100
          then raise exception 'invalid_delivery' using errcode='22023'; end if;
      end if;
    else
      raise exception 'invalid_delivery' using errcode='22023';
    end if;
    if (payload->>'delivery_fee')::numeric is distinct from zone.fee then raise exception 'fee_changed'; end if;
    if method = 'cash' then
      ref := null;
    elsif method in ('zaad','edahab') then
      if exists (
        select from public.cg_settings where key = method and btrim(value #>> '{}') <> ''
      ) then
        if zone.fee is null then raise exception 'payment_unavailable'; end if;
        if coalesce(length(ref),0) not between 3 and 100
          then raise exception 'invalid_reference' using errcode='22023'; end if;
      elsif ref is not null then
        -- No merchant configured. Staff collect at handoff, never in advance.
        raise exception 'invalid_reference' using errcode='22023';
      end if;
    elsif method = 'stripe' then
      if zone.fee is null or not exists(
        select from public.cg_settings where key='stripe_enabled' and value='true'::jsonb
      ) then raise exception 'payment_unavailable'; end if;
      ref := null;
    else
      raise exception 'invalid_payment' using errcode='22023';
    end if;

    perform pg_advisory_xact_lock(5101, hashtext(ltrim(phone,'+')));
    if (select count(*) from public.cg_orders where customer_phone in (ltrim(phone,'+'),'+'||ltrim(phone,'+'))
        and status='pending' and created_at > now()-interval '1 hour') >= 5
    then raise exception 'order_limit'; end if;

    -- Consistent lock ordering avoids deadlocks for overlapping carts.
    for line in select x from jsonb_array_elements(payload->'items') as x order by x->>'product_id' loop
      if coalesce(line->>'quantity','') !~ '^[1-9][0-9]?$' or jsonb_typeof(line->'price') is distinct from 'number'
        then raise exception 'invalid_items' using errcode='22023'; end if;
      qty := (line->>'quantity')::integer;
      select * into product from public.cg_products where id = line->>'product_id' and active for update;
      if not found or product.stock < qty then raise exception 'stock_unavailable'; end if;
      if product.price is distinct from (line->>'price')::numeric then raise exception 'price_changed'; end if;
      update public.cg_products set stock=stock-qty where id=product.id;
      amount := amount + (product.price*qty);
      lines := lines || jsonb_build_array(jsonb_build_object('product_id',product.id,'product_name',product.name_en,
        'price',product.price,'image',product.image,'quantity',qty));
    end loop;
    insert into public.cg_orders(idempotency_key,request_hash,customer_name,customer_phone,items,subtotal,
      delivery_option,zone_id,city,district,address,notes,delivery_fee,payment_method,payment_reference,payment_status)
    values(req_key,req_hash,buyer,phone,lines,amount,transport,zone.id,zone.city,zone.district,dest,note,
      zone.fee,method,ref,case when ref is not null then 'review' else 'pending' end)
    returning * into saved;
  end if;
  return jsonb_build_object('id',saved.id,'status',saved.status,'payment_status',saved.payment_status,
    'subtotal',saved.subtotal,'delivery_fee',saved.delivery_fee,'total',saved.total);
exception when invalid_text_representation or numeric_value_out_of_range then
  raise exception 'invalid_order' using errcode='22023';
end $$;
revoke all on function cg_private.create_order(jsonb) from public, anon, authenticated;
grant execute on function cg_private.create_order(jsonb) to anon, authenticated;

create function public.cg_create_order(payload jsonb) returns jsonb
language sql security invoker set search_path = '' as $$
  select cg_private.create_order(payload)
$$;
revoke all on function public.cg_create_order(jsonb) from public, anon, authenticated;
grant execute on function public.cg_create_order(jsonb) to anon, authenticated;

-- Keep reservations intact for unfulfilled orders. Deactivate a product
-- instead of deleting it if the store still owes it to a customer.
create function cg_private.protect_product() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if exists (select from public.cg_orders where status not in ('delivered','cancelled')
    and items @> jsonb_build_array(jsonb_build_object('product_id',old.id)))
  then raise exception 'stock_reserved'; end if;
  if tg_op='DELETE' then return old; end if;
  return new;
end $$;
revoke all on function cg_private.protect_product() from public, anon, authenticated;
create trigger cg_reserved_product before delete on public.cg_products
  for each row execute function cg_private.protect_product();
create trigger cg_reserved_id before update of id on public.cg_products
  for each row when (new.id is distinct from old.id) execute function cg_private.protect_product();

create function cg_private.change_order() returns trigger
language plpgsql security definer set search_path = '' as $$
declare line jsonb;
begin
  if old.status in ('cancelled','delivered') and new.status <> old.status then raise exception 'order_closed'; end if;
  if new.delivery_fee is distinct from old.delivery_fee and
    (old.status in ('delivered','cancelled') or old.payment_status='paid' or old.delivery_fee is not null)
  then raise exception 'fee_changed'; end if;
  if new.delivery_fee is null and (new.status not in ('pending','cancelled') or new.payment_status='paid')
    then raise exception 'fee_changed'; end if;
  if new.status in ('shipped','delivered') and new.payment_method <> 'cash' and new.payment_status <> 'paid'
    and not (new.status='shipped' and new.payment_method in ('zaad','edahab')
      and new.payment_reference is null and new.payment_status='pending')
    and old.status <> new.status then raise exception 'payment_unavailable'; end if;
  if new.status='cancelled' and old.status <> 'cancelled' then
    for line in select x from jsonb_array_elements(old.items) as x order by x->>'product_id' loop
      update public.cg_products set stock=stock+(line->>'quantity')::int where id=line->>'product_id';
      if not found then raise exception 'stock_unavailable'; end if;
    end loop;
  end if;
  new.updated_at := now();
  return new;
end $$;
revoke all on function cg_private.change_order() from public, anon, authenticated;
create trigger cg_order_change before update on public.cg_orders
  for each row execute function cg_private.change_order();

-- A signature-verified, server-side webhook alone can bind the provider's
-- unique receipt to the original order and amount. Replays are idempotent.
create function public.cg_mark_stripe_paid(order_id uuid, session_id text, amount_cents integer)
returns boolean language plpgsql security invoker set search_path = '' as $$
declare saved public.cg_orders%rowtype;
begin
  select * into saved from public.cg_orders where id=order_id for update;
  if not found or saved.payment_method<>'stripe' or saved.status='cancelled' or saved.total is null
    or saved.total*100 is distinct from amount_cents::numeric or coalesce(session_id,'') !~ '^cs_[A-Za-z0-9_]{8,255}$'
    or saved.payment_status='refunded'
  then raise exception 'invalid_payment' using errcode='22023'; end if;
  if saved.payment_status='paid' then
    if saved.payment_reference is distinct from session_id then raise exception 'key_conflict'; end if;
    return true;
  end if;
  update public.cg_orders set payment_status='paid', payment_reference=session_id where id=order_id;
  return true;
end $$;
revoke all on function public.cg_mark_stripe_paid(uuid,text,integer) from public, anon, authenticated;
grant execute on function public.cg_mark_stripe_paid(uuid,text,integer) to service_role;
