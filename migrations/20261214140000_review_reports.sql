-- Reports on reviews: report visible reviews, show them in the admin queue and let admins hide them.

-- Reviews RLS shows each user only their own, so the report policy asks through this helper.
create function public.review_is_public(p_id uuid) returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select exists (select 1 from public.reviews where id = p_id and hidden_at is null);
$$;
revoke execute on function public.review_is_public(uuid) from public, anon;
grant execute on function public.review_is_public(uuid) to authenticated;

alter policy "reports_insert_own" on public.reports with check (
  reporter_id = (select auth.uid())
  and (target_type <> 'opportunity' or target_id in (select id from public.opportunities))
  and (target_type <> 'review' or public.review_is_public(target_id))
);

-- For reviews, title is the comment, plus the rating and the reviewed organization.
drop function public.admin_open_reports();
create function public.admin_open_reports()
returns table (
  target_type public.report_target, target_id uuid, title text, count int,
  reasons public.report_reason[], details text[], first_reported_at timestamptz,
  rating smallint, organization_id uuid, organization_name text
)
language plpgsql stable security definer set search_path = public, pg_temp as $$
#variable_conflict use_column
begin
  if not exists (select 1 from public.profiles where user_id = (select auth.uid()) and is_admin) then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  return query
    select r.target_type, r.target_id, coalesce(o.title, rv.comment), count(*)::int,
      array_agg(distinct r.reason), coalesce(array_agg(r.details order by r.created_at) filter (where r.details is not null), '{}'),
      min(r.created_at), rv.rating, g.id, g.name
    from public.reports r
    left join public.opportunities o on r.target_type = 'opportunity' and o.id = r.target_id
    left join public.reviews rv on r.target_type = 'review' and rv.id = r.target_id
    left join public.organizations g on g.id = rv.organization_id
    where r.status = 'open'
    group by r.target_type, r.target_id, o.title, rv.comment, rv.rating, g.id, g.name
    order by count(*) desc, min(r.created_at);
end;
$$;
revoke execute on function public.admin_open_reports() from public, anon;
grant execute on function public.admin_open_reports() to authenticated;

-- 'dismiss' resolves the target's open reports without changes; 'hide' also hides the target.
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
      update public.opportunities set hidden_at = now(), status = 'closed' where id = p_target_id;
    else
      update public.reviews set hidden_at = now() where id = p_target_id;
    end if;
  end if;
  update public.reports
    set status = case p_action when 'hide' then 'actioned' else 'dismissed' end::public.report_status
    where target_type = p_target_type and target_id = p_target_id and status = 'open';
end;
$$;

-- The author keeps seeing a hidden review, marked as hidden.
drop function public.my_review_options();
create function public.my_review_options()
returns table (organization_id uuid, organization_name text, rating smallint, comment text, hidden boolean)
language sql stable security definer set search_path = public, pg_temp as $$
  select g.id, g.name, r.rating, r.comment, r.hidden_at is not null
  from public.organizations g
  left join public.reviews r on r.organization_id = g.id and r.volunteer_id = (select auth.uid())
  where exists (
    select 1 from public.applications a
    join public.opportunity_sessions s on s.id = a.session_id
    join public.opportunities o on o.id = s.opportunity_id
    where a.volunteer_id = (select auth.uid()) and o.org_id = g.id and a.hours > 0)
  order by g.name;
$$;
revoke execute on function public.my_review_options() from public, anon;
grant execute on function public.my_review_options() to authenticated;
