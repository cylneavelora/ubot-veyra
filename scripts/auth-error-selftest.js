import {
  authErrorCode,
  isSessionPasswordNeeded,
  isPasswordHashInvalid
} from '../PyroUbot/core/helpers/auth-error.js'

const cases = [
  {
    name: 'mtcute 2FA represented as numeric 401 + typed class/message',
    error: {
      code: 401,
      message: 'SESSION_PASSWORD_NEEDED',
      name: 'SessionPasswordNeededError'
    },
    expected: 'SESSION_PASSWORD_NEEDED',
    passwordNeeded: true
  },
  {
    name: 'mtcute 2FA represented only as 401',
    error: { code: 401 },
    expected: '401',
    passwordNeeded: true
  },
  {
    name: 'wrong 2FA password',
    error: {
      code: 400,
      message: 'PASSWORD_HASH_INVALID',
      name: 'PasswordHashInvalidError'
    },
    expected: 'PASSWORD_HASH_INVALID',
    passwordInvalid: true
  },
  {
    name: 'bad OTP',
    error: {
      code: 400,
      message: 'PHONE_CODE_INVALID',
      name: 'PhoneCodeInvalidError'
    },
    expected: 'PHONE_CODE_INVALID'
  }
]

let failed = 0
for (const row of cases) {
  const code = authErrorCode(row.error)
  const need = isSessionPasswordNeeded(row.error)
  const badPass = isPasswordHashInvalid(row.error)

  const ok =
    code === row.expected &&
    need === Boolean(row.passwordNeeded) &&
    badPass === Boolean(row.passwordInvalid)

  console.log(`${ok ? 'OK' : 'FAIL'} ${row.name}: code=${code} need2fa=${need} badPass=${badPass}`)
  if (!ok) failed++
}

if (failed) process.exit(1)
