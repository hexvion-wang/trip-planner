// 每晚睡哪裡：由住宿的入住日、退房日推算。
// 一晚＝入住日 ≤ 那天 < 退房日（退房那天晚上不算）。
import { addDays, tripDays } from './dates'
import type { IsoDate, Stay } from './types'

/** 某一晚住的地方；沒有就回傳 null */
export function stayForNight(stays: Stay[], night: IsoDate): Stay | null {
  return stays.find((s) => s.check_in <= night && night < s.check_out) ?? null
}

export interface NightRow {
  night: IsoDate
  stay: Stay | null
  /** 這晚同時排了兩間以上（可能是輸入錯誤） */
  conflicts: Stay[]
}

/** 旅程每一晚（最後一天不算，那天回家） */
export function nightsOfTrip(start: IsoDate, end: IsoDate, stays: Stay[]): NightRow[] {
  const days = tripDays(start, end)
  return days.slice(0, -1).map((night) => {
    const all = stays.filter((s) => s.check_in <= night && night < s.check_out)
    return { night, stay: all[0] ?? null, conflicts: all.length > 1 ? all : [] }
  })
}

/** 還沒安排住宿的晚上 */
export function missingNights(start: IsoDate, end: IsoDate, stays: Stay[]): IsoDate[] {
  return nightsOfTrip(start, end, stays).filter((r) => r.stay == null).map((r) => r.night)
}

/** 這間住幾晚 */
export function nightCount(s: Pick<Stay, 'check_in' | 'check_out'>): number {
  let n = 0
  for (let d = s.check_in; d < s.check_out; d = addDays(d, 1)) n++
  return n
}
