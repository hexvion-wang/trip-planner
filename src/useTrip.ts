import { useCallback, useEffect, useRef, useState } from 'react'
import { readCache, writeCache } from './lib/cache'
import { OfflineError, type Repo } from './lib/repo'
import type { TripBundle } from './lib/types'

export interface TripState {
  bundle: TripBundle | null
  /** 現在顯示的是離線快取（不能編輯） */
  offline: boolean
  /** 離線快取是什麼時候存的 */
  cachedAt: string | null
  error: string | null
  reload: () => Promise<void>
  /** 執行一個修改，完成後重新讀取；離線時直接擋下 */
  mutate: (fn: () => Promise<unknown>) => Promise<void>
}

export function useTrip(repo: Repo, tripId: string): TripState {
  // 先顯示快取（打開就有畫面），背景再讀最新的。換旅程時外層會用 key 重新掛載，這裡只讀一次。
  const [initial] = useState(() => readCache(tripId))
  const [bundle, setBundle] = useState<TripBundle | null>(initial?.bundle ?? null)
  const [offline, setOffline] = useState(false)
  const [cachedAt, setCachedAt] = useState<string | null>(initial?.savedAt ?? null)
  const [error, setError] = useState<string | null>(null)
  const seq = useRef(0)

  const reload = useCallback(async () => {
    const mine = ++seq.current
    try {
      const b = await repo.loadBundle(tripId)
      if (mine !== seq.current) return // 比較晚發出的讀取已經回來了，丟掉這次的
      setBundle(b)
      writeCache(tripId, b)
      setOffline(false)
      setCachedAt(null)
      setError(null)
    } catch (e) {
      if (mine !== seq.current) return
      if (e instanceof OfflineError || !navigator.onLine) {
        const c = readCache(tripId)
        setOffline(true)
        setCachedAt(c?.savedAt ?? null)
        if (c) setBundle(c.bundle)
      } else {
        setError(e instanceof Error ? e.message : String(e))
      }
    }
  }, [repo, tripId])

  useEffect(() => {
    void reload()
    let timer: ReturnType<typeof setTimeout> | undefined
    // 別人改資料時常常一次改好幾筆，等 300ms 再一起重新讀
    const unsub = repo.subscribe(tripId, () => {
      clearTimeout(timer)
      timer = setTimeout(() => void reload(), 300)
    })
    const onOnline = () => void reload()
    const onOffline = () => setOffline(true)
    const onVisible = () => document.visibilityState === 'visible' && void reload()
    window.addEventListener('online', onOnline)
    window.addEventListener('offline', onOffline)
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      clearTimeout(timer)
      unsub()
      window.removeEventListener('online', onOnline)
      window.removeEventListener('offline', onOffline)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [repo, tripId, reload])

  const mutate = useCallback(
    async (fn: () => Promise<unknown>) => {
      if (offline || !navigator.onLine) throw new OfflineError()
      await fn()
      await reload()
    },
    [offline, reload],
  )

  return { bundle, offline, cachedAt, error, reload, mutate }
}
