-- Run with the SQL editor/privileged database connection AFTER migrations.
-- Everything, including the synthetic inventory and simulated orders, rolls
-- back. Never set real payment credentials or submit an external charge.
begin;
set local statement_timeout = '15s';

insert into public.cg_categories (id,slug,name_en) values ('cg-sql-check','cg-sql-check','SQL check');
insert into public.cg_products (id,category_id,name_en,image,price,stock,active) values
  ('cg-sql-check','cg-sql-check','SQL check','/images/logo.jpg',7.50,20,true),
  ('cg-sql-hidden','cg-sql-check','SQL check hidden','/images/logo.jpg',1,1,false);
insert into public.cg_delivery_zones(id,city,district,fee) values
  ('cg-sql-quoted','SQL test town',null,null), ('cg-sql-local','Hargeisa','SQL test district',3.50);
update public.cg_settings set value='"test-only"' where key='zaad';
update public.cg_settings set value='true' where key='stripe_enabled';
update public.cg_settings set value='""' where key='edahab';

set local role anon;
do $$
declare
  payload jsonb := jsonb_build_object(
    'customer_name','SQL transaction test','customer_phone','+000000000000',
    'delivery_option','delivery','zone_id','cg-sql-local','address','Test street',
    'items','[{"product_id":"cg-sql-check","quantity":2,"price":7.5}]'::jsonb,
    'delivery_fee',3.50,'payment_method','cash','idempotency_key',gen_random_uuid()
  );
  result jsonb;
begin
  if has_table_privilege('anon','public.cg_orders','select') or has_table_privilege('anon','public.cg_orders','insert')
    or has_table_privilege('anon','public.cg_products','update')
    or has_function_privilege('anon','public.cg_mark_stripe_paid(uuid,text,integer)','execute')
    or exists(select from public.cg_products where id='cg-sql-hidden') then
    raise exception 'Anonymous access boundary failed';
  end if;
  begin
    perform public.cg_create_order(payload || '{"items":[{"product_id":"cg-sql-check","quantity":2,"price":0.01}]}');
    raise exception 'Tampered price accepted';
  exception when raise_exception then if sqlerrm <> 'price_changed' then raise; end if; end;
  begin
    perform public.cg_create_order(payload || '{"delivery_fee":0}');
    raise exception 'Tampered delivery fee accepted';
  exception when raise_exception then if sqlerrm <> 'fee_changed' then raise; end if; end;
  begin
    perform public.cg_create_order(payload || '{"items":[{"product_id":"cg-sql-check","quantity":2,"price":7.5},{"product_id":"z-missing-test-item","quantity":1,"price":1}]}');
    raise exception 'Unavailable item accepted';
  exception when raise_exception then if sqlerrm <> 'stock_unavailable' then raise; end if; end;
  result := public.cg_create_order(payload);
  if result <> public.cg_create_order(payload) or (result->>'total')::numeric is distinct from 18.50
    or (select stock from public.cg_products where id='cg-sql-check') is distinct from 18 then
    raise exception 'Bad price, stock or duplicate handling';
  end if;
  perform set_config('cgtest.order_id',result->>'id',true);
  begin
    perform public.cg_create_order(payload || '{"notes":"changed"}');
    raise exception 'Request key reused for another order';
  exception when raise_exception then if sqlerrm <> 'key_conflict' then raise; end if; end;
  result := public.cg_create_order(payload || jsonb_build_object('zone_id','cg-sql-quoted','delivery_fee',null,'idempotency_key',gen_random_uuid()));
  if result->>'total' is not null then raise exception 'Unquoted fee treated as free'; end if;
  perform set_config('cgtest.quote_id',result->>'id',true);
  result := public.cg_create_order(payload || jsonb_build_object('payment_method','zaad','payment_reference','test-ref','payment_status','paid','idempotency_key',gen_random_uuid()));
  if result->>'payment_status' is distinct from 'review' then raise exception 'Unverified receipt bypassed review'; end if;
  begin
    perform public.cg_create_order(payload || jsonb_build_object('payment_method','edahab','payment_reference','test-ref','idempotency_key',gen_random_uuid()));
    raise exception 'Unconfigured merchant accepted a reference';
  exception when invalid_parameter_value then if sqlerrm <> 'invalid_reference' then raise; end if; end;
  result := public.cg_create_order(payload || jsonb_build_object('payment_method','edahab','idempotency_key',gen_random_uuid()));
  if result->>'payment_status' is distinct from 'pending' then raise exception 'Manual handoff incorrectly marked paid'; end if;
  perform set_config('cgtest.manual_id',result->>'id',true);
  result := public.cg_create_order(payload || jsonb_build_object('payment_method','stripe','idempotency_key',gen_random_uuid()));
  perform set_config('cgtest.card_id',result->>'id',true);
end $$;

reset role;
set local role authenticated;
do $$
begin
  if public.cg_is_admin() or exists(select from public.cg_orders where id=current_setting('cgtest.order_id')::uuid)
    or has_table_privilege('authenticated','public.cg_admins','insert') then
    raise exception 'Non-admin access boundary failed';
  end if;
  update public.cg_products set stock=999 where id='cg-sql-check';
  if found then raise exception 'Non-admin modified stock'; end if;
end $$;

reset role;
do $$
begin
  begin
    update public.cg_orders set payment_status='paid' where id=current_setting('cgtest.card_id')::uuid;
    raise exception 'Manual card confirmation accepted';
  exception when raise_exception then if sqlerrm <> 'payment_unavailable' then raise; end if; end;
end $$;
set local role service_role;
do $$
declare card_id uuid := current_setting('cgtest.card_id')::uuid;
begin
  begin
    perform public.cg_mark_stripe_paid(card_id, 'cs_test_sql_check', 100);
    raise exception 'Wrong payment amount accepted';
  exception when invalid_parameter_value then null; end;
  perform public.cg_mark_stripe_paid(card_id, 'cs_test_sql_check', 1850);
  perform public.cg_mark_stripe_paid(card_id, 'cs_test_sql_check', 1850);
  if not exists(select from public.cg_orders where id=card_id and payment_status='paid')
    then raise exception 'Card payment not confirmed'; end if;
end $$;

reset role;
do $$
declare oid uuid := current_setting('cgtest.order_id')::uuid;
begin
  update public.cg_orders set status='shipped' where id=current_setting('cgtest.manual_id')::uuid;
  update public.cg_orders set status='cancelled' where id=current_setting('cgtest.manual_id')::uuid;
  update public.cg_orders set status='cancelled' where id=oid;
  update public.cg_orders set status='cancelled' where id=oid;
  if (select stock from public.cg_products where id='cg-sql-check') is distinct from 14 then
    raise exception 'Cancellation did not restore stock exactly once';
  end if;
  begin
    update public.cg_orders set status='confirmed' where id=oid;
    raise exception 'Cancelled order reopened';
  exception when raise_exception then if sqlerrm <> 'order_closed' then raise; end if; end;
  update public.cg_orders set delivery_fee=5,status='confirmed' where id=current_setting('cgtest.quote_id')::uuid;
  if not exists(select from public.cg_orders where id=current_setting('cgtest.quote_id')::uuid and total=20)
    then raise exception 'Quote not included in total'; end if;
end $$;
rollback;
