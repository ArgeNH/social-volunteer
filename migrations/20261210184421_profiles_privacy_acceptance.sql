-- Ley 1581: record when the user accepted the privacy notice. Set once, never rewritten (no update grant).
alter table public.profiles add column privacy_accepted_at timestamptz;

grant insert (privacy_accepted_at) on public.profiles to authenticated;
