import { Link } from '@/i18n/navigation'

// Replaced by the landing page in Task 4.
export default function Home() {
  return (
    <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">
      <Link href="/buscar">Buscar voluntariados</Link>
    </main>
  )
}
