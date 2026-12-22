import { useState } from 'react'
import { IconBed, IconChevronRight, IconMapPin, IconNavigation, IconPencil, IconPlane, IconPlus } from '@tabler/icons-react'
import { ExtLink } from '../components/ui'
import { nextStop, shortTime, stopsOfDay, tripPhase } from '../lib/dates'
import { dayLabel, duration, shortDate } from '../lib/format'
import { directionsUrl, placeUrl, TRANSPORT_LABEL } from '../lib/maps'
import { missingNights, nightCount, stayForNight } from '../lib/stays'
import type { Flight, Stay } from '../lib/types'
import { FlightForm, StayForm } from './forms'
import { showPlanDay } from './Itinerary'
import type { Ctx } from './TripApp'

export function Home({ ctx }: { ctx: Ctx }) {
  const { b, today, now } = ctx
  const t = b.trip
  const phase = tripPhase(t.start_date, t.end_date, today)
  const [editFlight, setEditFlight] = useState<Flight | 'new' | null>(null)
  const [editStay, setEditStay] = useState<Stay | 'new' | null>(null)

  // 今晚住哪：出發前看第一晚，旅行中看今天
  const night = phase.phase === 'before' ? t.start_date : today
  const tonight = phase.phase === 'after' ? null : stayForNight(b.stays, night)

  return (
    <main className="page">
      <div className="page-head">
        <div>
          <div className="eyebrow">{shortDate(t.start_date)} – {shortDate(t.end_date)}</div>
          <h1 className="title">{t.title}</h1>
        </div>
      </div>

      <div className="stack">
        {phase.phase === 'before' && (
          <section className="card glass hero-glow row">
            <div>
              <div className="eyebrow">距離出發</div>
              <div style={{ fontSize: 44, fontWeight: 800, lineHeight: 1.1 }} className="mono">{phase.daysLeft}<span style={{ fontSize: 18, fontWeight: 600 }}> 天</span></div>
            </div>
            <div className="spacer" />
            <button className="btn" onClick={() => ctx.go('plan')}>看行程<IconChevronRight size={16} /></button>
          </section>
        )}
        {phase.phase === 'during' && <NextStop ctx={ctx} dayNumber={phase.dayNumber} />}
        {phase.phase === 'after' && (
          <section className="card glass">
            <div className="eyebrow">旅程結束了</div>
            <p className="muted" style={{ marginBottom: 0 }}>辛苦了！記帳頁可以看最後誰該給誰多少。</p>
          </section>
        )}

        {tonight && (
          <section className="card glass row">
            <div className="icon-tile"><IconBed size={18} /></div>
            <div style={{ minWidth: 0 }}>
              <div className="small muted">{phase.phase === 'before' ? `第一晚 · ${dayLabel(night)}` : '今晚住'}</div>
              <div className="stop-name">{tonight.name}</div>
            </div>
            <div className="spacer" />
            <ExtLink href={directionsUrl(null, tonight)} className="btn btn-primary btn-sm" label={`導航到 ${tonight.name}`}><IconNavigation size={16} />導航</ExtLink>
          </section>
        )}

        <FlightsCard ctx={ctx} onEdit={setEditFlight} />
        <StaysCard ctx={ctx} onEdit={setEditStay} />
      </div>

      {editFlight && <FlightForm ctx={ctx} flight={editFlight === 'new' ? undefined : editFlight} onClose={() => setEditFlight(null)} />}
      {editStay && <StayForm ctx={ctx} stay={editStay === 'new' ? undefined : editStay} onClose={() => setEditStay(null)} />}
    </main>
  )
}

function NextStop({ ctx, dayNumber }: { ctx: Ctx; dayNumber: number }) {
  const todays = stopsOfDay(ctx.b.stops, ctx.today)
  const next = nextStop(todays, ctx.now)
  return (
    <section className="card glass hero-glow">
      <div className="row" style={{ marginBottom: 10 }}>
        <span className="chip">Day {dayNumber} · {dayLabel(ctx.today)}</span>
        <div className="spacer" />
        <button className="link-btn small" onClick={() => { showPlanDay(ctx.today); ctx.go('plan') }}>今天全部行程</button>
      </div>
      {next ? (
        <>
          <div className="small muted">下一站{next.arrive_time ? ` · ${shortTime(next.arrive_time)}` : ''}</div>
          <div className="title" style={{ fontSize: 24 }}>{next.name}</div>
          {next.transport_mode && (
            <div className="small muted" style={{ marginTop: 4 }}>
              {TRANSPORT_LABEL[next.transport_mode]}{next.transport_minutes != null ? ` 約 ${duration(next.transport_minutes)}` : ''}
              {next.transport_note && <span className="leg-note">{next.transport_note}</span>}
            </div>
          )}
          <div className="row" style={{ marginTop: 12 }}>
            <ExtLink href={directionsUrl(null, next, next.transport_mode)} className="btn btn-primary spacer" label={`從目前位置導航到 ${next.name}`}><IconNavigation size={18} />從這裡導航</ExtLink>
            <ExtLink href={placeUrl(next)} className="icon-btn" label={`在地圖上看 ${next.name}`}><IconMapPin size={18} /></ExtLink>
          </div>
        </>
      ) : (
        <p className="muted" style={{ margin: 0 }}>{todays.length ? '今天的行程都走完了。' : '今天還沒排行程。'}</p>
      )}
    </section>
  )
}

const DIR_LABEL = { outbound: '去程', return: '回程', other: '其他' } as const

function FlightsCard({ ctx, onEdit }: { ctx: Ctx; onEdit: (f: Flight | 'new') => void }) {
  const flights = [...ctx.b.flights].sort((a, b) => `${a.depart_date}${a.depart_time}`.localeCompare(`${b.depart_date}${b.depart_time}`))
  const [sel, setSel] = useState(0)
  const f = flights[Math.min(sel, flights.length - 1)]
  return (
    <section className="card glass">
      <div className="card-head">
        <div className="icon-tile"><IconPlane size={18} /></div>
        <h2 className="section-title">航班資訊</h2>
        <div className="spacer" />
        <button className="btn btn-sm" onClick={() => onEdit('new')} disabled={ctx.readOnly}><IconPlus size={14} />新增</button>
      </div>
      {!f ? (
        <p className="muted small" style={{ margin: 0 }}>還沒有航班。訂好機票後把班次和時間加進來，大家都看得到。</p>
      ) : (
        <>
          {flights.length > 1 && (
            <div className="seg" style={{ padding: 0, marginBottom: 12 }} role="group" aria-label="選擇航班">
              {flights.map((x, i) => <button key={x.id} aria-pressed={x === f} onClick={() => setSel(i)}>{DIR_LABEL[x.direction]}<small>{shortDate(x.depart_date)}</small></button>)}
            </div>
          )}
          <button className="flight" style={{ width: '100%', background: 'none', border: 0, cursor: 'pointer', padding: 0 }} onClick={() => onEdit(f)} aria-label="編輯這個航班">
            <div>
              <div className="iata">{f.from_airport ?? '—'}</div>
              <div className="big-time">{shortTime(f.depart_time) || '--:--'}</div>
              <div className="micro muted">{shortDate(f.depart_date)}</div>
            </div>
            <div className="flight-mid">
              <span>{f.airline ?? ''}</span>
              <IconPlane size={18} />
              {f.flight_no && <span className="flight-no">{f.flight_no}</span>}
            </div>
            <div>
              <div className="iata">{f.to_airport ?? '—'}</div>
              <div className="big-time">{shortTime(f.arrive_time) || '--:--'}</div>
              <div className="micro muted">{shortDate(f.arrive_date)}</div>
            </div>
          </button>
          {(f.baggage || f.note) && <p className="small muted" style={{ margin: '10px 0 0' }}>{[f.baggage, f.note].filter(Boolean).join(' · ')}</p>}
        </>
      )}
    </section>
  )
}

function StaysCard({ ctx, onEdit }: { ctx: Ctx; onEdit: (s: Stay | 'new') => void }) {
  const t = ctx.b.trip
  const stays = [...ctx.b.stays].sort((a, b) => a.check_in.localeCompare(b.check_in))
  const missing = missingNights(t.start_date, t.end_date, stays)
  return (
    <section className="card glass">
      <div className="card-head">
        <div className="icon-tile"><IconBed size={18} /></div>
        <h2 className="section-title">住宿資訊</h2>
        <div className="spacer" />
        <button className="btn btn-sm" onClick={() => onEdit('new')} disabled={ctx.readOnly}><IconPlus size={14} />新增</button>
      </div>
      {missing.length > 0 && (
        <p className="warn-text" style={{ marginTop: 0 }}>還有 {missing.length} 晚沒排住宿：{missing.map(shortDate).join('、')}</p>
      )}
      <div className="stack" style={{ gap: 10 }}>
        {stays.map((s) => (
          <div key={s.id} className="row" style={{ alignItems: 'flex-start' }}>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div className="stop-name">{s.name}</div>
              <div className="small muted mono">
                {shortDate(s.check_in)} {shortTime(s.check_in_time)} → {shortDate(s.check_out)} {shortTime(s.check_out_time)} · {nightCount(s)} 晚
              </div>
              {s.address && <div className="micro faint">{s.address}</div>}
            </div>
            <ExtLink href={placeUrl(s)} className="icon-btn sm" label={`在地圖上看 ${s.name}`}><IconMapPin size={16} /></ExtLink>
            <button className="icon-btn sm" onClick={() => onEdit(s)} aria-label={`編輯 ${s.name}`} disabled={ctx.readOnly}><IconPencil size={16} /></button>
          </div>
        ))}
        {stays.length === 0 && <p className="muted small" style={{ margin: 0 }}>還沒有住宿。</p>}
      </div>
    </section>
  )
}
