// 快速記帳（記帳頁右下角的圓鈕）的整理邏輯：把「金額＋幣別＋分類」補上預設值。
// 真正的檢查和換算都在 ledger.ts，這裡不另外算。
import { tripDays } from './dates'
import { money } from './format'
import { defaultRate, toBase, type ExpenseDraft } from './ledger'
import type { IsoDate, TripBundle } from './types'

export interface QuickInput {
  amount: string
  currency: string
  category: string
  /** 記成自己的（只有本人看得到、不分帳） */
  personal: boolean
}

type QuickContext = { b: Pick<TripBundle, 'trip' | 'members'>; me: string; today: IsoDate }

/** 輸入框只留數字和一個小數點；中文輸入法打出來的全形數字也收 */
export function cleanAmount(s: string): string {
  const half = s.replace(/[０-９．。]/g, (c) => (c === '．' || c === '。' ? '.' : String.fromCharCode(c.charCodeAt(0) - 0xfee0)))
  const [int, ...rest] = half.replace(/[^\d.]/g, '').split('.')
  return (rest.length ? `${int}.${rest.join('')}` : int).slice(0, 10)
}

/** 補上預設值：我付的、所有人平分、今天（不在旅程期間就不填日期）。沒有匯率回傳 null，要改用完整表單 */
export function quickDraft(q: QuickInput, { b, me, today }: QuickContext): ExpenseDraft | null {
  const rate = defaultRate(b.trip, q.currency)
  if (rate == null) return null
  return {
    personal: q.personal,
    amount: Number(q.amount),
    currency: q.currency,
    rate,
    paidBy: me,
    splitWith: b.members.map((m) => m.user_id),
    category: q.category,
    spentOn: tripDays(b.trip.start_date, b.trip.end_date).includes(today) ? today : null,
    note: null,
  }
}

/** 存檔前給人看的一行小字，例如「餐飲・我付・4 人分・約 NT$179」 */
export function quickSummary(q: QuickInput, { b }: Pick<QuickContext, 'b'>): string {
  const amount = Number(q.amount)
  const approx = amount > 0 && q.currency !== b.trip.base_currency ? toBase(amount, defaultRate(b.trip, q.currency)) : null
  return [
    q.category,
    ...(q.personal ? ['只有我自己'] : ['我付', `${b.members.length} 人分`]),
    ...(approx == null ? [] : [`約 ${money(approx, b.trip.base_currency)}`]),
  ].join('・')
}
