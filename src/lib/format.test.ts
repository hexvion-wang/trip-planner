import { describe, expect, it } from 'vitest'
import { dayLabel, duration, money, parseCoords, shortDate } from './format'

describe('顯示格式', () => {
  it('日期加星期', () => expect(dayLabel('2027-02-11')).toBe('2/11（四）'))
  it('短日期', () => expect(shortDate('2027-02-05')).toBe('2/5'))
  it('時間長度', () => {
    expect(duration(45)).toBe('45 分')
    expect(duration(60)).toBe('1 小時')
    expect(duration(600)).toBe('10 小時')
    expect(duration(95)).toBe('1 小時 35 分')
    expect(duration(null)).toBe('')
  })
  it('從文字或 Google 地圖網址抓座標', () => {
    expect(parseCoords('34.6654, 135.4323')).toEqual({ lat: 34.6654, lng: 135.4323 })
    expect(parseCoords('https://www.google.com/maps/place/x/@34.6654,135.4323,17z')).toEqual({ lat: 34.6654, lng: 135.4323 })
    expect(parseCoords('沒有座標')).toBeNull()
    expect(parseCoords('95, 10')).toBeNull()
  })
  it('金額', () => {
    expect(money(1234, 'JPY')).toBe('¥1,234')
    expect(money(259.5, 'TWD')).toBe('NT$260')
  })
})
