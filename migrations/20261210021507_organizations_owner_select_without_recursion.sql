-- organizations_select_member read org_members, whose insert policy reads organizations: 42P17 recursion.
-- S1 has only owners, so the owner column is enough; member access comes with invitations (S3).
drop policy "organizations_select_member" on public.organizations;
create policy "organizations_select_owner" on public.organizations for select
  to authenticated using (owner_user_id = (select auth.uid()));
