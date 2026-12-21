-- Retain all existing settings and row policies. Only public storefront content
-- belongs in these fields. The API validates the bilingual banner schema.
alter table public.cg_settings
  drop constraint cg_settings_key_check,
  drop constraint cg_settings_check,
  add constraint cg_settings_key_check check (key in (
    'whatsapp','phone','address','hours','announcement_en','announcement_so',
    'hero_en','hero_so','hero_image','zaad','edahab','stripe_enabled',
    'home_config','wa_quote_en','wa_quote_so','wa_order_en','wa_order_so'
  )),
  add constraint cg_settings_check check (
    case
      when key = 'stripe_enabled' then jsonb_typeof(value) = 'boolean'
      when key = 'home_config' then jsonb_typeof(value) = 'string' and length(value #>> '{}') <= 18000
      when key in ('wa_quote_en','wa_quote_so','wa_order_en','wa_order_so')
        then jsonb_typeof(value) = 'string' and length(value #>> '{}') <= 750
      else jsonb_typeof(value) = 'string' and length(value::text) <= 4096
    end
  );
