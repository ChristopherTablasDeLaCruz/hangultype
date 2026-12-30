-- Candidate snapshots are deliberately separate from the public lesson catalog.
begin;
create schema curriculum;
revoke all on schema curriculum from public, anon, authenticated;
create table curriculum.versions (
  version_id text primary key,
  checksum text not null check(length(checksum) = 64),
  progression jsonb not null,
  staged_at timestamptz not null default now()
);
create table curriculum.lesson_revisions (
  version_id text not null references curriculum.versions,
  lesson_id text not null,
  order_index integer not null,
  lesson jsonb not null,
  primary key (version_id, lesson_id),
  unique (version_id, order_index)
);
commit;
