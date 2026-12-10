-- Fictitious sample organizations (seed) belong to no user. Users still can't create owner-less rows:
-- organizations_insert_pending requires owner_user_id = auth.uid().
alter table public.organizations alter column owner_user_id drop not null;
