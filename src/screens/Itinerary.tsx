import { useEffect, useRef, useState } from 'react'
import {
  IconArrowsSort, IconBed, IconBus, IconCar, IconCheck, IconChevronDown, IconChevronUp, IconMapPin, IconPencil,
  IconPlane, IconPlus, IconRoute, IconShip, IconTrain, IconWalk,
} from '@tabler/icons-react'
import { ExtLink } from '../components/ui'
import { addDays, shortTime, stopsOfDay, tripDays } from '../lib/dates'
import { CATEGORY_LABEL, dayLabel, duration, money } from '../lib/format'
import { dayRouteUrls, directionsUrl, placeUrl, TRANSPORT_LABEL } from '../lib/maps'
import { photoFor, photoUrl, STAY_PHOTO, type StopPhoto } from '../lib/photos'
import { stayForNight } from '../lib/stays'
import type { Locatable, Stop, TransportMode } from '../lib/types'
import { StopForm } from './forms'
import type { Ctx } from './TripApp'

const MODE_ICON: Record<TransportMode, typeof IconTrain> = {
  walk: IconWalk, train: IconTrain, subway: IconTrain, bus: IconBus, taxi: IconCar, car: IconCar,
  flight: IconPlane, ferry: IconShip, other: IconRoute,
}

const DAY_KEY = 'plan-day'
/** 從別頁跳到行程頁的某一天 */
export function showPlanDay(day: string) {
  sessionStorage.setItem(DAY_KEY, day)
}

export function Itinerary({ ctx }: { ctx: Ctx }) {
  const { b } = ctx
  const days = tripDays(b.trip.start_date, b.trip.end_date)
  const [day, setDay] = useState(() => {
    const saved = sessionStorage.getItem(DAY_KEY)
    if (saved && days.includes(saved)) return saved
    return days.includes(ctx.today) ? ctx.today : days[0]
  })
  const choose = (d: string) => {
    sessionStorage.setItem(DAY_KEY, d)
    setDay(d)
  }
  // 選中的那天捲到看得見的位置（天數多時分段按鈕會超出畫面）
  const segRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    segRef.current?.querySelector('[aria-pressed="true"]')?.scrollIntoView({ inline: 'center', block: 'nearest' })
  }, [day])
  const [editing, setEditing] = useState<Stop | 'new' | null>(null)
  const [sorting, setSorting] = useState(false)
  const [err, setErr] = useState<string | null>(null)

  const stops = stopsOfDay(b.stops, day)
  // 有填時間的站，時間應該越排越晚；不是的話提醒一下（常見於匯入時「加在後面」）
  const timed = stops.map((s) => s.arrive_time?.slice(0, 5)).filter((t): t is string => !!t)
  const outOfOrder = timed.some((t, i) => i > 0 && t < timed[i - 1])
  // 早上從哪裡出發：前一晚住的地方
  const morning = stayForNight(b.stays, addDays(day, -1))
  const tonight = stayForNight(b.stays, day)
  // 整天路線：早上的住宿 → 各站 → 今晚的住宿；每段都記成步行才用步行模式
  const routePoints: Locatable[] = [...(morning ? [morning] : []), ...stops, ...(tonight && stops.length ? [tonight] : [])]
  const legModes = stops.slice(morning ? 0 : 1).map((s) => s.transport_mode)
  const routes = stops.length ? dayRouteUrls(routePoints, legModes.length > 0 && legModes.every((m) => m === 'walk')) : []

  // 這天用到的照片（同一張只列一次），列在最下面標示作者
  const credits = new Map<string, { label: string; photo: StopPhoto }>()
  for (const s of stops) {
    const photo = photoFor(s.name, s.category)
    if (photo && !credits.has(photo.file)) credits.set(photo.file, { label: photo === STAY_PHOTO ? '住宿（示意）' : photo.sample ? `${s.name}（示意）` : s.name, photo })
  }
  if (tonight && !credits.has(STAY_PHOTO.file)) credits.set(STAY_PHOTO.file, { label: '住宿（示意）', photo: STAY_PHOTO })

  /** 和上一個或下一個交換位置；順便把 position 整理成 0、1、2… */
  async function move(i: number, delta: -1 | 1) {
    const j = i + delta
    if (j < 0 || j >= stops.length) return
    const order = stops.map((s) => s.id)
    ;[order[i], order[j]] = [order[j], order[i]]
    const changes = order.map((id, pos) => ({ id, pos })).filter(({ id, pos }) => stops.find((s) => s.id === id)!.position !== pos)
    setErr(null)
    try {
      await ctx.mutate(() => Promise.all(changes.map(({ id, pos }) => ctx.repo.update('stops', id, { position: pos }))))
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e))
    }
  }

  return (
    <main className="page">
      <div className="page-head">
        <div>
          <div className="eyebrow">{b.trip.title}</div>
          <h1 className="title">行程</h1>
        </div>
        <div className="row">
          {stops.length > 1 && (
            <button className="icon-btn" aria-pressed={sorting} onClick={() => setSorting(!sorting)} aria-label={sorting ? '完成排序' : '調整順序'} disabled={ctx.readOnly}>
              {sorting ? <IconCheck size={20} /> : <IconArrowsSort size={20} />}
            </button>
          )}
          <button className="icon-btn" onClick={() => setEditing('new')} aria-label="新增一站" disabled={ctx.readOnly}><IconPlus size={20} /></button>
        </div>
      </div>

      <div ref={segRef} className="seg glass glass-refract" role="group" aria-label="選擇哪一天" style={{ marginBottom: 16 }}>
        {days.map((d, i) => (
          <button key={d} aria-pressed={d === day} onClick={() => choose(d)}>
            Day {i + 1}<small>{dayLabel(d)}{d === ctx.today ? ' · 今天' : ''}</small>
          </button>
        ))}
      </div>

      {routes.length > 0 && !sorting && (
        <div className="day-route">
          <IconRoute size={16} />
          <span className="small">{routes.length === 1 ? '整天路線' : '整天路線（分段）'}</span>
          {routes.map((r, i) => (
            <ExtLink key={r.from} href={r.url} className="btn btn-sm"
              label={routes.length === 1 ? '在 Google 地圖看這天的整條路線' : `在 Google 地圖看這天路線的第 ${i + 1} 段`}>
              {routes.length === 1 ? '在地圖上看' : `第 ${i + 1} 段`}
            </ExtLink>
          ))}
        </div>
      )}
      {err && <p className="error" role="alert">{err}</p>}
      {outOfOrder && !sorting && <p className="warn-text" style={{ marginTop: 0 }}>這天的抵達時間沒有照順序，要不要用右上角的排序按鈕調整？</p>}
      {sorting && <p className="banner demo">用上下箭頭換順序。交通方式記在「怎麼到這一站」，會跟著那一站移動，換完記得檢查每段交通。</p>}

      <div className="timeline">
        {morning && (
          <div className="stop">
            <div className="stop-rail"><div className="stop-num" style={{ background: 'var(--accent-soft)', color: 'var(--text-1)' }}><IconBed size={14} /></div></div>
            <div className="stop-card" style={{ padding: '14px 4px 4px' }}>
              <div className="small muted">從 <b style={{ color: 'var(--text-1)' }}>{morning.name}</b> 出發</div>
            </div>
          </div>
        )}

        {stops.map((s, i) => {
          const prev: Locatable | null = i > 0 ? stops[i - 1] : morning
          const photo = photoFor(s.name, s.category)
          const note = s.note && <div className="small faint stop-note">{s.note}</div>
          return (
            <div key={s.id}>
              <Leg stop={s} from={prev} />
              <div className="stop">
                <div className="stop-rail">
                  <div className="stop-num">{i + 1}</div>
                  {i < stops.length - 1 && <div className="stop-line" />}
                </div>
                <div className={photo ? 'stop-card has-photo glass' : 'stop-card glass'}>
                  {photo && <Thumb photo={photo} />}
                  <div style={{ flex: 1, minWidth: 0 }}>
                    {s.arrive_time && <div className="stop-time">{shortTime(s.arrive_time)}</div>}
                    <div className="stop-name">{s.name}</div>
                    <div className="stop-meta">
                      {[s.category && CATEGORY_LABEL[s.category], s.stay_minutes != null && `停留 ${duration(s.stay_minutes)}`].filter(Boolean).join(' · ')}
                    </div>
                    {!photo && note}
                  </div>
                  {sorting ? (
                    <div className="stack" style={{ gap: 6 }}>
                      <button className="icon-btn sm" onClick={() => void move(i, -1)} disabled={i === 0} aria-label={`${s.name} 往前移`}><IconChevronUp size={16} /></button>
                      <button className="icon-btn sm" onClick={() => void move(i, 1)} disabled={i === stops.length - 1} aria-label={`${s.name} 往後移`}><IconChevronDown size={16} /></button>
                    </div>
                  ) : (
                    <div className="stack" style={{ gap: 6 }}>
                      <ExtLink href={placeUrl(s)} className="icon-btn sm" label={`在地圖上看 ${s.name}`}><IconMapPin size={16} /></ExtLink>
                      <button className="icon-btn sm" onClick={() => setEditing(s)} aria-label={`編輯 ${s.name}`}><IconPencil size={16} /></button>
                    </div>
                  )}
                  {photo && note}
                </div>
              </div>
            </div>
          )
        })}

        {tonight && (
          <>
            {stops.length > 0 && (
              <div className="leg">
                <div className="stop-rail" />
                <div className="leg-body">
                  <IconRoute size={16} />
                  <span className="leg-text">回住宿</span>
                  <ExtLink href={directionsUrl(stops[stops.length - 1], tonight)} className="btn btn-sm" label={`從 ${stops[stops.length - 1].name} 到 ${tonight.name} 的路線`}>路線</ExtLink>
                </div>
              </div>
            )}
            <div className="stop">
              <div className="stop-rail"><div className="stop-num" style={{ background: 'var(--accent-soft)', color: 'var(--text-1)' }}><IconBed size={14} /></div></div>
              <div className="stop-card has-photo glass">
                <Thumb photo={STAY_PHOTO} />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div className="small muted">今晚住</div>
                  <div className="stop-name">{tonight.name}</div>
                </div>
                <ExtLink href={placeUrl(tonight)} className="icon-btn sm" label={`在地圖上看 ${tonight.name}`}><IconMapPin size={16} /></ExtLink>
              </div>
            </div>
          </>
        )}
      </div>

      {credits.size > 0 && (
        <details className="photo-credits">
          <summary>照片來源</summary>
          {[...credits.values()].map(({ label, photo }) => (
            <div key={photo.file}>{label}：<ExtLink href={photo.source} label={`${label} 照片的原始頁面`}>{photo.by}</ExtLink>，{photo.license}（已裁切）</div>
          ))}
        </details>
      )}

      {stops.length === 0 && (
        <section className="card glass empty" style={{ marginTop: 12 }}>
          <p style={{ marginTop: 0 }}>這天還沒有行程。</p>
          <div className="row" style={{ justifyContent: 'center', flexWrap: 'wrap' }}>
            <button className="btn btn-primary" onClick={() => setEditing('new')} disabled={ctx.readOnly}><IconPlus size={16} />新增一站</button>
            <button className="btn" onClick={() => ctx.go('more')}>貼上匯入</button>
          </div>
          <p className="hint" style={{ marginBottom: 0 }}>把想去的地方告訴 Claude，排好順序和交通後會給你一段 JSON，到「更多 → 匯入行程」貼上就好。</p>
        </section>
      )}

      {editing && (
        <StopForm
          ctx={ctx}
          stop={editing === 'new' ? undefined : editing}
          day={day}
          onClose={() => setEditing(null)}
        />
      )}
    </main>
  )
}

function Thumb({ photo }: { photo: StopPhoto }) {
  return <img className="stop-photo" src={photoUrl(photo)} alt="" width={76} height={76} loading="lazy" decoding="async" />
}

/** 兩站之間：怎麼過來、幾分鐘、多少錢、路線連結 */
function Leg({ stop, from }: { stop: Stop; from: Locatable | null }) {
  const mode = stop.transport_mode
  const Icon = mode ? MODE_ICON[mode] : IconRoute
  const parts = [
    mode ? TRANSPORT_LABEL[mode] : from ? '交通方式未定' : null,
    stop.transport_minutes != null ? `約 ${duration(stop.transport_minutes)}` : null,
    stop.transport_fare != null ? money(stop.transport_fare, stop.transport_currency) : null,
  ].filter(Boolean)
  if (!from && !mode && !stop.transport_note) return null
  return (
    <div className="leg">
      <div className="stop-rail" />
      <div className="leg-body">
        <Icon size={16} />
        <span className="leg-text">
          {parts.join(' · ') || '從目前位置出發'}
          {stop.transport_note && <span className="leg-note">{stop.transport_note}</span>}
        </span>
        {/* 搭飛機那段 Google 地圖查不到路線，不放按鈕 */}
        {mode !== 'flight' && (
          <ExtLink
            href={directionsUrl(from, stop, mode)}
            className="btn btn-sm"
            label={from ? `從 ${from.name} 到 ${stop.name} 的路線` : `從目前位置到 ${stop.name} 的路線`}
          >
            路線
          </ExtLink>
        )}
      </div>
    </div>
  )
}
