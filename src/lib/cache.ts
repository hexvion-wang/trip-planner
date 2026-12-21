// 離線快取：把最後一次讀到的整趟旅程存在這台手機，沒網路時還能看行程和住宿。
// 只存在本機瀏覽器；登出時全部清掉。
import type { TripBundle } from './types'

const PREFIX = 'trip-cache:'

export interface Cached {
  bundle: TripBundle
  savedAt: string
}

export function readCache(tripId: string): Cached | null {
  try {
    const raw = localStorage.getItem(PREFIX + tripId)
    return raw ? (JSON.parse(raw) as Cached) : null
  } catch {
    return null
  }
}

export function writeCache(tripId: string, bundle: TripBundle): void {
  try {
    localStorage.setItem(PREFIX + tripId, JSON.stringify({ bundle, savedAt: new Date().toISOString() }))
  } catch { /* 空間不足就不存 */ }
}

export function clearAllCaches(): void {
  try {
    for (const k of Object.keys(localStorage)) if (k.startsWith(PREFIX)) localStorage.removeItem(k)
  } catch { /* 忽略 */ }
}
