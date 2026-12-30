-- Apply once, before enabling v2 writes. Legacy rows retain NULLs.
begin;
alter table public.attempts
  add column client_submission_id uuid,
  add column submission jsonb,
  add constraint attempts_submission_pair check (
    (client_submission_id is null) = (submission is null)
  ),
  add constraint attempts_user_submission unique (user_id, client_submission_id);

create function public.record_submission(p_user uuid, p_body jsonb, p_score jsonb, p_valid boolean)
returns jsonb language plpgsql security invoker set search_path = pg_catalog as $$
declare
  submission_id uuid := (p_body->>'client_submission_id')::uuid;
  receipt public.attempts%rowtype;
begin
  -- Replays keep their original score, even after the lesson changes.
  select * into receipt from public.attempts
    where user_id = p_user and client_submission_id = submission_id;
  if not found then
    if not p_valid or not exists (
      select 1 from public.lessons where id = p_body->>'lesson_id'
      and encode(sha256(convert_to(content_json->>'targetText','UTF8')), 'hex') = p_body->>'target_sha256'
      for share
    ) then
      return '{"status":"invalid"}'::jsonb;
    end if;
    insert into public.attempts
      (user_id, lesson_id, client_submission_id, submission, wpm, accuracy, duration_seconds, verified)
    values
      (p_user, p_body->>'lesson_id', submission_id, p_body,
       (p_score->>'wpm')::integer, (p_score->>'accuracy')::numeric,
       (p_score->>'duration_seconds')::numeric, (p_score->>'verified')::boolean)
    on conflict (user_id,client_submission_id) do nothing returning * into receipt;
    if not found then
      select * into strict receipt from public.attempts
        where user_id = p_user and client_submission_id = submission_id;
    end if;
  end if;
  if receipt.submission is distinct from p_body then
    return '{"status":"conflict"}'::jsonb;
  end if;
  return jsonb_build_object('status','success','id',receipt.id,
    'client_submission_id',receipt.client_submission_id,'verified',receipt.verified);
end;
$$;
revoke all on function public.record_submission(uuid,jsonb,jsonb,boolean) from public, anon, authenticated;
grant execute on function public.record_submission(uuid,jsonb,jsonb,boolean) to service_role;
commit;
