import { useMemo, useState } from 'react'
import { IconBook, IconCalendar, IconChecklist, IconCloudOff, IconDots, IconHome, IconShoppingCart, IconWallet } from '@tabler/icons-react'
import { isIsoDate, nowIn } from '../lib/dates'
import type { Repo, Session } from '../lib/repo'
import type { ClockTime, IsoDate, TripBundle } from '../lib/types'
import { useTrip, type TripState } from '../useTrip'
import { Home } from './Home'
import { Itinerary } from './Itinerary'
import { More } from './More'
import { Soon } from './Soon'

/** 每個分頁都拿得到的東西 */
export interface Ctx {
  repo: Repo
  b: TripBundle
  me: string
  isOwner: boolean
  mutate: TripState['mutate']
  /** 離線時只能看 */
  readOnly: boolean
  /** 旅程時區的今天、現在（網址加 ?today=2027-02-11&now=10:30 可以模擬） */
  today: IsoDate
  now: ClockTime
  go: (tab: Tab) => void
}

export type Tab = 'home' | 'plan' | 'guide' | 'shop' | 'money' | 'prep' | 'more'
const TABS: { id: Tab; label: string; Icon: typeof IconHome }[] = [
  { id: 'home', label: '首頁', Icon: IconHome },
  { id: 'plan', label: '行程', Icon: IconCalendar },
  { id: 'guide', label: '攻略', Icon: IconBook },
  { id: 'shop', label: '購物', Icon: IconShoppingCart },
  { id: 'money', label: '記帳', Icon: IconWallet },
  { id: 'prep', label: '準備', Icon: IconChecklist },
  { id: 'more', label: '更多', Icon: IconDots },
]

function simulatedClock(timeZone: string): { today: IsoDate; now: ClockTime } {
  const real = nowIn(timeZone)
  const q = new URLSearchParams(location.search)
  const t = q.get('today')
  const n = q.get('now')
  return {
    today: t && isIsoDate(t) ? t : real.date,
    now: n && /^\d{2}:\d{2}$/.test(n) ? n : real.time,
  }
}

export function TripApp({ repo, tripId, session, onSwitchTrip, onSignOut }: {
  repo: Repo; tripId: string; session: Session; onSwitchTrip: () => void; onSignOut: () => Promise<void>
}) {
  const state = useTrip(repo, tripId)
  const [tab, setTab] = useState<Tab>(() => (sessionStorage.getItem('tab') as Tab) || 'home')
  const go = (t: Tab) => {
    sessionStorage.setItem('tab', t)
    setTab(t)
    window.scrollTo({ top: 0 })
  }
  const { bundle: b, offline, cachedAt, error } = state

  const ctx: Ctx | null = useMemo(() => {
    if (!b) return null
    const { today, now } = simulatedClock(b.trip.timezone)
    return {
      repo, b, me: session.userId,
      isOwner: b.members.some((m) => m.user_id === session.userId && m.role === 'owner'),
      mutate: state.mutate, readOnly: offline, today, now, go,
    }
    // go 每次 render 都是新的函式，但只會呼叫 setTab，不影響結果
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [b, offline, repo, session.userId, state.mutate])

  if (!ctx) {
    return (
      <main className="center-page">
        <div className="center-card glass stack">
          {error ? (
            <>
              <p className="error">{error}</p>
              <button className="btn" onClick={onSwitchTrip}>回到旅程列表</button>
            </>
          ) : (
            <p className="muted">載入中…</p>
          )}
        </div>
      </main>
    )
  }

  return (
    <div className="app">
      <div className="page" style={{ paddingBottom: 0, paddingTop: 0 }}>
        {repo.kind === 'demo' && <div className="banner demo" style={{ marginTop: 'calc(var(--safe-t) + 12px)' }}>示範模式：資料只存在這個瀏覽器，不會上傳。開兩個分頁可以試試看共編同步。</div>}
        {offline && (
          <div className="banner offline" role="status" style={{ marginTop: 'calc(var(--safe-t) + 12px)' }}>
            <IconCloudOff size={18} />
            <span>目前離線，顯示的是{cachedAt ? ` ${new Date(cachedAt).toLocaleString('zh-TW', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' })} ` : '上次'}存在手機裡的資料，只能看、不能改。</span>
          </div>
        )}
        {error && !offline && <div className="banner offline" role="alert">{error}</div>}
      </div>

      {tab === 'home' && <Home ctx={ctx} />}
      {tab === 'plan' && <Itinerary ctx={ctx} />}
      {tab === 'guide' && <Soon title="攻略" what="候選景點、美食、逛街清單：營業時間、門票、官網、地圖，可以一鍵排進某一天。" />}
      {tab === 'shop' && <Soon title="購物" what="想買的東西、數量、價格、誰要的，買了就勾掉；日圓自動換台幣。" />}
      {tab === 'money' && <Soon title="記帳" what="誰付了什麼、幾個人分，最後算出誰該給誰多少（轉帳筆數最少）。" />}
      {tab === 'prep' && <Soon title="準備" what="行李和待辦清單，分成大家共用和只有自己看得到的。" />}
      {tab === 'more' && <More ctx={ctx} onSwitchTrip={onSwitchTrip} onSignOut={onSignOut} />}

      <nav className="tabbar glass glass-strong glass-refract" aria-label="主選單">
        {TABS.map(({ id, label, Icon }) => (
          <button key={id} aria-current={tab === id ? 'page' : undefined} onClick={() => go(id)}>
            <Icon size={21} stroke={1.7} />
            {label}
          </button>
        ))}
      </nav>
    </div>
  )
}
