-- =====================================================================
-- Credit packs bought on the website payment page (Earlycaves)
-- =====================================================================
-- Earlycaves calls the earlycaves function after each successful payment. The function finds the Ratna Aura
-- account by the buyer's e-mail or mobile number and adds the credits once per payment (reference = the UTR).
-- Payments it cannot match stay "unmatched" and are listed in the admin panel, to be credited by hand.
-- Amount → credits comes from app_settings.web_packs.
-- =====================================================================

create table public.web_payments (
  id          uuid primary key default gen_random_uuid(),
  provider    text not null check (provider in ('earlycaves')),
  reference   text not null check (char_length(reference) between 1 and 100),
  amount_inr  numeric(10, 2) not null,
  name        text check (char_length(name) <= 200),
  email       text check (char_length(email) <= 320),
  phone       text check (char_length(phone) <= 20),
  status      text not null check (status in ('credited', 'unmatched', 'unknown_amount')),
  user_id     uuid references public.profiles (id) on delete set null,
  credits     integer,
  created_at  timestamptz not null default now(),
  unique (provider, reference)
);
create index web_payments_recent on public.web_payments (created_at desc);

comment on table public.web_payments is 'Website (Earlycaves) payments for credit packs. Written and read only by server functions.';

alter table public.web_payments enable row level security;
revoke all on public.web_payments from anon, authenticated;

-- Amount paid on the website → credits added. Change in the admin panel or here.
insert into public.app_settings (key, value) values
  ('web_packs', '[{"amountInr": 70, "credits": 10}]')
on conflict (key) do nothing;
