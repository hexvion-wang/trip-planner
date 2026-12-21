// 記帳、購物共用的計算：換算主幣、整理要存進資料庫的欄位。
// 權限規則（誰看得到）在資料庫的 RLS；這裡只負責「存進去的值本身合不合規則」，
// 讓畫面在送出前就擋下會被資料庫拒絕的組合。
import type { Expense, ShoppingItem, Trip } from './types'

export const EXPENSE_CATEGORIES = ['餐飲', '交通', '門票', '購物', '住宿', '其他'] as const

/** 這個幣別換成旅程主幣的匯率：主幣＝1；日圓用旅程設定的匯率；其他不知道 */
export function defaultRate(trip: Pick<Trip, 'base_currency' | 'jpy_rate'>, currency: string): number | null {
  if (currency === trip.base_currency) return 1
  if (currency === 'JPY') return trip.jpy_rate
  return null
}

/** 換成主幣（四捨五入到整數，顯示用） */
export function toBase(amount: number, rate: number | null): number | null {
  if (rate == null) return null
  return Math.round(amount * rate)
}

export interface ExpenseDraft {
  personal: boolean
  amount: number
  currency: string
  rate: number
  paidBy: string
  splitWith: string[]
  category: string | null
  spentOn: string | null
  note: string | null
}

/**
 * 表單內容 → 要存的欄位。自己的花費一律「我付、只算我」，這也是資料庫 expense_ok() 的規則。
 * 回傳 string 是錯誤訊息。
 */
export function expenseRow(d: ExpenseDraft, me: string, memberIds: string[]): Record<string, unknown> | string {
  if (!(d.amount > 0)) return '金額要大於 0'
  if (!(d.rate > 0)) return '匯率要大於 0'
  if (!/^[A-Z]{3}$/.test(d.currency)) return '幣別格式不對'
  const base = { amount: d.amount, currency: d.currency, rate: d.rate, category: d.category, spent_on: d.spentOn, note: d.note }
  if (d.personal) return { ...base, owner_id: me, paid_by: me, split_with: [me] }
  const split = [...new Set(d.splitWith)]
  if (split.length === 0) return '至少要有一個人分攤'
  const all = new Set(memberIds)
  if (!all.has(d.paidBy) || split.some((u) => !all.has(u))) return '付款人和分攤的人都要是這趟旅程的成員'
  return { ...base, owner_id: null, paid_by: d.paidBy, split_with: split }
}

/** 一筆分帳裡，某個人要負擔多少（主幣，顯示用） */
export function myShare(e: Pick<Expense, 'amount' | 'rate' | 'split_with'>, userId: string): number {
  const n = new Set(e.split_with).size
  if (!n || !e.split_with.includes(userId)) return 0
  return Math.round((e.amount * e.rate) / n)
}

/** 購物清單的合計：每種幣別分開加，另外算換成主幣的總和（沒有匯率的不算進去） */
export function shoppingTotals(items: ShoppingItem[], trip: Pick<Trip, 'base_currency' | 'jpy_rate'>) {
  const sum = (list: ShoppingItem[]) => {
    let base = 0
    let unknown = 0
    for (const it of list) {
      if (it.price == null) continue
      const v = toBase(it.price * it.qty, defaultRate(trip, it.currency))
      if (v == null) unknown++
      else base += v
    }
    return { base, unknown }
  }
  return { all: sum(items), bought: sum(items.filter((i) => i.bought)), left: sum(items.filter((i) => !i.bought)) }
}
