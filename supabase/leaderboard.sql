-- Gemensam topp 10 per bana. Kör hela filen en gång i Supabase: SQL Editor → New query → Run.
-- Tabellen går bara att nå genom funktionerna nedan. Tiderna kontrolleras inte; en påhittad rad
-- tas bort för hand i Table Editor.

create table public.times (
  id uuid primary key default gen_random_uuid(),
  board text not null check (board ~ '^[a-z0-9]{1,32}(\.arcade)?$'),
  secret_hash text not null, -- spelarens hemliga nyckel, hashad, så att ingen annan kan ändra tiden
  name text not null check (char_length(name) between 1 and 16 and name = btrim(name) and name !~ '[[:cntrl:]]'),
  time double precision not null check (time > 0 and time <= 600),
  car text not null check (car ~ '^[a-z0-9-]{1,32}$'),
  run jsonb not null check (jsonb_typeof(run) = 'object' and octet_length(run::text) <= 1500000),
  created_at timestamptz not null default now(),
  unique (board, secret_hash)
);

alter table public.times enable row level security;
revoke all on public.times from anon, authenticated;

create function public.secret_hash(p_secret text)
returns text
language plpgsql
immutable
set search_path = ''
as $$
begin
  if p_secret is null or char_length(p_secret) not between 32 and 64 then
    raise exception 'ogiltig nyckel';
  end if;
  return encode(sha256(convert_to(p_secret, 'UTF8')), 'hex');
end;
$$;

-- En plats per spelare och bana. Falskt om spelaren redan har en lika bra eller bättre tid.
create function public.submit_time(p_board text, p_secret text, p_name text, p_car text, p_run jsonb)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_saved uuid;
begin
  insert into public.times as old (board, secret_hash, name, time, car, run)
  values (p_board, public.secret_hash(p_secret), p_name, (p_run ->> 'time')::double precision, p_car, p_run)
  on conflict (board, secret_hash) do update
    set name = excluded.name, time = excluded.time, car = excluded.car, run = excluded.run, created_at = now()
    where excluded.time < old.time
  returning id into v_saved;
  -- Bara de tio bästa sparas.
  delete from public.times
  where board = p_board
    and id not in (select id from public.times where board = p_board order by time, created_at limit 10);
  return v_saved is not null;
end;
$$;

create function public.rename_driver(p_secret text, p_name text)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.times set name = p_name where secret_hash = public.secret_hash(p_secret);
$$;

create function public.top_list(p_board text)
returns table (id uuid, name text, "time" double precision, car text)
language sql
stable
security definer
set search_path = ''
as $$
  select t.id, t.name, t.time, t.car from public.times t where t.board = p_board order by t.time, t.created_at limit 10;
$$;

create function public.ghost_run(p_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select run from public.times where id = p_id;
$$;

revoke all on function public.submit_time(text, text, text, text, jsonb) from public;
revoke all on function public.rename_driver(text, text) from public;
revoke all on function public.top_list(text) from public;
revoke all on function public.ghost_run(uuid) from public;
grant execute on function public.submit_time(text, text, text, text, jsonb) to anon, authenticated;
grant execute on function public.rename_driver(text, text) to anon, authenticated;
grant execute on function public.top_list(text) to anon, authenticated;
grant execute on function public.ghost_run(uuid) to anon, authenticated;
