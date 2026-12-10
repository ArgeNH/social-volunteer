-- Verification vouches for a name and legal id: owners can't change them afterwards
-- (otherwise a verified org could rename itself to another NGO). Admins change them server-side.
revoke update (name, legal_id) on public.organizations from authenticated;
