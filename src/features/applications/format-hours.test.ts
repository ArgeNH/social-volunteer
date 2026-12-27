import { createFormatter, createTranslator } from 'next-intl'
import { expect, test } from 'vitest'

import en from '../../../messages/en.json'
import es from '../../../messages/es.json'

import { formatHours } from './format-hours'

test('formats decimal hours with locale separator', () => {
  expect(formatHours(2.5, createFormatter({ locale: 'es' }))).toBe('2,5')
  expect(formatHours(2.5, createFormatter({ locale: 'en' }))).toBe('2.5')
  expect(formatHours(2.25, createFormatter({ locale: 'es' }))).toBe('2,25')
  expect(formatHours(2.25, createFormatter({ locale: 'en' }))).toBe('2.25')
})

test('formats whole hours without decimals', () => {
  expect(formatHours(3, createFormatter({ locale: 'es' }))).toBe('3')
  expect(formatHours(3, createFormatter({ locale: 'en' }))).toBe('3')
})

test('renders org panel and volunteer confirmed hours messages in es and en', () => {
  const esFormat = createFormatter({ locale: 'es' })
  const enFormat = createFormatter({ locale: 'en' })
  const tEs = createTranslator({ locale: 'es', messages: es, namespace: 'hours' })
  const tEn = createTranslator({ locale: 'en', messages: en, namespace: 'hours' })

  expect(tEs('confirmed', { hours: formatHours(2.5, esFormat) })).toBe('2,5 h confirmadas')
  expect(tEn('confirmed', { hours: formatHours(2.5, enFormat) })).toBe('2.5 h confirmed')
  expect(tEs('mine', { hours: formatHours(2.5, esFormat) })).toBe('Horas confirmadas: 2,5 h')
  expect(tEn('mine', { hours: formatHours(2.5, enFormat) })).toBe('Confirmed hours: 2.5 h')

  expect(tEs('confirmed', { hours: formatHours(3, esFormat) })).toBe('3 h confirmadas')
  expect(tEn('confirmed', { hours: formatHours(3, enFormat) })).toBe('3 h confirmed')
  expect(tEs('mine', { hours: formatHours(3, esFormat) })).toBe('Horas confirmadas: 3 h')
  expect(tEn('mine', { hours: formatHours(3, enFormat) })).toBe('Confirmed hours: 3 h')
})
