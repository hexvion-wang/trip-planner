// 邀請信、重設密碼信的連結會帶著登入資訊回到網站，放在網址 # 後面：
//   #access_token=…&refresh_token=…&type=invite（或 recovery）
// 連結過期時則是：#error=access_denied&error_code=otp_expired&error_description=…
// 這裡只負責把它讀出來；讀完網址要立刻清掉，避免 token 留在瀏覽紀錄或被截圖。

export type AuthLink =
  | { kind: 'session'; accessToken: string; refreshToken: string; needsPassword: boolean }
  | { kind: 'error'; message: string }

export function parseAuthLink(hash: string): AuthLink | null {
  const p = new URLSearchParams(hash.replace(/^#/, ''))
  if (p.get('error') || p.get('error_code')) {
    const code = p.get('error_code') ?? ''
    return {
      kind: 'error',
      message: code === 'otp_expired'
        ? '這個連結已經過期或用過了，請旅程擁有者重寄一次（忘記密碼也可以在下面重新申請）。'
        : `連結無法使用：${p.get('error_description') ?? p.get('error')}`,
    }
  }
  const accessToken = p.get('access_token')
  const refreshToken = p.get('refresh_token')
  if (!accessToken || !refreshToken) return null
  const type = p.get('type')
  return { kind: 'session', accessToken, refreshToken, needsPassword: type === 'invite' || type === 'recovery' }
}
