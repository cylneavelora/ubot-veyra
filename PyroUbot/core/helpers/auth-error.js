function clean(value) {
  if (value === undefined || value === null) return ''
  return String(value).trim()
}

function upper(value) {
  return clean(value).toUpperCase()
}

export function authRpcStatus(error) {
  const candidates = [
    error?.rpcError?.errorCode,
    error?.errorCode,
    error?.statusCode,
    error?.status,
    error?.code,
    error?.cause?.code
  ]

  for (const value of candidates) {
    const n = Number(value)
    if (Number.isFinite(n) && n >= 100 && n <= 599) return n
  }
  return 0
}

export function authErrorFingerprint(error) {
  const parts = [
    error?.rpcError?.errorMessage,
    error?.rpcError?.message,
    error?.errorMessage,
    error?.error_message,
    error?.errorText,
    error?.message,
    error?.name,
    error?.constructor?.name,
    error?.cause?.errorMessage,
    error?.cause?.error_message,
    error?.cause?.message,
    error?.cause?.name
  ]
    .map(upper)
    .filter(Boolean)

  return [...new Set(parts)].join(' | ')
}

export function authErrorCode(error) {
  const fp = authErrorFingerprint(error)

  // mtcute typed error class names -> Telegram RPC names.
  if (/SESSION[_ ]?PASSWORD[_ ]?NEEDED|SESSIONPASSWORDNEEDED/.test(fp)) {
    return 'SESSION_PASSWORD_NEEDED'
  }
  if (/PASSWORD[_ ]?HASH[_ ]?INVALID|PASSWORDHASHINVALID/.test(fp)) {
    return 'PASSWORD_HASH_INVALID'
  }
  if (/PHONE[_ ]?CODE[_ ]?INVALID|PHONECODEINVALID/.test(fp)) {
    return 'PHONE_CODE_INVALID'
  }
  if (/PHONE[_ ]?CODE[_ ]?EXPIRED|PHONECODEEXPIRED/.test(fp)) {
    return 'PHONE_CODE_EXPIRED'
  }
  if (/PHONE[_ ]?NUMBER[_ ]?INVALID|PHONENUMBERINVALID/.test(fp)) {
    return 'PHONE_NUMBER_INVALID'
  }
  if (/PHONE[_ ]?NUMBER[_ ]?FLOOD|PHONENUMBERFLOOD/.test(fp)) {
    return 'PHONE_NUMBER_FLOOD'
  }
  if (/PHONE[_ ]?PASSWORD[_ ]?FLOOD|PHONEPASSWORDFLOOD/.test(fp)) {
    return 'PHONE_PASSWORD_FLOOD'
  }
  if (/AUTH[_ ]?KEY[_ ]?UNREGISTERED|AUTHKEYUNREGISTERED/.test(fp)) {
    return 'AUTH_KEY_UNREGISTERED'
  }
  if (/FLOOD[_ ]?WAIT|FLOODWAIT/.test(fp)) {
    return fp.match(/FLOOD[_ ]?WAIT[^\s|]*/)?.[0]?.replace(/ /g, '_') || 'FLOOD_WAIT'
  }

  // Prefer a semantic message/name over a bare numeric status.
  const semantic = fp
    .split(' | ')
    .map((x) => x.trim())
    .find((x) =>
      x &&
      !/^\d{3}$/.test(x) &&
      x !== 'RPCERROR' &&
      x !== 'ERROR' &&
      x !== 'OBJECT'
    )

  if (semantic) return semantic

  const status = authRpcStatus(error)
  return status ? String(status) : 'UNKNOWN_ERROR'
}

export function isSessionPasswordNeeded(error) {
  const fp = authErrorFingerprint(error)
  if (/SESSION[_ ]?PASSWORD[_ ]?NEEDED|SESSIONPASSWORDNEEDED/.test(fp)) {
    return true
  }

  // Telegram auth.signIn uses RPC 401 for SESSION_PASSWORD_NEEDED.
  // In the OTP-submit context this fallback is intentional because some
  // mtcute builds expose only `code: 401` while the typed name/message is hidden.
  return authRpcStatus(error) === 401
}

export function isPasswordHashInvalid(error) {
  const fp = authErrorFingerprint(error)
  return /PASSWORD[_ ]?HASH[_ ]?INVALID|PASSWORDHASHINVALID/.test(fp)
}

export function safeAuthDebug(error) {
  return {
    code: authErrorCode(error),
    status: authRpcStatus(error),
    name: clean(error?.name || error?.constructor?.name || ''),
    // Never include user input/password/OTP.
    fingerprint: authErrorFingerprint(error).slice(0, 300)
  }
}
