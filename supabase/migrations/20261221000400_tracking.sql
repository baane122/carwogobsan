-- One current GPS fix per delivery. No location history or public table reads.
-- The Next.js server checks customer and rider access before using service_role.
create table public.cg_tracking (
  order_id uuid primary key references public.cg_orders(id) on delete cascade,
  destination_lat double precision check (destination_lat between -90 and 90),
  destination_lng double precision check (destination_lng between -180 and 180),
  driver_version uuid unique,
  driver_expires_at timestamptz,
  driver_lat double precision check (driver_lat between -90 and 90),
  driver_lng double precision check (driver_lng between -180 and 180),
  driver_accuracy double precision check (driver_accuracy between 0 and 1000000),
  driver_updated_at timestamptz,
  eta_minutes integer check (eta_minutes between 0 and 10080),
  eta_updated_at timestamptz,
  updated_at timestamptz not null default now(),
  check ((destination_lat is null) = (destination_lng is null)),
  check ((driver_version is null) = (driver_expires_at is null)),
  check ((driver_lat is null) = (driver_lng is null)),
  check ((driver_lat is null) = (driver_updated_at is null)),
  check (driver_lat is not null or driver_accuracy is null),
  check (driver_version is not null or driver_lat is null)
);
alter table public.cg_tracking enable row level security;
revoke all on public.cg_tracking from public, anon, authenticated, service_role;
grant select,insert,update on public.cg_tracking to service_role;

-- Keep destination coordinates in the same transaction as the reservation.
-- Replays cannot change the destination or revive a completed delivery.
create function cg_private.create_order_with_tracking(payload jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  receipt jsonb;
  lat double precision;
  lng double precision;
begin
  if payload->>'destination_lat' is not null or payload->>'destination_lng' is not null then
    if payload->>'delivery_option' is distinct from 'delivery'
      or jsonb_typeof(payload->'destination_lat') is distinct from 'number'
      or jsonb_typeof(payload->'destination_lng') is distinct from 'number'
    then raise exception 'invalid_delivery' using errcode='22023'; end if;
    lat := (payload->>'destination_lat')::double precision;
    lng := (payload->>'destination_lng')::double precision;
    if lat not between -90 and 90 or lng not between -180 and 180
      then raise exception 'invalid_delivery' using errcode='22023'; end if;
  end if;
  receipt := cg_private.create_order(payload);
  if lat is not null and receipt->>'status' not in ('delivered','cancelled') then
    insert into public.cg_tracking(order_id,destination_lat,destination_lng)
      values ((receipt->>'id')::uuid,lat,lng) on conflict (order_id) do nothing;
  end if;
  return receipt;
exception when numeric_value_out_of_range then
  raise exception 'invalid_delivery' using errcode='22023';
end $$;
revoke all on function cg_private.create_order_with_tracking(jsonb) from public, anon, authenticated;
grant execute on function cg_private.create_order_with_tracking(jsonb) to anon, authenticated;
create or replace function public.cg_create_order(payload jsonb) returns jsonb
language sql security invoker set search_path = '' as $$
  select cg_private.create_order_with_tracking(payload)
$$;
revoke all on function cg_private.create_order(jsonb) from public, anon, authenticated;

create function cg_private.validate_tracking() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op='INSERT' then
    -- Lock against simultaneous terminal transitions before inserting a row.
    perform from public.cg_orders where id=new.order_id and delivery_option='delivery'
      and status not in ('delivered','cancelled') for share;
    if not found then raise exception 'order_closed'; end if;
  elsif old.order_id is distinct from new.order_id then
    raise exception 'invalid_order' using errcode='22023';
  elsif old.driver_version is distinct from new.driver_version then
    new.driver_lat := null;
    new.driver_lng := null;
    new.driver_accuracy := null;
    new.driver_updated_at := null;
    if new.driver_version is null then
      new.driver_expires_at := null;
      new.eta_minutes := null;
      new.eta_updated_at := null;
    end if;
  end if;
  if tg_op='UPDATE' and old.driver_expires_at <= now()
    and old.driver_version is not distinct from new.driver_version
    and new.driver_updated_at is not distinct from old.driver_updated_at
    and new.driver_lat is not distinct from old.driver_lat
    and new.driver_lng is not distinct from old.driver_lng then
    -- ETA-only edits remain available after the rider's link has expired.
    new.driver_version := null;
    new.driver_expires_at := null;
    new.driver_lat := null;
    new.driver_lng := null;
    new.driver_updated_at := null;
    new.driver_accuracy := null;
  end if;
  if new.driver_version is not null and (
       new.driver_expires_at is null or new.driver_expires_at <= now()
       or new.driver_expires_at > now()+interval '9 hours'
  ) then raise exception 'driver_link_expired'; end if;
  new.updated_at := now();
  return new;
end $$;
revoke all on function cg_private.validate_tracking() from public, anon, authenticated;
create trigger cg_validate_tracking before insert or update on public.cg_tracking
  for each row execute function cg_private.validate_tracking();

create function cg_private.stop_tracking() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.cg_tracking where order_id=new.id;
  return new;
end $$;
revoke all on function cg_private.stop_tracking() from public, anon, authenticated;
create trigger cg_stop_tracking after update of status on public.cg_orders
  for each row when (new.status in ('cancelled','delivered')) execute function cg_private.stop_tracking();
notify pgrst, 'reload schema';
