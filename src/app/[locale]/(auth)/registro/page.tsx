import { AuthForm } from '@/features/auth/auth-form'

export default function SignUpPage() {
  return (
    <main className="flex flex-1 px-6 py-12">
      <AuthForm mode="signUp" />
    </main>
  )
}
