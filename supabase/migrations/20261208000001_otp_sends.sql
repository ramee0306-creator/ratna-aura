-- =====================================================================
-- WhatsApp OTP sign-in: limits on sending codes
-- =====================================================================
-- Every OTP is a paid WhatsApp message. To stop anyone from making the app send many of them ("SMS pumping"),
-- the send-otp function asks allow_otp_send() first: at most a few codes per number per day, and an overall
-- hourly cap. Only a one-way hash of the phone number is stored, and rows older than two days are removed.
-- =====================================================================

create table public.otp_sends (
  id         bigint generated always as identity primary key,
  phone_hash text not null check (phone_hash ~ '^[0-9a-f]{64}$'),
  sent_at    timestamptz not null default now()
);
create index otp_sends_phone on public.otp_sends (phone_hash, sent_at desc);
create index otp_sends_recent on public.otp_sends (sent_at desc);

comment on table public.otp_sends is 'When a sign-in code was sent to a (hashed) phone number. Used only for send limits.';

alter table public.otp_sends enable row level security;
revoke all on public.otp_sends from anon, authenticated;

-- true = send the code (and record it); false = a limit was reached.
create or replace function public.allow_otp_send(p_phone_hash text, p_max_per_day integer, p_max_per_hour integer)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  for_number integer;
  overall integer;
begin
  if p_phone_hash !~ '^[0-9a-f]{64}$' then
    raise exception 'bad phone hash';
  end if;
  -- One sender at a time, so two requests cannot both slip under a limit.
  perform pg_advisory_xact_lock(hashtext('otp_sends'));
  delete from public.otp_sends where sent_at < now() - interval '2 days';

  select count(*) into for_number from public.otp_sends
   where phone_hash = p_phone_hash and sent_at > now() - interval '24 hours';
  select count(*) into overall from public.otp_sends where sent_at > now() - interval '1 hour';
  if for_number >= p_max_per_day or overall >= p_max_per_hour then
    return false;
  end if;

  insert into public.otp_sends (phone_hash) values (p_phone_hash);
  return true;
end;
$$;

revoke execute on function public.allow_otp_send(text, integer, integer) from public, anon, authenticated;
grant execute on function public.allow_otp_send(text, integer, integer) to service_role;
