import { useEffect, useMemo, useState } from 'react'
import { LiquidFilter } from './components/ui'
import { clearAllCaches } from './lib/cache'
import { demoRepo } from './lib/demoRepo'
import type { Repo, Session } from './lib/repo'
import { getItem, setItem } from './lib/storage'
import { supabase } from './lib/supabase'
import { supabaseRepo } from './lib/supabaseRepo'
import type { Trip } from './lib/types'
import { Login, Setup, TripPicker } from './screens/Entry'
import { TripApp } from './screens/TripApp'

const LAST_TRIP = 'last-trip'

export default function App() {
  // 有設定 Supabase 就用正式資料庫；沒有設定（本機開發）才能選示範模式
  const [demo, setDemo] = useState(() => !supabase && sessionStorage.getItem('demo') === '1')
  const repo: Repo | null = useMemo(() => (supabase ? supabaseRepo(supabase) : demo ? demoRepo() : null), [demo])

  return (
    <>
      <div className="backdrop" aria-hidden="true" />
      <LiquidFilter />
      {repo ? (
        <Signed repo={repo} />
      ) : (
        <Setup onDemo={() => { sessionStorage.setItem('demo', '1'); setDemo(true) }} />
      )}
    </>
  )
}

function Signed({ repo }: { repo: Repo }) {
  const [session, setSession] = useState<Session | null | undefined>(undefined)
  const [trips, setTrips] = useState<Trip[] | null>(null)
  const [tripId, setTripId] = useState<string | null>(() => getItem(LAST_TRIP))
  const [loadErr, setLoadErr] = useState<string | null>(null)

  useEffect(() => {
    void repo.getSession().then(setSession)
    return repo.onAuthChange(setSession)
  }, [repo])

  useEffect(() => {
    if (!session) return
    repo.listTrips().then(setTrips, (e: Error) => {
      setLoadErr(e.message)
      setTrips([])
    })
  }, [repo, session])

  const pick = (id: string | null) => {
    setItem(LAST_TRIP, id)
    setTripId(id)
  }

  if (session === undefined) return null
  if (!session) return <Login repo={repo} />

  // 有記住上次的旅程就直接打開（離線時也能用快取）
  if (tripId && (trips === null || trips.some((t) => t.id === tripId) || loadErr)) {
    return (
      <TripApp
        key={tripId}
        repo={repo}
        tripId={tripId}
        session={session}
        onSwitchTrip={() => pick(null)}
        onSignOut={async () => {
          clearAllCaches()
          pick(null)
          await repo.signOut()
          if (repo.kind === 'demo') {
            sessionStorage.removeItem('demo')
            location.reload()
          }
        }}
      />
    )
  }
  if (trips === null) return null
  return (
    <TripPicker
      repo={repo}
      trips={trips}
      onPick={pick}
      onCreated={(id) => {
        void repo.listTrips().then((ts) => {
          setTrips(ts)
          pick(id)
        })
      }}
    />
  )
}
