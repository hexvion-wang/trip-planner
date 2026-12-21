// 分帳結清：每筆花費換算成旅程的主幣（例如台幣），平均分給分攤的人，
// 最後算出「誰該給誰多少」，而且轉帳筆數最少。
// 全部用整數「分」計算，避免 0.1 + 0.2 這類小數誤差。
import type { Expense } from './types'

export interface Balance {
  userId: string
  /** 先墊付的總額（分） */
  paid: number
  /** 自己應該負擔的總額（分） */
  share: number
  /** paid - share：正數＝別人該還他，負數＝他該付別人 */
  net: number
}

export interface Transfer {
  from: string
  to: string
  /** 分 */
  amount: number
}

/** 一筆花費換成主幣的分 */
export function expenseInBase(e: Pick<Expense, 'amount' | 'rate'>): number {
  return Math.round(e.amount * e.rate * 100)
}

/**
 * 把 total 分平均拆成 n 份，餘數一分一分給前面的人，加起來剛好等於 total。
 * 例：100 分給 3 人 → 34、33、33
 */
export function splitEvenly(total: number, n: number): number[] {
  const base = Math.floor(total / n)
  const rest = total - base * n
  return Array.from({ length: n }, (_, i) => base + (i < rest ? 1 : 0))
}

export function balances(expenses: Expense[]): Balance[] {
  const map = new Map<string, Balance>()
  const get = (id: string) => {
    let b = map.get(id)
    if (!b) map.set(id, (b = { userId: id, paid: 0, share: 0, net: 0 }))
    return b
  }
  for (const e of expenses) {
    if (e.owner_id) continue // 自己的花費不算進分帳
    const people = [...new Set(e.split_with)].sort() // 固定順序，餘數分配才穩定
    if (people.length === 0) continue
    const total = expenseInBase(e)
    get(e.paid_by).paid += total
    splitEvenly(total, people.length).forEach((part, i) => (get(people[i]).share += part))
  }
  for (const b of map.values()) b.net = b.paid - b.share
  return [...map.values()].sort((a, b) => a.userId.localeCompare(b.userId))
}

/** 一群加總為 0 的人，用貪婪法結清：最多欠的付給最多被欠的，筆數＝人數 − 1 */
function settleGroup(people: { id: string; net: number }[]): Transfer[] {
  const debtors = people.filter((p) => p.net < 0).map((p) => ({ ...p, left: -p.net }))
  const creditors = people.filter((p) => p.net > 0).map((p) => ({ ...p, left: p.net }))
  const out: Transfer[] = []
  while (debtors.length && creditors.length) {
    debtors.sort((a, b) => b.left - a.left || a.id.localeCompare(b.id))
    creditors.sort((a, b) => b.left - a.left || a.id.localeCompare(b.id))
    const d = debtors[0], c = creditors[0]
    const amt = Math.min(d.left, c.left)
    out.push({ from: d.id, to: c.id, amount: amt })
    d.left -= amt
    c.left -= amt
    if (d.left === 0) debtors.shift()
    if (c.left === 0) creditors.shift()
  }
  return out
}

/**
 * 最少筆數的結清方式。
 * 原理：能拆成越多組「加總剛好為 0」的小團體，筆數就越少（每組要 人數 − 1 筆）。
 * 12 人以內用位元 DP 找最多能拆幾組（精確解）；更多人退回貪婪法（不保證最少，但最多 n − 1 筆）。
 */
export function settle(bals: Pick<Balance, 'userId' | 'net'>[]): Transfer[] {
  const people = bals.filter((b) => b.net !== 0).map((b) => ({ id: b.userId, net: b.net }))
  if (people.length === 0) return []
  if (people.reduce((s, p) => s + p.net, 0) !== 0) throw new Error('帳不平：所有人的淨額加起來不是 0')
  const n = people.length
  if (n > 12) return settleGroup(people)

  const full = (1 << n) - 1
  const sum = new Array<number>(1 << n).fill(0)
  for (let m = 1; m <= full; m++) {
    const low = m & -m
    sum[m] = sum[m ^ low] + people[31 - Math.clz32(low)].net
  }
  // dp[m]：集合 m（加總為 0）最多能拆成幾組加總為 0 的小團體；choice 記下拆法
  const dp = new Array<number>(1 << n).fill(-1)
  const choice = new Array<number>(1 << n).fill(0)
  dp[0] = 0
  for (let m = 1; m <= full; m++) {
    if (sum[m] !== 0) continue
    const low = m & -m // 固定包含最低位的人，避免重複列舉
    for (let sub = m; sub > 0; sub = (sub - 1) & m) {
      if (!(sub & low) || sum[sub] !== 0) continue
      const rest = m ^ sub
      if (dp[rest] >= 0 && dp[rest] + 1 > dp[m]) {
        dp[m] = dp[rest] + 1
        choice[m] = sub
      }
    }
  }
  const out: Transfer[] = []
  for (let m = full; m > 0; m ^= choice[m]) {
    const group = people.filter((_, i) => choice[m] & (1 << i))
    out.push(...settleGroup(group))
  }
  return out
}

/** 分 → 顯示用的整數（例如台幣元），四捨五入 */
export function centsToWhole(c: number): number {
  return Math.round(c / 100)
}
