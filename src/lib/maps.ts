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
