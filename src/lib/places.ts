// 攻略（候選地點）相關：篩選、排進行程
import type { Place, PlaceCategory, Stop } from './types'

export const PLACE_CATEGORY_LABEL: Record<PlaceCategory, string> = {
  spot: '景點', food: '美食', shop: '逛街', transport: '交通', other: '其他',
}

export interface PlaceFilter {
  category: PlaceCategory | 'all' | 'fav'
  region: string | null
  query: string
}

export function filterPlaces(places: Place[], f: PlaceFilter): Place[] {
  const q = f.query.trim().toLowerCase()
  return places
    .filter((p) => (f.category === 'all' ? true : f.category === 'fav' ? p.favorite : p.category === f.category))
    .filter((p) => !f.region || p.region === f.region)
    .filter((p) => !q || [p.name, p.region, p.address, p.note].some((s) => s?.toLowerCase().includes(q)))
    .sort((a, b) => Number(b.favorite) - Number(a.favorite) || a.name.localeCompare(b.name, 'zh-Hant'))
}

/** 有出現過的地區，照字排好 */
export function regionsOf(places: Place[]): string[] {
  return [...new Set(places.map((p) => p.region?.trim()).filter((r): r is string => !!r))].sort((a, b) => a.localeCompare(b, 'zh-Hant'))
}

/** 「建議停留 90 分」「1.5 小時」「2 小時 30 分」→ 分鐘；看不懂就是 null */
export function parseStayHint(s: string | null | undefined): number | null {
  if (!s) return null
  const h = s.match(/(\d+(?:\.\d+)?)\s*(?:小時|hr|h)/i)
  const m = s.match(/(\d+)\s*(?:分|min)/i)
  if (!h && !m) return null
  const total = Math.round((h ? Number(h[1]) * 60 : 0) + (m ? Number(m[1]) : 0))
  return total > 0 && total <= 1440 ? total : null
}

/** 把攻略裡的地點變成某一天的最後一站 */
export function placeToStop(p: Place, day: string, existing: Pick<Stop, 'day' | 'position'>[]): Record<string, unknown> {
  const sameDay = existing.filter((s) => s.day === day).map((s) => s.position)
  return {
    trip_id: p.trip_id,
    day,
    position: sameDay.length ? Math.max(...sameDay) + 1 : 0,
    name: p.name,
    address: p.address ?? null,
    lat: p.lat ?? null,
    lng: p.lng ?? null,
    category: p.category,
    stay_minutes: parseStayHint(p.stay_hint),
    note: p.note ?? null,
  }
}

/** 這個地點已經排在哪幾天（用名稱比對） */
export function scheduledDays(p: Pick<Place, 'name'>, stops: Pick<Stop, 'name' | 'day'>[]): string[] {
  const name = p.name.trim()
  return [...new Set(stops.filter((s) => s.name.trim() === name).map((s) => s.day))].sort()
}
