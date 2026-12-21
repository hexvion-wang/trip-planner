import { describe, expect, it } from 'vitest'
import { balances, centsToWhole, expenseInBase, settle, splitEvenly } from './settle'
import type { Expense } from './types'

let seq = 0
function exp(paid_by: string, amount: number, split_with: string[], currency = 'TWD', rate = 1): Expense {
  return { id: `e${seq++}`, trip_id: 't', paid_by, amount, currency, rate, split_with, owner_id: null, category: null, spent_on: null, note: null }
}

const sumNet = (bs: { net: number }[]) => bs.reduce((s, b) => s + b.net, 0)

/** 依照轉帳清單付完錢，每個人的淨額都要歸零 */
function applyTransfers(bs: { userId: string; net: number }[], ts: { from: string; to: string; amount: number }[]) {
  const m = new Map(bs.map((b) => [b.userId, b.net]))
  for (const t of ts) {
    m.set(t.from, (m.get(t.from) ?? 0) + t.amount)
    m.set(t.to, (m.get(t.to) ?? 0) - t.amount)
  }
  return [...m.values()]
}

describe('拆帳', () => {
  it('餘數一分一分分出去，加總不變', () => {
    expect(splitEvenly(100, 3)).toEqual([34, 33, 33])
    expect(splitEvenly(99, 4).reduce((a, b) => a + b, 0)).toBe(99)
  })
  it('日圓換台幣', () => expect(expenseInBase({ amount: 1000, rate: 0.21 })).toBe(21000))
  it('小數誤差不會跑出來', () => expect(expenseInBase({ amount: 0.1, rate: 3 })).toBe(30))
})

describe('每人淨額', () => {
  it('A 付 4000 四人分：A +3000，其他人各 -1000', () => {
    const bs = balances([exp('A', 4000, ['A', 'B', 'C', 'D'])])
    expect(bs.map((b) => [b.userId, b.net])).toEqual([['A', 300000], ['B', -100000], ['C', -100000], ['D', -100000]])
  })
  it('付錢的人不一定有分攤', () => {
    const bs = balances([exp('A', 300, ['B', 'C'])])
    expect(bs.find((b) => b.userId === 'A')?.share).toBe(0)
    expect(sumNet(bs)).toBe(0)
  })
  it('分攤名單重複不會算兩次', () => {
    const bs = balances([exp('A', 100, ['B', 'B'])])
    expect(bs.find((b) => b.userId === 'B')?.net).toBe(-10000)
  })
  it('自己的花費不算進分帳', () => {
    const bs = balances([exp('A', 4000, ['A', 'B']), { ...exp('A', 9999, ['A']), owner_id: 'A' }])
    expect(bs.find((b) => b.userId === 'A')?.paid).toBe(400000)
  })
  it('除不盡時加總仍然是 0', () => {
    const bs = balances([exp('A', 1000, ['A', 'B', 'C'], 'JPY', 0.2137), exp('C', 77.7, ['A', 'B', 'C', 'D'])])
    expect(sumNet(bs)).toBe(0)
  })
})

describe('最少筆數結清', () => {
  it('沒有人欠錢就沒有轉帳', () => expect(settle([{ userId: 'A', net: 0 }])).toEqual([]))

  it('四人一筆：3 筆', () => {
    const bs = balances([exp('A', 4000, ['A', 'B', 'C', 'D'])])
    const ts = settle(bs)
    expect(ts).toHaveLength(3)
    expect(ts.every((t) => t.to === 'A' && t.amount === 100000)).toBe(true)
  })

  it('能拆成兩對時只要 2 筆', () => {
    // A 欠 5、B 欠 3、C 被欠 5、D 被欠 3 → A→C、B→D
    const bs = [
      { userId: 'A', net: -500 }, { userId: 'B', net: -300 },
      { userId: 'C', net: 500 }, { userId: 'D', net: 300 },
    ]
    const ts = settle(bs)
    expect(ts).toHaveLength(2)
    expect(applyTransfers(bs, ts).every((v) => v === 0)).toBe(true)
  })

  it('貪婪法會多一筆的例子：精確解比較少', () => {
    // 淨額 -6 -4 +3 +3 +4：貪婪法要 4 筆，最少其實只要 3 筆（{-4,+4}、{-6,+3,+3}）
    const bs = [
      { userId: 'A', net: -600 }, { userId: 'B', net: -400 },
      { userId: 'C', net: 300 }, { userId: 'D', net: 300 }, { userId: 'E', net: 400 },
    ]
    const ts = settle(bs)
    expect(ts).toHaveLength(3)
    expect(applyTransfers(bs, ts).every((v) => v === 0)).toBe(true)
  })

  it('真實情境：多筆、多幣別，付完全部歸零', () => {
    const ppl = ['A', 'B', 'C', 'D']
    const bs = balances([
      exp('A', 32000, ppl, 'JPY', 0.21),
      exp('B', 8600, ['B', 'C'], 'JPY', 0.21),
      exp('C', 1250, ppl),
      exp('D', 4410, ['A', 'D'], 'JPY', 0.2105),
    ])
    const ts = settle(bs)
    expect(ts.length).toBeLessThanOrEqual(3)
    expect(ts.every((t) => t.amount > 0)).toBe(true)
    expect(applyTransfers(bs, ts).every((v) => v === 0)).toBe(true)
  })

  it('帳不平會報錯', () => expect(() => settle([{ userId: 'A', net: 1 }])).toThrow('帳不平'))

  it('顯示成整數元', () => expect(centsToWhole(123450)).toBe(1235))
})
