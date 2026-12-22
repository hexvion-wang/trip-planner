// Google 地圖連結：只是組網址，不需要 API key、不呼叫任何 API。
// 手機上點開會直接開 Google 地圖 App；使用者沒點之前，沒有任何資料送出去。
// 格式見 https://developers.google.com/maps/documentation/urls/get-started
import type { Locatable, TransportMode } from './types'

const BASE = 'https://www.google.com/maps'

function hasCoords(p: Locatable): p is Locatable & { lat: number; lng: number } {
  return typeof p.lat === 'number' && typeof p.lng === 'number' && Number.isFinite(p.lat) && Number.isFinite(p.lng)
}

/** 給 Google 地圖的查詢字串：有座標用座標（最準），沒有就用「名稱 地址」 */
export function mapQuery(p: Locatable): string {
  if (hasCoords(p)) return `${p.lat},${p.lng}`
  return [p.name, p.address].map((s) => s?.trim()).filter(Boolean).join(' ')
}

/** 單一地點 */
export function placeUrl(p: Locatable): string {
  return `${BASE}/search/?api=1&query=${encodeURIComponent(mapQuery(p))}`
}

/** 我們的交通方式 → Google 地圖的 travelmode；飛機、其他交給 Google 自己判斷 */
export function travelMode(mode: TransportMode | null | undefined): 'walking' | 'transit' | 'driving' | null {
  switch (mode) {
    case 'walk': return 'walking'
    case 'train':
    case 'subway':
    case 'bus':
    case 'ferry': return 'transit'
    case 'taxi':
    case 'car': return 'driving'
    default: return null
  }
}

/**
 * 路線。from 是 null 時不帶起點，Google 地圖會用手機目前的位置（＝「從這裡導航」）。
 */
export function directionsUrl(from: Locatable | null, to: Locatable, mode?: TransportMode | null): string {
  const params = [`api=1`]
  if (from) params.push(`origin=${encodeURIComponent(mapQuery(from))}`)
  params.push(`destination=${encodeURIComponent(mapQuery(to))}`)
  const tm = travelMode(mode)
  if (tm) params.push(`travelmode=${tm}`)
  return `${BASE}/dir/?${params.join('&')}`
}

/** 一段「整天路線」：from、to 是 points 裡的索引（含頭尾） */
export interface RouteChunk { from: number; to: number; url: string }

/**
 * 整天路線：把一天的各站串成 Google 地圖的多點路線。
 * Google 文件：手機瀏覽器最多 3 個中途點，其他最多 9 個；為了在哪裡打開都一樣，一段最多 3 個中途點（5 站），
 * 超過就切成好幾段，前一段的終點是下一段的起點。
 * 多點路線不支援大眾運輸，所以只有全程步行時帶 walking，其他交給 Google 自己選，這只是用來看順序和距離。
 */
export function dayRouteUrls(input: Locatable[], allWalk = false, maxWaypoints = 3): RouteChunk[] {
  // 連續兩個點一樣（例如最後一站就是今晚的飯店）只留一個
  const points = input.filter((p, i) => i === 0 || mapQuery(p) !== mapQuery(input[i - 1]))
  const size = maxWaypoints + 2
  const chunks: RouteChunk[] = []
  if (points.length < 2) return chunks
  for (let start = 0; start < points.length - 1; start += size - 1) {
    const end = Math.min(start + size - 1, points.length - 1)
    const seg = points.slice(start, end + 1)
    const params = [
      'api=1',
      `origin=${encodeURIComponent(mapQuery(seg[0]))}`,
      `destination=${encodeURIComponent(mapQuery(seg[seg.length - 1]))}`,
    ]
    const mids = seg.slice(1, -1)
    if (mids.length) params.push(`waypoints=${mids.map((p) => encodeURIComponent(mapQuery(p))).join('%7C')}`)
    if (allWalk) params.push('travelmode=walking')
    chunks.push({ from: start, to: end, url: `${BASE}/dir/?${params.join('&')}` })
  }
  return chunks
}

export const TRANSPORT_LABEL: Record<TransportMode, string> = {
  walk: '步行',
  train: '電車',
  subway: '地鐵',
  bus: '公車',
  taxi: '計程車',
  car: '開車',
  flight: '飛機',
  ferry: '渡輪',
  other: '其他',
}
