import { describe, expect, it } from 'vitest'
import { expenseRow } from './ledger'
import { cleanAmount, quickDraft, quickSummary, type QuickInput } from './quickAdd'
import type { Member } from './types'

const IDS = ['me', 'a', 'b', 'c']
const members: Member[] = IDS.map((user_id) => ({ trip_id: 't', user_id, nickname: user_id, role: 'editor' }))
const trip = { id: 't', title: '範例', start_date: '2027-02-27', end_date: '2027-03-03', timezone: 'Asia/Tokyo', base_currency: 'TWD', jpy_rate: 0.21 as number | null }
const ctx = { b: { trip, members }, me: 'me', today: '2027-02-28' }
const noRate = { ...ctx, b: { members, trip: { ...trip, jpy_rate: null } } }
const input = (p: Partial<QuickInput> = {}): QuickInput => ({ amount: '850', currency: 'JPY', category: '餐飲', personal: false, ...p })
/** 走一遍真的存檔流程：補預設值 → expenseRow */
const row = (q: QuickInput, c = ctx) => {
  const d = quickDraft(q, c)
  return d && expenseRow(d, c.me, IDS)
}

describe('快速記帳：存進去的內容', () => {
  it('大家的、日圓：我付、所有人平分、今天、用旅程的匯率', () => {
    expect(row(input())).toEqual({
      amount: 850, currency: 'JPY', rate: 0.21, category: '餐飲', spent_on: '2027-02-28', note: null,
      owner_id: null, paid_by: 'me', split_with: IDS,
    })
  })
  it('大家的、台幣：匯率是 1', () => {
    expect(row(input({ currency: 'TWD', category: '交通' }))).toMatchObject({ currency: 'TWD', rate: 1, category: '交通', owner_id: null })
  })
  it('自己的：只有本人看得到，不分給別人', () => {
    expect(row(input({ personal: true }))).toMatchObject({ owner_id: 'me', paid_by: 'me', split_with: ['me'] })
    expect(row(input({ personal: true, currency: 'TWD' }))).toMatchObject({ owner_id: 'me', rate: 1, split_with: ['me'] })
  })
  it('沒設匯率：日圓要改用完整表單，台幣照樣能記', () => {
    expect(row(input(), noRate)).toBeNull()
    expect(row(input({ currency: 'TWD' }), noRate)).toMatchObject({ amount: 850, rate: 1 })
  })
  it('不在旅程期間就不填日期', () => {
    expect(row(input(), { ...ctx, today: '2026-12-23' })).toMatchObject({ spent_on: null })
  })
  it('沒打金額或打 0 會被擋下', () => {
    expect(row(input({ amount: '' }))).toBe('金額要大於 0')
    expect(row(input({ amount: '0' }))).toBe('金額要大於 0')
    expect(row(input({ amount: '.' }))).toBe('金額要大於 0')
  })
})

describe('快速記帳：一行小字', () => {
  it('看得到誰付、幾個人分、台幣約多少', () => {
    expect(quickSummary(input(), ctx)).toBe('餐飲・我付・4 人分・約 NT$179')
    expect(quickSummary(input({ personal: true }), ctx)).toBe('餐飲・只有我自己・約 NT$179')
  })
  it('台幣或還沒打金額時不顯示換算', () => {
    expect(quickSummary(input({ currency: 'TWD' }), ctx)).toBe('餐飲・我付・4 人分')
    expect(quickSummary(input({ amount: '' }), ctx)).toBe('餐飲・我付・4 人分')
  })
})

describe('金額輸入', () => {
  it('全形數字、逗號和文字都整理成數字', () => {
    expect(cleanAmount('８５０')).toBe('850')
    expect(cleanAmount('1,280円')).toBe('1280')
    expect(cleanAmount('12.5.3')).toBe('12.53')
    expect(cleanAmount('-5')).toBe('5')
  })
})
