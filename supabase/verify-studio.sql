-- Exercise the new setting limits in a rollback-only transaction.
begin;
insert into public.cg_settings(key,value) values
  ('home_config', to_jsonb(repeat('x',18000))),
  ('wa_order_en', to_jsonb(repeat('x',750))),
  ('wa_quote_so', to_jsonb(repeat('x',750)))
on conflict (key) do update set value=excluded.value;
do $$
begin
  begin
    update public.cg_settings set value = to_jsonb(repeat('x',751)) where key='wa_quote_so';
    raise exception 'Long template accepted';
  exception when check_violation then null; end;
  begin
    update public.cg_settings set value = 'false'::jsonb where key='home_config';
    raise exception 'Invalid banner type accepted';
  exception when check_violation then null; end;
  begin
    insert into public.cg_settings(key,value) values ('private_setting', '""');
    raise exception 'Unexpected setting accepted';
  exception when check_violation then null; end;
end $$;
set local role anon;
do $$
begin
  begin
    update public.cg_settings set value = '""' where key='home_config';
    if found then raise exception 'Anonymous settings update succeeded'; end if;
  exception when insufficient_privilege then null; end;
end $$;
rollback;
