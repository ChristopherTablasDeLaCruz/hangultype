-- Optional covering order for replay. Apply after 001, outside a transaction.
create index concurrently if not exists attempts_dashboard_owner_order
on public.attempts (user_id, created_at, id)
where verified and submission is not null;
