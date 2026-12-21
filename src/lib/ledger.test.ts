import { describe, expect, it } from 'vitest'
import { defaultRate, expenseRow, myShare, shoppingTotals, toBase, type ExpenseDraft } from './ledger'
import type { ShoppingItem } from './types'

const trip = { base_currency: 'TWD', jpy_rate: 0.21 }
const draft = (p: Partial<ExpenseDraft> = {}): ExpenseDraft => ({
  personal: false, amount: 3000, currency: 'JPY', rate: 0.21, paidBy: 'a', splitWith: ['a', 'b'],
  category: '餐飲', spentOn: '2027-02-11', note: null, ...p,
})

describe('匯率', () => {
  it('主幣是 1、日圓用旅程設定、其他不知道', () => {
    expect(defaultRate(trip, 'TWD')).toBe(1)
    expect(defaultRate(trip, 'JPY')).toBe(0.21)
    expect(defaultRate({ ...trip, jpy_rate: null }, 'JPY')).toBeNull()
    expect(defaultRate(trip, 'USD')).toBeNull()
  })
  it('換成主幣四捨五入；沒有匯率就是 null', () => {
    expect(toBase(1234, 0.21)).toBe(259)
    expect(toBase(1234, null)).toBeNull()
  })
})

describe('expenseRow', () => {
  it('大家的分帳：owner_id 是 null、分攤的人去重複', () => {
    expect(expenseRow(draft({ splitWith: ['a', 'b', 'a'] }), 'a', ['a', 'b'])).toMatchObject({ owner_id: null, paid_by: 'a', split_with: ['a', 'b'] })
  })
  it('自己的花費：不管表單填什麼，一律我付、只算我', () => {
    expect(expenseRow(draft({ personal: true, paidBy: 'b', splitWith: ['a', 'b'] }), 'a', ['a', 'b']))
      .toMatchObject({ owner_id: 'a', paid_by: 'a', split_with: ['a'] })
  })
  it('擋下資料庫會拒絕的內容', () => {
    expect(expenseRow(draft({ amount: 0 }), 'a', ['a', 'b'])).toBe('金額要大於 0')
    expect(expenseRow(draft({ rate: 0 }), 'a', ['a', 'b'])).toBe('匯率要大於 0')
    expect(expenseRow(draft({ splitWith: [] }), 'a', ['a', 'b'])).toBe('至少要有一個人分攤')
    expect(typeof expenseRow(draft({ splitWith: ['a', 'x'] }), 'a', ['a', 'b'])).toBe('string')
    expect(typeof expenseRow(draft({ paidBy: 'x' }), 'a', ['a', 'b'])).toBe('string')
  })
})

describe('myShare', () => {
  it('平均分給分攤的人，不在裡面就是 0', () => {
    expect(myShare({ amount: 3000, rate: 0.21, split_with: ['a', 'b', 'c'] }, 'a')).toBe(210)
    expect(myShare({ amount: 3000, rate: 0.21, split_with: ['a', 'b'] }, 'c')).toBe(0)
  })
})

describe('shoppingTotals', () => {
  const item = (p: Partial<ShoppingItem>): ShoppingItem => ({
    id: Math.random().toString(), trip_id: 't', name: 'x', qty: 1, price: null, currency: 'JPY', owner_id: 'a', where_to: null, bought: false, note: null, ...p,
  })
  it('數量乘價格、分成已買和還沒買；沒價格的不算', () => {
    const t = shoppingTotals([item({ price: 1000, qty: 2 }), item({ price: 500, bought: true }), item({ price: null }), item({ price: 100, currency: 'TWD' })], trip)
    expect(t.all.base).toBe(420 + 105 + 100)
    expect(t.bought.base).toBe(105)
    expect(t.left.base).toBe(520)
  })
  it('還沒設日圓匯率時，日圓的品項記成「換算不了」', () => {
    const t = shoppingTotals([item({ price: 1000 }), item({ price: 100, currency: 'TWD' })], { ...trip, jpy_rate: null })
    expect(t.all).toEqual({ base: 100, unknown: 1 })
  })
})
