// 資料存取介面：畫面只認這個介面，背後可以是 Supabase（正式）或示範模式（只存在這台瀏覽器）。
import type { Trip, TripBundle } from './types'

export type TableName = 'stops' | 'stays' | 'flights' | 'expenses' | 'checklist_items' | 'places' | 'shopping_items'
export type Row = Record<string, unknown>

export interface Session {
  userId: string
  email: string | null
}

export interface Repo {
  kind: 'supabase' | 'demo'
  getSession(): Promise<Session | null>
  onAuthChange(cb: (s: Session | null) => void): () => void
  /** 成功回傳 null，失敗回傳給人看的錯誤訊息 */
  signIn(email: string, password: string): Promise<string | null>
  signOut(): Promise<void>
  /** 處理邀請信／重設密碼信帶回來的網址：needsPassword＝要請使用者設定密碼；error＝給人看的錯誤 */
  handleAuthLink(): Promise<{ needsPassword: boolean; error: string | null }>
  /** 成功回傳 null，失敗回傳給人看的錯誤訊息 */
  setPassword(password: string): Promise<string | null>
  /** 寄重設密碼信。成功回傳 null，失敗回傳給人看的錯誤訊息 */
  sendPasswordReset(email: string): Promise<string | null>

  listTrips(): Promise<Trip[]>
  createTrip(title: string, start: string, end: string, nickname: string): Promise<string>
  updateTrip(id: string, patch: Partial<Pick<Trip, 'title' | 'start_date' | 'end_date' | 'jpy_rate'>>): Promise<void>
  loadBundle(tripId: string): Promise<TripBundle>

  insert(table: TableName, rows: Row[]): Promise<void>
  update(table: TableName, id: string, patch: Row): Promise<void>
  remove(table: TableName, id: string): Promise<void>

  /** 回傳 false＝這個 Email 還沒有帳號 */
  addMember(tripId: string, email: string, nickname: string): Promise<boolean>
  updateNickname(tripId: string, userId: string, nickname: string): Promise<void>
  removeMember(tripId: string, userId: string): Promise<void>

  /** 這趟旅程有人改了資料就呼叫 onChange；回傳取消訂閱的函式 */
  subscribe(tripId: string, onChange: () => void): () => void
}

/** 連不上網路的錯誤（用來切換成離線模式，而不是顯示錯誤） */
export class OfflineError extends Error {
  constructor() {
    super('目前離線，只能看不能改')
  }
}

export function isNetworkFailure(message: string): boolean {
  return /failed to fetch|network|load failed|fetch failed|timeout/i.test(message)
}

/** 把資料庫的英文錯誤翻成看得懂的話 */
export function friendlyError(message: string): string {
  if (isNetworkFailure(message)) return '連不上網路，請稍後再試'
  if (/row-level security|permission denied/i.test(message)) return '沒有權限做這件事（你可能不是這趟旅程的成員）'
  if (/duplicate key/i.test(message)) return '這筆可能已經存好了，重新整理看看清單'
  if (/violates check constraint/i.test(message)) return '有欄位的格式不對，請檢查後再存'
  if (/JWT|session/i.test(message)) return '登入已過期，請重新登入'
  return message
}
