-- Each product retains its original cover. The ordered list contains only
-- additional photos and shares the product's existing read/write policies.
create function cg_private.valid_product_gallery(cover text, photos text[])
returns boolean language sql immutable strict security invoker
set search_path = '' as $$
  select cardinality(photos) <= 9
    and (cardinality(photos) = 0 or (array_ndims(photos) = 1 and array_lower(photos, 1) = 1))
    and cardinality(photos) = (select count(distinct url) from unnest(photos) as p(url))
    and not exists (
      select 1 from unnest(photos) as p(url)
      where url = cover or length(url) > 2048 or url ~ '[[:space:][:cntrl:]]' or strpos(url, chr(92)) > 0
        or not (url ~* '^/images/shop/[a-z0-9_-]+[.](webp|png|jpe?g|avif)$'
          or url ~* '^https://[^/?#@]+([/?#]|$)')
    )
$$;
revoke all on function cg_private.valid_product_gallery(text,text[]) from public, anon;
grant execute on function cg_private.valid_product_gallery(text,text[]) to authenticated, service_role;

alter table public.cg_products
  add column gallery text[] not null default '{}',
  add constraint cg_products_gallery_photos check (cg_private.valid_product_gallery(image, gallery));

comment on column public.cg_products.gallery is 'Up to nine ordered alternate product photos, excluding the image cover.';
notify pgrst, 'reload schema';
