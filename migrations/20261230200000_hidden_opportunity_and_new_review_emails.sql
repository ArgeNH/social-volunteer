-- The owner hears when moderation hides one of their Opportunities and when a volunteer leaves a
-- Review for the first time (#135).

-- Hiding it again keeps the first date: it is the cycle of the notice, which goes out once.
create or replace function public.admin_resolve_reports(
  p_target_type public.report_target, p_target_id uuid, p_action text
) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if not exists (select 1 from public.profiles where user_id = (select auth.uid()) and is_admin) then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  if p_action not in ('dismiss', 'hide') then
    raise exception 'invalid_action' using errcode = '22023';
  end if;
  if p_action = 'hide' then
    if p_target_type = 'opportunity' then
      update public.opportunities set hidden_at = coalesce(hidden_at, now()), status = 'closed'
        where id = p_target_id;
    else
      update public.reviews set hidden_at = now() where id = p_target_id;
    end if;
  end if;
  update public.reports
    set status = case p_action when 'hide' then 'actioned' else 'dismissed' end::public.report_status
    where target_type = p_target_type and target_id = p_target_id and status = 'open';
end;
$$;

-- Nothing for an Unclaimed Organization: it has no owner.
create function public.opportunity_hidden_recipient(p_opportunity_id uuid)
returns table (cycle timestamptz, email text, locale text, org_name text, opportunity_title text)
language sql stable security definer set search_path = public, pg_temp as $$
  select o.hidden_at, u.email::text, coalesce(p.locale, 'es'), g.name, o.title
  from public.opportunities o
  join public.organizations g on g.id = o.org_id
  join auth."user" u on u.id = g.owner_user_id
  left join public.profiles p on p.user_id = g.owner_user_id
  where o.id = p_opportunity_id and o.hidden_at is not null;
$$;
revoke execute on function public.opportunity_hidden_recipient(uuid) from public, anon, authenticated;
grant execute on function public.opportunity_hidden_recipient(uuid) to service_role;

-- Gives the id of a new Review, and null when it only edits one: that says nothing to the owner.
drop function public.save_review(uuid, smallint, text);
create function public.save_review(p_org_id uuid, p_rating smallint, p_comment text)
returns uuid
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_uid text := (select auth.uid());
  v_id uuid;
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;
  if not exists (
    select 1 from public.applications a
    join public.opportunity_sessions s on s.id = a.session_id
    join public.opportunities o on o.id = s.opportunity_id
    join public.organizations g on g.id = o.org_id and g.status = 'verified'
    where a.volunteer_id = v_uid and o.org_id = p_org_id and a.hours > 0) then
    raise exception 'not_eligible' using errcode = '42501';
  end if;
  insert into public.reviews (organization_id, volunteer_id, rating, comment)
  values (p_org_id, v_uid, p_rating, nullif(btrim(p_comment), ''))
  on conflict (volunteer_id, organization_id) do nothing
  returning id into v_id;
  if v_id is null then
    update public.reviews
      set rating = p_rating, comment = nullif(btrim(p_comment), ''), updated_at = now()
      where volunteer_id = v_uid and organization_id = p_org_id;
  end if;
  return v_id;
end;
$$;
revoke execute on function public.save_review(uuid, smallint, text) from public, anon;
grant execute on function public.save_review(uuid, smallint, text) to authenticated;

create function public.review_created_recipient(p_review_id uuid)
returns table (cycle timestamptz, email text, locale text, org_name text, organization_id uuid)
language sql stable security definer set search_path = public, pg_temp as $$
  select r.created_at, u.email::text, coalesce(p.locale, 'es'), g.name, g.id
  from public.reviews r
  join public.organizations g on g.id = r.organization_id
  join auth."user" u on u.id = g.owner_user_id
  left join public.profiles p on p.user_id = g.owner_user_id
  where r.id = p_review_id;
$$;
revoke execute on function public.review_created_recipient(uuid) from public, anon, authenticated;
grant execute on function public.review_created_recipient(uuid) to service_role;
