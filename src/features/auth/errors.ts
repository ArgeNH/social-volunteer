export type AuthErrorKey =
  | 'invalidCredentials'
  | 'passwordTooShort'
  | 'userExists'
  | 'emailNotVerified'
  | 'invalidLink'
  | 'network'
  | 'unknown'

const BY_CODE: Record<string, AuthErrorKey> = {
  INVALID_EMAIL_OR_PASSWORD: 'invalidCredentials',
  PASSWORD_TOO_SHORT: 'passwordTooShort',
  USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL: 'userExists',
  EMAIL_NOT_VERIFIED: 'emailNotVerified',
  INVALID_TOKEN: 'invalidLink',
  TOKEN_EXPIRED: 'invalidLink',
}

export function authErrorKey(
  err: { code?: string | undefined; status?: number | undefined } | null,
): AuthErrorKey | null {
  if (!err) return null
  if (err.status === 0) return 'network'
  return (err.code ? BY_CODE[err.code] : undefined) ?? 'unknown'
}
