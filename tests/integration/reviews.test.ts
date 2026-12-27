import { afterAll, beforeAll, describe, expect, test } from 'vitest'

import { adminSql, anon, deleteCreatedUsers, newUser } from './helpers'

type User = Awaited<ReturnType<typeof newUser>>

let owner: User
let admin: User
let orgId: string
const orgIds: string[] = []

function one(sql: string): string {
  const row = (JSON.parse(adminSql(sql)) as Record<string, string>[])[0]
  const value = row && Object.values(row)[0]
  if (value === undefined) throw new Error(`no row: ${sql}`)
  return value
}

function makeOrg(ownerId: string, name: string): string {
  const id = one(
    `insert into public.organizations (owner_user_id, name, legal_id, description, city, region, status, verified_at)
     values ('${ownerId}', '${name}', '900123456-7', 'Prueba', 'Bogotá', 'Bogotá D.C.', 'verified', now())
     returning id`,
  )
  orgIds.push(id)
  return id
}

/** An approved application on an ended session of the org; hours null means not yet confirmed. */
function participate(volunteerId: string, hours: number | null, org = orgId): string {
  return one(
    `with o as (
       insert into public.opportunities
         (org_id, title, description, cause, is_remote, schedule_type, duration_hours, auto_approve, status)
       values ('${org}', 'Jornada de reseñas', 'Prueba', 'environment', true, 'one_off', 3, true, 'published')
       returning id),
     s as (
       insert into public.opportunity_sessions (opportunity_id, starts_at, ends_at, spots_total)
       select id, now() - interval '1 day', now() - interval '21 hours', 5 from o returning id)
     insert into public.applications (session_id, volunteer_id, status, hours)
     select id, '${volunteerId}', 'approved', ${hours === null ? 'null' : String(hours)} from s returning id`,
  )
}

async function save(u: User, rating: number, comment = '', org = orgId) {
  return u.client.rpc('save_review', { p_org_id: org, p_rating: rating, p_comment: comment })
}

async function publicReviews(org = orgId) {
  const { data, error } = await anon().rpc('organization_reviews', { p_org_id: org })
  if (error) throw new Error(JSON.stringify(error))
  return data
}

beforeAll(async () => {
  owner = await newUser('reviewowner')
  admin = await newUser('reviewadmin')
  adminSql(
    `insert into public.profiles (user_id, is_admin) values ('${admin.id}', true)
     on conflict (user_id) do update set is_admin = true`,
  )
  orgId = makeOrg(owner.id, 'Org reseñas')
})

afterAll(() => {
  try {
    adminSql(`delete from public.reports where target_type = 'review'`)
    for (const id of orgIds) {
      adminSql(
        `delete from public.reviews where organization_id = '${id}';
         delete from public.applications where session_id in (
           select s.id from public.opportunity_sessions s
           join public.opportunities o on o.id = s.opportunity_id where o.org_id = '${id}');
         delete from public.organizations where id = '${id}'`,
      )
    }
  } finally {
    deleteCreatedUsers()
  }
})

describe('reviews', () => {
  test('a volunteer with confirmed hours reviews the organization and it is public as "Name I."', async () => {
    const v = await newUser('reviewer')
    participate(v.id, 2)
    const options = await v.client.rpc('my_review_options')
    expect(options.data).toEqual([
      {
        organization_id: orgId,
        organization_name: 'Org reseñas',
        rating: null,
        comment: null,
        hidden: false,
      },
    ])

    expect((await save(v, 5, '¡Muy bien organizado!')).error).toBeNull()

    const mine = (await publicReviews()).find((r) => r.comment === '¡Muy bien organizado!')
    expect(mine).toMatchObject({ rating: 5, author_name: 'Test R.' })
  })

  test('public reviews sign with the account first name and last-name initial, ignoring display_name', async () => {
    const ana = await newUser('reviewana', 'Ana Martínez')
    adminSql(
      `insert into public.profiles (user_id, display_name) values ('${ana.id}', 'Anita')
       on conflict (user_id) do update set display_name = 'Anita'`,
    )
    participate(ana.id, 2)
    expect((await save(ana, 5, 'Reseña de Ana')).error).toBeNull()

    const review = (await publicReviews()).find((r) => r.comment === 'Reseña de Ana')
    expect(review).toMatchObject({ rating: 5, author_name: 'Ana M.' })
  })

  test('public reviews show a single-word account name as-is without an initial', async () => {
    const valentina = await newUser('reviewsingle', 'Valentina')
    participate(valentina.id, 2)
    expect((await save(valentina, 4, 'Reseña de un solo nombre')).error).toBeNull()

    const review = (await publicReviews()).find((r) => r.comment === 'Reseña de un solo nombre')
    expect(review).toMatchObject({ rating: 4, author_name: 'Valentina' })
  })

  test('without confirmed hours above zero the database refuses the review', async () => {
    const none = await newUser('reviewnone')
    const unconfirmed = await newUser('reviewunconfirmed')
    participate(unconfirmed.id, null)
    const noShow = await newUser('reviewnoshow')
    participate(noShow.id, 0)
    const elsewhere = await newUser('reviewelsewhere')
    participate(elsewhere.id, 3, makeOrg((await newUser('revieworg2')).id, 'Otra org reseñas'))

    for (const u of [none, unconfirmed, noShow, elsewhere]) {
      expect((await save(u, 4)).error?.message).toContain('not_eligible')
    }
    expect((await noShow.client.rpc('my_review_options')).data).toEqual([])
  })

  test('an organization that is not verified shows no reviews and accepts none', async () => {
    const org = makeOrg((await newUser('reviewunverifiedorg')).id, 'Org sin verificar reseñas')
    const v = await newUser('reviewunverified')
    participate(v.id, 2, org)
    expect((await save(v, 4, 'Antes de suspender', org)).error).toBeNull()

    adminSql(`update public.organizations set status = 'pending' where id = '${org}'`)

    expect(await publicReviews(org)).toEqual([])
    expect((await v.client.rpc('my_review_options')).data).toEqual([])
    expect((await save(v, 5, 'Después', org)).error?.message).toContain('not_eligible')
  })

  test('a rating outside 1 to 5 is refused', async () => {
    const v = await newUser('reviewrange')
    participate(v.id, 1)
    expect((await save(v, 0)).error).not.toBeNull()
    expect((await save(v, 6)).error).not.toBeNull()
  })

  test('one review per volunteer and organization; saving again edits it', async () => {
    const v = await newUser('reviewedit')
    participate(v.id, 2)
    expect((await save(v, 2, 'Primera versión')).error).toBeNull()
    expect((await save(v, 4, 'Versión corregida')).error).toBeNull()

    const { data } = await v.client.from('reviews').select('rating, comment')
    expect(data).toEqual([{ rating: 4, comment: 'Versión corregida' }])
    const comments = (await publicReviews()).map((r) => r.comment)
    expect(comments).toContain('Versión corregida')
    expect(comments).not.toContain('Primera versión')
  })

  test('the review stays visible after the hours are corrected to zero', async () => {
    const v = await newUser('reviewstays')
    const app = participate(v.id, 3)
    expect((await save(v, 1, 'Se queda')).error).toBeNull()

    adminSql(`update public.applications set hours = 0 where id = '${app}'`)

    expect((await publicReviews()).map((r) => r.comment)).toContain('Se queda')
    // Editing re-checks eligibility.
    expect((await save(v, 3, 'Ya no puedo')).error?.message).toContain('not_eligible')
  })

  test('the organization can neither change nor delete reviews', async () => {
    const v = await newUser('reviewvictim')
    participate(v.id, 2)
    expect((await save(v, 1, 'Mala experiencia')).error).toBeNull()

    await owner.client.from('reviews').delete().eq('organization_id', orgId)
    await owner.client.from('reviews').update({ rating: 5 }).eq('organization_id', orgId)

    expect((await publicReviews()).find((r) => r.comment === 'Mala experiencia')?.rating).toBe(1)
  })

  test('hidden reviews are not public', async () => {
    const v = await newUser('reviewhidden')
    participate(v.id, 2)
    expect((await save(v, 3, 'Oculta')).error).toBeNull()

    adminSql(`update public.reviews set hidden_at = now() where comment = 'Oculta'`)

    expect((await publicReviews()).map((r) => r.comment)).not.toContain('Oculta')
  })

  test("a signed-in user reports someone else's review once, with the same rules", async () => {
    const v = await newUser('reviewreported')
    participate(v.id, 2)
    expect((await save(v, 1, 'Reportable')).error).toBeNull()
    const id = (await publicReviews()).find((r) => r.comment === 'Reportable')?.id ?? ''

    const u = await newUser('reviewreporter')
    const report = (reason: string, details?: string) =>
      u.client.from('reports').insert({
        target_type: 'review',
        target_id: id,
        reason,
        ...(details === undefined ? {} : { details }),
      } as never)
    expect((await report('other')).error).not.toBeNull()
    expect((await report('inappropriate')).error).toBeNull()
    expect((await report('scam')).error).not.toBeNull()
    const { error: anonError } = await anon()
      .from('reports')
      .insert({ target_type: 'review', target_id: id, reporter_id: u.id, reason: 'scam' })
    expect(anonError).not.toBeNull()
    // Only existing, visible reviews can be reported.
    const { error: ghost } = await u.client
      .from('reports')
      .insert({ target_type: 'review', target_id: crypto.randomUUID(), reason: 'scam' })
    expect(ghost).not.toBeNull()
  })

  test('hiding a reported review removes it from the list and the average for everyone but its author', async () => {
    const v = await newUser('reviewabusive')
    participate(v.id, 2)
    expect((await save(v, 1, 'Abusiva')).error).toBeNull()
    const id = (await publicReviews()).find((r) => r.comment === 'Abusiva')?.id ?? ''
    for (const name of ['reviewrepa', 'reviewrepb']) {
      const u = await newUser(name)
      await u.client
        .from('reports')
        .insert({ target_type: 'review', target_id: id, reason: 'inappropriate' })
    }

    const { data: queue } = await admin.client.rpc('admin_open_reports')
    expect(queue?.find((r) => r.target_id === id)).toMatchObject({
      target_type: 'review',
      count: 2,
      title: 'Abusiva',
      rating: 1,
      organization_id: orgId,
      organization_name: 'Org reseñas',
    })

    const hide = { p_target_type: 'review', p_target_id: id, p_action: 'hide' } as const
    expect((await owner.client.rpc('admin_resolve_reports', hide)).error).not.toBeNull()
    expect((await admin.client.rpc('admin_resolve_reports', hide)).error).toBeNull()

    expect(
      (await admin.client.rpc('admin_open_reports')).data?.some((r) => r.target_id === id),
    ).toBe(false)
    // The average is computed from this same list.
    expect((await publicReviews()).some((r) => r.id === id)).toBe(false)
    expect(
      (
        await (await newUser('reviewother')).client.rpc('organization_reviews', { p_org_id: orgId })
      ).data?.some((r) => r.id === id),
    ).toBe(false)

    // The author still sees it, marked hidden, and editing does not bring it back.
    const mine = async () =>
      (await v.client.rpc('my_review_options')).data?.find((o) => o.organization_id === orgId)
    expect(await mine()).toMatchObject({ comment: 'Abusiva', hidden: true })
    expect((await save(v, 2, 'Editada')).error).toBeNull()
    expect(await mine()).toMatchObject({ comment: 'Editada', hidden: true })
    expect((await publicReviews()).some((r) => r.id === id)).toBe(false)
  })
})
