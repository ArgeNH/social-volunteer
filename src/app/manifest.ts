import type { MetadataRoute } from 'next'

import messages from '../../messages/es.json'

import { BRAND } from '@/lib/brand'
import { OG_PALETTE } from '@/lib/og-card'

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: BRAND,
    short_name: BRAND,
    description: messages.meta.description,
    lang: 'es',
    start_url: '/',
    // Gives home-screen shortcuts the icon without turning the site into an installed app.
    display: 'browser',
    background_color: OG_PALETTE.paper,
    theme_color: OG_PALETTE.indigo,
    icons: [
      { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
      {
        src: '/icons/icon-maskable-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'maskable',
      },
    ],
  }
}
