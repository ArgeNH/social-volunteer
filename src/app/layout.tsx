import type { Metadata } from 'next'
import { Atkinson_Hyperlegible, Familjen_Grotesk } from 'next/font/google'

import './globals.css'

const display = Familjen_Grotesk({
  variable: '--font-display',
  subsets: ['latin'],
  weight: ['500', '700'],
})

const body = Atkinson_Hyperlegible({
  variable: '--font-body',
  subsets: ['latin'],
  weight: ['400', '700'],
})

export const metadata: Metadata = {
  title: 'Cerca',
  description: 'Voluntariados cerca de ti en Bogotá',
}

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="es" className={`${display.variable} ${body.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">{children}</body>
    </html>
  )
}
