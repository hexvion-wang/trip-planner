// 日期一律用 'YYYY-MM-DD' 字串，用 UTC 計算，避免手機時區（台灣／日本）造成差一天。
import type { ClockTime, IsoDate, Stop } from './types'

const ISO = /^\d{4}-\d{2}-\d{2}$/

export function isIsoDate(s: unknown): s is IsoDate {
  if (typeof s !== 'string' || !ISO.test(s)) return false
  const d = new Date(`${s}T00:00:00Z`)
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s
}

export function addDays(date: IsoDate, n: number): IsoDate {
  const d = new Date(`${date}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}

/** b 減 a 的天數 */
export function diffDays(a: IsoDate, b: IsoDate): number {
  return Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86_400_000)
}

/** 旅程的每一天（含頭尾） */
export function tripDays(start: IsoDate, end: IsoDate): IsoDate[] {
  const n = diffDays(start, end)
  if (n < 0) return []
  return Array.from({ length: n + 1 }, (_, i) => addDays(start, i))
}

/** 某個時區「現在」的日期和時間，例如日本時間 */
export function nowIn(timeZone: string, now: Date = new Date()): { date: IsoDate; time: ClockTime } {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(now)
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? '00'
  return { date: `${get('year')}-${get('month')}-${get('day')}`, time: `${get('hour')}:${get('minute')}` }
}

/** 'HH:MM(:SS)' → 從午夜算起的分鐘數 */
export function toMinutes(t: ClockTime): number {
  const [h, m] = t.split(':').map(Number)
  return h * 60 + m
}

/** 顯示用：'09:05:00' → '09:05' */
export function shortTime(t: ClockTime | null | undefined): string {
  return t ? t.slice(0, 5) : ''
}

/** 同一天的站依 position 排好 */
export function stopsOfDay(stops: Stop[], day: IsoDate): Stop[] {
  return stops.filter((s) => s.day === day).sort((a, b) => a.position - b.position)
}

/**
 * 今天的「下一站」：還沒到的第一站。沒填時間的站視為還沒到。
 * 每一站都過了就回傳 null。
 */
export function nextStop(todays: Stop[], now: ClockTime): Stop | null {
  const nowMin = toMinutes(now)
  return todays.find((s) => s.arrive_time == null || toMinutes(s.arrive_time) >= nowMin) ?? null
}

/** 旅程狀態：出發前（倒數幾天）、旅行中（第幾天）、已結束 */
export function tripPhase(start: IsoDate, end: IsoDate, today: IsoDate):
  | { phase: 'before'; daysLeft: number }
  | { phase: 'during'; dayNumber: number }
  | { phase: 'after' } {
  if (today < start) return { phase: 'before', daysLeft: diffDays(today, start) }
  if (today > end) return { phase: 'after' }
  return { phase: 'during', dayNumber: diffDays(start, today) + 1 }
}
