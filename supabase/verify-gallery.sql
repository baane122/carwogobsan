-- Rollback-only check. The two examples never become storefront inventory.
begin;
set local statement_timeout = '15s';
insert into public.cg_categories(id,slug,name_en) values ('cg-gallery-check','cg-gallery-check','Gallery test');
insert into public.cg_products(id,category_id,name_en,image,price,active) values
  ('cg-gallery-check','cg-gallery-check','Gallery check','/images/shop/1.webp',1,true),
  ('cg-gallery-hidden','cg-gallery-check','Gallery hidden','/images/shop/1.webp',1,false);
do $$
declare
  invalid text[];
begin
  if (select gallery from public.cg_products where id='cg-gallery-check') is distinct from '{}'::text[] then
    raise exception 'Cover-only defaults failed';
  end if;
  for invalid in select choices from (values
    (array['/images/shop/1.webp']),
    (array['/images/shop/2.webp','/images/shop/2.webp']),
    (array[null]::text[]),
    (array['javascript:invalid']),
    (array['https://username@example.org/angle.jpg']),
    (array['//example.org/angle.jpg']),
    (array['/images/shop/../angle.jpg']),
    (array(select '/images/shop/' || n || '.webp' from generate_series(2,11) as n))
  ) as tests(choices) loop
    begin
      update public.cg_products set gallery=invalid where id='cg-gallery-check';
      raise exception 'Invalid gallery accepted';
    exception when check_violation then null;
    end;
  end loop;
end $$;
update public.cg_products set gallery=array['/images/shop/2.webp','https://example.org/angle.jpg'] where id='cg-gallery-check';
update public.cg_products set image='/images/shop/2.webp',gallery=array['https://example.org/angle.jpg','/images/shop/1.webp'] where id='cg-gallery-check';
update public.cg_products set stock=4 where id='cg-gallery-check';
set local role anon;
do $$
begin
  if (select gallery from public.cg_products where id='cg-gallery-check') is distinct from array['https://example.org/angle.jpg','/images/shop/1.webp'] then
    raise exception 'Gallery order or visibility failed';
  end if;
  if exists(select from public.cg_products where id='cg-gallery-hidden') then
    raise exception 'A draft was visible';
  end if;
  begin
    update public.cg_products set gallery='{}' where id='cg-gallery-check';
    if found then raise exception 'Public gallery update succeeded'; end if;
  exception when insufficient_privilege then null; end;
end $$;
reset role;
rollback;
