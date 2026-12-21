// 顯示用的格式
import type { IsoDate, StopCategory } from './types'

const WEEK = ['日', '一', '二', '三', '四', '五', '六']

/** '2027-02-11' → '2/11（四）' */
export function dayLabel(d: IsoDate): string {
  const dt = new Date(`${d}T00:00:00Z`)
  return `${dt.getUTCMonth() + 1}/${dt.getUTCDate()}（${WEEK[dt.getUTCDay()]}）`
}

/** '2027-02-11' → '2/11' */
export function shortDate(d: IsoDate | null | undefined): string {
  if (!d) return ''
  const [, m, day] = d.split('-')
  return `${Number(m)}/${Number(day)}`
}

/** 分鐘 → '1 小時 30 分' */
export function duration(min: number | null | undefined): string {
  if (min == null) return ''
  const h = Math.floor(min / 60)
  const m = min % 60
  if (!h) return `${m} 分`
  return m ? `${h} 小時 ${m} 分` : `${h} 小時`
}

export const CATEGORY_LABEL: Record<StopCategory, string> = {
  spot: '景點', food: '美食', shop: '逛街', transport: '交通', stay: '住宿', other: '其他',
}

/** '34.66, 135.43' 或 Google 地圖網址裡的 '@34.66,135.43' → 座標 */
export function parseCoords(text: string): { lat: number; lng: number } | null {
  const m = text.match(/(-?\d{1,2}(?:\.\d+)?)\s*,\s*(-?\d{1,3}(?:\.\d+)?)/)
  if (!m) return null
  const lat = Number(m[1]), lng = Number(m[2])
  if (Math.abs(lat) > 90 || Math.abs(lng) > 180) return null
  return { lat, lng }
}

export function money(n: number, currency: string): string {
  const v = new Intl.NumberFormat('zh-TW', { maximumFractionDigits: currency === 'JPY' || currency === 'TWD' ? 0 : 2 }).format(n)
  return currency === 'JPY' ? `¥${v}` : currency === 'TWD' ? `NT$${v}` : `${v} ${currency}`
}
