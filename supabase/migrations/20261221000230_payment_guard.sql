-- Dashboard staff can verify cash and mobile-money payments. Card payment
-- updates must originate from the server handling a verified gateway event.
-- This uses an invoker trigger so current_user is the actual Data API role.
create function cg_private.guard_payment() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  if old.payment_method = 'stripe'
    and new.payment_status is distinct from old.payment_status
    and current_user <> 'service_role'
  then raise exception 'payment_unavailable'; end if;
  return new;
end $$;
revoke all on function cg_private.guard_payment() from public, anon, authenticated;
create trigger cg_payment_guard before update of payment_status on public.cg_orders
  for each row execute function cg_private.guard_payment();
