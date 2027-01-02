'use server'

import { revalidatePath } from 'next/cache'
import { hasLocale } from 'next-intl'
import { z } from 'zod'

import { notifyOrganizationReceived } from './notify'
import { organizationProfileSchema, organizationSchema } from './schema'

import { notifyAdmins } from '@/features/admin/notify'
import { redirect } from '@/i18n/navigation'
import { routing, type Locale } from '@/i18n/routing'
import { userBackend } from '@/lib/backend/server'

/** `errors` maps a field name (or `form`) to a key under `organization.errors`. */
export interface FormState {
  ok: boolean
  errors?: Record<string, string>
}

const str = (form: FormData, key: string): string => {
  const v = form.get(key)
  return typeof v === 'string' ? v : ''
}

// next-intl's getLocale() is not available inside Server Actions, so the form sends it.
const localeOf = (form: FormData): Locale => {
  const v = str(form, 'locale')
  return hasLocale(routing.locales, v) ? v : routing.defaultLocale
}

const fieldsOf = (form: FormData) => ({
  name: str(form, 'name'),
  legal_id: str(form, 'legal_id'),
  website: str(form, 'website'),
  socials: {
    instagram: str(form, 'instagram'),
    facebook: str(form, 'facebook'),
    x: str(form, 'x'),
  },
  description: str(form, 'description'),
  city: str(form, 'city'),
  region: str(form, 'region'),
  contact_role: str(form, 'contact_role'),
  contact_phone: str(form, 'contact_phone'),
})

function fieldErrors(issues: { path: PropertyKey[] }[]): FormState {
  const errors: Record<string, string> = {}
  for (const { path } of issues) {
    // socials.instagram is shown under the instagram input.
    const field = String(path.at(-1))
    errors[field] = field
  }
  return { ok: false, errors }
}

export async function registerOrganization(_prev: FormState, form: FormData): Promise<FormState> {
  const parsed = organizationSchema.safeParse(fieldsOf(form))
  if (!parsed.success) return fieldErrors(parsed.error.issues)
  const locale = localeOf(form)
  const client = await userBackend(locale)
  if (!client) return { ok: false, errors: { form: 'session' } }
  const { website, ...rest } = parsed.data
  const { data, error } = await client
    .from('organizations')
    .insert({ ...rest, website: website ?? null })
    .select('id')
    .single()
  // unique(owner_user_id): this user already registered one.
  if (error)
    return {
      ok: false,
      errors: { form: error.code === 'WRITE_CONFLICT' ? 'duplicate' : 'unknown' },
    }
  await Promise.all([notifyAdmins('organization', data.id), notifyOrganizationReceived(data.id)])
  redirect({ href: '/organizacion', locale })
  return { ok: true }
}

export async function resubmitOrganization(_prev: FormState, form: FormData): Promise<FormState> {
  const orgId = z.uuid().safeParse(form.get('org_id'))
  if (!orgId.success) return { ok: false, errors: { form: 'unknown' } }
  const parsed = organizationSchema.safeParse(fieldsOf(form))
  if (!parsed.success) return fieldErrors(parsed.error.issues)
  const locale = localeOf(form)
  const client = await userBackend(locale)
  if (!client) return { ok: false, errors: { form: 'session' } }
  const d = parsed.data
  // The SQL function checks ownership and the rejected status; the id is not trusted.
  const { error } = await client.rpc('resubmit_organization', {
    p_org_id: orgId.data,
    p_name: d.name,
    p_legal_id: d.legal_id,
    // shortcut: generated Args type p_website as non-null, so "no website" is stored as ''.
    p_website: d.website ?? '',
    p_socials: d.socials,
    p_description: d.description,
    p_city: d.city,
    p_region: d.region,
    p_contact_role: d.contact_role,
    p_contact_phone: d.contact_phone,
  })
  if (error) return { ok: false, errors: { form: 'unknown' } }
  await Promise.all([
    notifyAdmins('organization', orgId.data),
    notifyOrganizationReceived(orgId.data),
  ])
  redirect({ href: '/organizacion', locale })
  return { ok: true }
}

/** Saves what a verified organization shows in public. Its name and NIT are not even read. */
export async function updateOrganization(_prev: FormState, form: FormData): Promise<FormState> {
  const orgId = z.uuid().safeParse(form.get('org_id'))
  if (!orgId.success) return { ok: false, errors: { form: 'unknown' } }
  const parsed = organizationProfileSchema.safeParse(fieldsOf(form))
  if (!parsed.success) return fieldErrors(parsed.error.issues)
  const client = await userBackend(localeOf(form))
  if (!client) return { ok: false, errors: { form: 'session' } }
  const { website, ...rest } = parsed.data
  // RLS only lets its owner through, so the id is not trusted: for anyone else there is no row.
  const { error } = await client
    .from('organizations')
    .update({ ...rest, website: website ?? null })
    .eq('id', orgId.data)
    .eq('status', 'verified')
    .select('id')
    .single()
  if (error) return { ok: false, errors: { form: 'unknown' } }
  revalidatePath('/', 'layout')
  return { ok: true }
}
