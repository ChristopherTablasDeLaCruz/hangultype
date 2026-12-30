-- Requires 001. Separate activities never grant lesson completion.
begin;
create table public.activity_attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  submission jsonb not null,
  client_submission_id uuid not null,
  verified boolean not null,
  created_at timestamptz not null default now(),
  unique(user_id,client_submission_id)
);
alter table public.activity_attempts enable row level security;
revoke all on public.activity_attempts from public,anon,authenticated;
grant select,insert on public.activity_attempts to service_role;
create policy activity_read on public.activity_attempts for select to service_role using (true);
create policy activity_write on public.activity_attempts for insert to service_role with check (true);
create index activity_replay on public.activity_attempts(user_id,created_at,id) where verified;
create function public.record_activity(p_user uuid,p_body jsonb,p_verified boolean)
returns jsonb language plpgsql security invoker set search_path=pg_catalog as $$
declare
  sid uuid := (p_body->>'client_submission_id')::uuid;
  saved public.activity_attempts%rowtype;
begin
  insert into public.activity_attempts(user_id,client_submission_id,submission,verified)
  values(p_user,sid,p_body,p_verified)
  on conflict(user_id,client_submission_id) do nothing returning * into saved;
  if not found then
    select * into strict saved from public.activity_attempts where user_id=p_user and client_submission_id=sid;
    if saved.submission is distinct from p_body then
      return '{"status":"conflict"}'::jsonb;
    end if;
  end if;
  return jsonb_build_object('status','success','id',saved.id,'verified',saved.verified,'client_submission_id',sid);
end;
$$;
revoke all on function public.record_activity(uuid,jsonb,boolean) from public,anon,authenticated;
grant execute on function public.record_activity(uuid,jsonb,boolean) to service_role;
create view public.practice_facts as
  select id,user_id,created_at,verified,submission from public.attempts where submission is not null
  union all
  select id,user_id,created_at,verified,submission from public.activity_attempts;
revoke all on public.practice_facts from public,anon,authenticated;
grant select on public.practice_facts to service_role;
commit;
