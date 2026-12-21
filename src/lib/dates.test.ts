import { describe, expect, it } from 'vitest'
import { addDays, diffDays, isIsoDate, nextStop, nowIn, shortTime, stopsOfDay, tripDays, tripPhase } from './dates'
import type { Stop } from './types'

function stop(p: Partial<Stop>): Stop {
  return {
    id: p.id ?? 'x', trip_id: 't', day: '2027-02-10', position: 0, name: 'x', arrive_time: null, stay_minutes: null,
    category: null, note: null, transport_mode: null, transport_minutes: null, transport_fare: null,
    transport_currency: 'JPY', transport_note: null, ...p,
  }
}

describe('日期計算', () => {
  it('跨月、閏年', () => {
    expect(addDays('2027-02-28', 1)).toBe('2027-03-01')
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29')
    expect(addDays('2027-12-31', 1)).toBe('2028-01-01')
  })
  it('天數差', () => expect(diffDays('2027-02-10', '2027-02-14')).toBe(4))
  it('旅程每一天含頭尾', () => expect(tripDays('2027-02-10', '2027-02-12')).toEqual(['2027-02-10', '2027-02-11', '2027-02-12']))
  it('結束早於開始就是空的', () => expect(tripDays('2027-02-12', '2027-02-10')).toEqual([]))
  it('檢查日期格式', () => {
    expect(isIsoDate('2027-02-10')).toBe(true)
    expect(isIsoDate('2027-02-30')).toBe(false)
    expect(isIsoDate('2027/02/10')).toBe(false)
    expect(isIsoDate(20270210)).toBe(false)
  })
  it('顯示時間去掉秒', () => {
    expect(shortTime('09:05:00')).toBe('09:05')
    expect(shortTime(null)).toBe('')
  })
})

describe('nowIn', () => {
  it('台灣晚上 11 點半，日本已經是隔天', () => {
    const t = new Date('2027-02-10T15:30:00Z') // 台灣 23:30、日本 00:30
    expect(nowIn('Asia/Taipei', t)).toEqual({ date: '2027-02-10', time: '23:30' })
    expect(nowIn('Asia/Tokyo', t)).toEqual({ date: '2027-02-11', time: '00:30' })
  })
})

describe('今天的下一站', () => {
  const day = [
    stop({ id: 'b', position: 1, arrive_time: '12:00:00' }),
    stop({ id: 'a', position: 0, arrive_time: '09:00:00' }),
    stop({ id: 'c', position: 2, arrive_time: null }),
    stop({ id: 'z', position: 0, day: '2027-02-11', arrive_time: '08:00' }),
  ]
  const todays = stopsOfDay(day, '2027-02-10')
  it('依順序排好、只取當天', () => expect(todays.map((s) => s.id)).toEqual(['a', 'b', 'c']))
  it('早上 10 點 → 下一站是 12:00 那站', () => expect(nextStop(todays, '10:00')?.id).toBe('b'))
  it('剛好整點也算還沒到', () => expect(nextStop(todays, '12:00')?.id).toBe('b'))
  it('沒填時間的站視為還沒到', () => expect(nextStop(todays, '13:00')?.id).toBe('c'))
  it('全部過了回傳 null', () => expect(nextStop(todays.slice(0, 2), '23:00')).toBeNull())
})

describe('旅程狀態', () => {
  it('出發前倒數', () => expect(tripPhase('2027-02-10', '2027-02-14', '2027-02-01')).toEqual({ phase: 'before', daysLeft: 9 }))
  it('旅行中第幾天', () => expect(tripPhase('2027-02-10', '2027-02-14', '2027-02-12')).toEqual({ phase: 'during', dayNumber: 3 }))
  it('最後一天還算旅行中', () => expect(tripPhase('2027-02-10', '2027-02-14', '2027-02-14')).toEqual({ phase: 'during', dayNumber: 5 }))
  it('結束後', () => expect(tripPhase('2027-02-10', '2027-02-14', '2027-02-15')).toEqual({ phase: 'after' }))
})
