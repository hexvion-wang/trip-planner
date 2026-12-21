import { describe, expect, it } from 'vitest'
import { parseAuthLink } from './authLink'

describe('parseAuthLink', () => {
  it('邀請信：要設定密碼', () => {
    expect(parseAuthLink('#access_token=a.b.c&expires_in=3600&refresh_token=r1&token_type=bearer&type=invite')).toEqual({
      kind: 'session', accessToken: 'a.b.c', refreshToken: 'r1', needsPassword: true,
    })
  })

  it('重設密碼信：也要設定密碼', () => {
    expect(parseAuthLink('#access_token=x&refresh_token=y&type=recovery')).toMatchObject({ needsPassword: true })
  })

  it('其他登入連結：不用設定密碼', () => {
    expect(parseAuthLink('#access_token=x&refresh_token=y&type=magiclink')).toMatchObject({ needsPassword: false })
  })

  it('連結過期：給看得懂的說明', () => {
    const r = parseAuthLink('#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid+or+has+expired')
    expect(r).toMatchObject({ kind: 'error' })
    expect(r && r.kind === 'error' && r.message).toContain('過期')
  })

  it('沒有登入資訊的網址：不處理', () => {
    expect(parseAuthLink('')).toBeNull()
    expect(parseAuthLink('#section-2')).toBeNull()
    expect(parseAuthLink('#access_token=only')).toBeNull()
  })
})
