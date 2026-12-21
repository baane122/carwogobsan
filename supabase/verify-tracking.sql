-- Run as a single transaction with a privileged local database connection.
begin;
insert into public.cg_categories(id, slug, name_en) values('cg-gps-test','cg-gps-test','GPS test');
insert into public.cg_products(id, category_id, name_en, image, price, stock)
  values('cg-gps-test','cg-gps-test','GPS test','/images/logo.jpg',4,10);
insert into public.cg_delivery_zones(id,city,fee) values('cg-gps-test','GPS test',0);

set local role anon;
do $$
declare
  payload jsonb := jsonb_build_object(
    'customer_name','Tracking test','customer_phone','+000000000005',
    'delivery_option','delivery','zone_id','cg-gps-test','address','Test road',
    'items','[{"product_id":"cg-gps-test","quantity":1,"price":4}]'::jsonb,
    'delivery_fee',0,'payment_method','cash','idempotency_key',gen_random_uuid()
  );
  receipt jsonb;
begin
  if has_table_privilege('anon','public.cg_tracking','select')
    or has_table_privilege('authenticated','public.cg_tracking','select')
    or has_table_privilege('anon','public.cg_tracking','insert')
    or has_table_privilege('authenticated','public.cg_tracking','update')
    then raise exception 'tracking grants too broad'; end if;
  begin
    perform public.cg_create_order(payload||'{"destination_lat":12}');
    raise exception 'incomplete pair accepted';
  exception when invalid_parameter_value then null; end;
  begin
    perform public.cg_create_order(payload||'{"destination_lat":92,"destination_lng":42}');
    raise exception 'invalid position accepted';
  exception when invalid_parameter_value then null; end;
  payload := payload||'{"destination_lat":10,"destination_lng":43}';
  receipt := public.cg_create_order(payload);
  if receipt <> public.cg_create_order(payload) then raise exception 'order mismatch'; end if;
  perform set_config('cgtest.gps_oid',receipt->>'id',true);
end $$;
reset role;
set local role service_role;
do $$
declare oid uuid := current_setting('cgtest.gps_oid')::uuid;
begin
  if not exists(select from public.cg_tracking where order_id=oid and destination_lat=10 and destination_lng=43)
    then raise exception 'missing destination'; end if;
  insert into public.cg_tracking(order_id,driver_version,driver_expires_at)
    values(oid,gen_random_uuid(),now()+interval '8 hours')
    on conflict (order_id) do update set driver_version=excluded.driver_version,driver_expires_at=excluded.driver_expires_at;
  update public.cg_tracking set driver_lat=10,driver_lng=43,driver_accuracy=12,driver_updated_at=now() where order_id=oid;
  if not exists(select from public.cg_tracking where order_id=oid and driver_lat=10 and destination_lat=10)
    then raise exception 'missing driver position'; end if;
  update public.cg_tracking set driver_version=gen_random_uuid() where order_id=oid;
  if exists(select from public.cg_tracking where order_id=oid and driver_lat is not null)
    then raise exception 'rider location survived reassignment'; end if;
  update public.cg_tracking set driver_version=null where order_id=oid;
  update public.cg_tracking set eta_minutes=30,eta_updated_at=now() where order_id=oid;
  update public.cg_orders set status='delivered' where id=oid;
  if exists(select from public.cg_tracking where order_id=oid)
    then raise exception 'tracking survived delivery'; end if;
  begin
    insert into public.cg_tracking(order_id) values(oid);
    raise exception 'terminal order tracking recreated';
  exception when raise_exception then if sqlerrm <> 'order_closed' then raise; end if; end;
end $$;
rollback;
