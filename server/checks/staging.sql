-- Run after 001, 002 and 004. Each returned row needs operator review.
-- Only catalog metadata and privilege checks are read.
with browser(role_name) as (values ('anon'), ('authenticated')),
checks(issue) as (
  select role_name || ' can execute record_submission'
  from browser
  where has_function_privilege(role_name, 'public.record_submission(uuid,jsonb,jsonb,boolean)', 'execute')
  union all
  select role_name || ' can execute record_activity'
  from browser
  where has_function_privilege(role_name,'public.record_activity(uuid,jsonb,boolean)','execute')
  union all
  select role_name || ' can access ' || relation
  from browser cross join (values ('public.practice_facts'),('public.activity_attempts')) as protected(relation)
  where has_any_column_privilege(role_name,relation,'select,insert,update,references')
     or has_table_privilege(role_name,relation,'delete,truncate,trigger')
  union all
  select 'Row security disabled on public.activity_attempts'
  where not (select relrowsecurity from pg_class where oid='public.activity_attempts'::regclass)
  union all
  select 'Service role cannot execute record_activity'
  where not has_function_privilege('service_role','public.record_activity(uuid,jsonb,boolean)','execute')
  union all
  select role_name || ' can access curriculum staging'
  from browser where has_schema_privilege(role_name,'curriculum','usage')
  union all
  select role_name || ' has direct attempt write privileges'
  from browser
  where has_any_column_privilege(role_name,'public.attempts','insert,update')
     or has_table_privilege(role_name,'public.attempts','delete,truncate')
  union all
  select role_name || ' can read attempt columns, review row policies'
  from browser where has_any_column_privilege(role_name,'public.attempts','select')
  union all
  select 'Row security disabled on public.attempts'
  where not (select relrowsecurity from pg_class where oid='public.attempts'::regclass)
  union all
  select 'Service role missing ' || operation || ' on ' || relation
  from (values ('public.lessons','select'),('public.lessons','update'),
               ('public.practice_facts','select'),('public.activity_attempts','select'),
               ('public.activity_attempts','insert'),('public.attempts','select'),('public.attempts','insert')) as required(relation,operation)
  where not has_table_privilege('service_role',relation,operation)
  union all
  select 'Service role cannot execute record_submission'
  where not has_function_privilege('service_role','public.record_submission(uuid,jsonb,jsonb,boolean)','execute')
)
select issue from checks order by issue;
