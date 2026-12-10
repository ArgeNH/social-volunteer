import { AuthForm } from '@/features/auth/auth-form'

export default function SignInPage() {
  return (
    <main className="flex flex-1 px-6 py-12">
      <AuthForm mode="signIn" />
    </main>
  )
}
