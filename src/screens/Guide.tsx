import { useState, type FormEvent } from 'react'
import { IconBulb, IconCalendarPlus, IconChevronDown, IconExternalLink, IconMapPin, IconPencil, IconPlus, IconStar, IconStarFilled } from '@tabler/icons-react'
import { ExtLink, Field, Seg, Sheet } from '../components/ui'
import { GUIDE_UPDATED, JAPAN_GUIDE } from '../lib/guides'
import { tripDays } from '../lib/dates'
import { dayLabel, parseCoords } from '../lib/format'
import { placeUrl } from '../lib/maps'
import { filterPlaces, PLACE_CATEGORY_LABEL, placeToStop, regionsOf, scheduledDays, type PlaceFilter } from '../lib/places'
import type { Place, PlaceCategory } from '../lib/types'
import { blank, CoordField, coordText, Footer, useSave } from './forms'
import { showPlanDay } from './Itinerary'
import type { Ctx } from './TripApp'

const CATS: { id: PlaceFilter['category']; label: string }[] = [
  { id: 'all', label: '全部' }, { id: 'spot', label: '景點' }, { id: 'food', label: '美食' }, { id: 'shop', label: '逛街' },
  { id: 'transport', label: '交通' }, { id: 'other', label: '其他' }, { id: 'fav', label: '收藏' },
]

type View = 'places' | 'howto'

export function Guide({ ctx }: { ctx: Ctx }) {
  const { b } = ctx
  const [view, setView] = useState<View>(() => (sessionStorage.getItem('guide-view') === 'howto' ? 'howto' : 'places'))
  const chooseView = (v: View) => { sessionStorage.setItem('guide-view', v); setView(v) }
  const [f, setF] = useState<PlaceFilter>({ category: 'all', region: null, query: '' })
  const [editing, setEditing] = useState<Place | 'new' | null>(null)
  const [scheduling, setScheduling] = useState<Place | null>(null)
  const [err, setErr] = useState<string | null>(null)
  const regions = regionsOf(b.places)
  const list = filterPlaces(b.places, f)
  const days = tripDays(b.trip.start_date, b.trip.end_date)
  const dayNo = (d: string) => days.indexOf(d) + 1

  async function toggleFav(p: Place) {
    setErr(null)
    try {
      await ctx.mutate(() => ctx.repo.update('places', p.id, { favorite: !p.favorite }))
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e))
    }
  }

  return (
    <main className="page">
      <div className="page-head">
        <div>
          <div className="eyebrow">{b.trip.title}</div>
          <h1 className="title">攻略</h1>
        </div>
        {view === 'places' && <button className="icon-btn" onClick={() => setEditing('new')} aria-label="新增地點" disabled={ctx.readOnly}><IconPlus size={20} /></button>}
      </div>

      <div style={{ marginBottom: 12 }}>
        <Seg<View> label="地點或指南" value={view} onChange={chooseView} options={[{ id: 'places', label: '地點' }, { id: 'howto', label: '出入境與交通' }]} />
      </div>

      {view === 'howto' ? <HowTo /> : <>

      <div className="seg glass glass-refract" role="group" aria-label="分類">
        {CATS.map((c) => <button key={c.id} aria-pressed={f.category === c.id} onClick={() => setF({ ...f, category: c.id })}>{c.label}</button>)}
      </div>
      <input className="search glass" style={{ marginTop: 12 }} type="search" placeholder="搜尋名稱、地區、備註" value={f.query} onChange={(e) => setF({ ...f, query: e.target.value })} aria-label="搜尋攻略" />
      {regions.length > 1 && (
        <div className="chips" style={{ marginTop: 10 }} role="group" aria-label="地區">
          <button className="chip" aria-pressed={f.region == null} onClick={() => setF({ ...f, region: null })}>全部地區</button>
          {regions.map((r) => <button key={r} className="chip" aria-pressed={f.region === r} onClick={() => setF({ ...f, region: f.region === r ? null : r })}>{r}</button>)}
        </div>
      )}
      {err && <p className="error" role="alert">{err}</p>}

      <div className="stack" style={{ marginTop: 14 }}>
        {list.map((p) => {
          const sched = scheduledDays(p, b.stops).filter((d) => days.includes(d))
          return (
            <section key={p.id} className="card glass">
              <div className="row" style={{ alignItems: 'flex-start' }}>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div className="chips" style={{ marginBottom: 4 }}>
                    <span className="chip">{PLACE_CATEGORY_LABEL[p.category]}</span>
                    {p.region && <span className="chip">{p.region}</span>}
                    {sched.length > 0 && <span className="chip ok">已排 {sched.map((d) => `Day ${dayNo(d)}`).join('、')}</span>}
                  </div>
                  <div className="stop-name">{p.name}</div>
                </div>
                <button className="icon-btn sm" onClick={() => void toggleFav(p)} aria-pressed={p.favorite} aria-label={p.favorite ? `取消收藏 ${p.name}` : `收藏 ${p.name}`} disabled={ctx.readOnly}>
                  {p.favorite ? <IconStarFilled size={16} style={{ color: 'var(--warn)' }} /> : <IconStar size={16} />}
                </button>
              </div>
              {(p.hours || p.price || p.stay_hint) && (
                <dl className="place-meta">
                  {p.hours && <><dt>營業</dt><dd>{p.hours}</dd></>}
                  {p.price && <><dt>門票</dt><dd>{p.price}</dd></>}
                  {p.stay_hint && <><dt>停留</dt><dd>{p.stay_hint}</dd></>}
                </dl>
              )}
              {p.note && <p className="small faint" style={{ margin: '8px 0 0', overflowWrap: 'anywhere' }}>{p.note}</p>}
              <div className="row" style={{ marginTop: 12, flexWrap: 'wrap' }}>
                <ExtLink href={placeUrl(p)} className="btn btn-sm" label={`在地圖上看 ${p.name}`}><IconMapPin size={15} />地圖</ExtLink>
                {p.url && <ExtLink href={p.url} className="btn btn-sm" label={`${p.name} 的官網`}><IconExternalLink size={15} />官網</ExtLink>}
                <button className="btn btn-sm" onClick={() => setScheduling(p)} disabled={ctx.readOnly}><IconCalendarPlus size={15} />排進行程</button>
                <span className="spacer" />
                <button className="icon-btn sm" onClick={() => setEditing(p)} aria-label={`編輯 ${p.name}`}><IconPencil size={16} /></button>
              </div>
            </section>
          )
        })}
      </div>

      {list.length === 0 && (
        <section className="card glass empty">
          {b.places.length === 0 ? (
            <>
              <p style={{ marginTop: 0 }}>還沒有候選地點。</p>
              <p className="small faint">想去的景點、餐廳、商店都可以先放這裡，記下營業時間和門票，決定好再排進某一天。</p>
              <button className="btn btn-primary" onClick={() => setEditing('new')} disabled={ctx.readOnly}><IconPlus size={16} />新增地點</button>
            </>
          ) : (
            <p style={{ margin: 0 }}>沒有符合條件的地點。</p>
          )}
        </section>
      )}

      </>}

      {editing && <PlaceForm ctx={ctx} place={editing === 'new' ? undefined : editing} onClose={() => setEditing(null)} />}
      {scheduling && <ScheduleSheet ctx={ctx} place={scheduling} onClose={() => setScheduling(null)} />}
    </main>
  )
}

/** 出入境、交通、退稅的步驟（固定內容，不存資料庫） */
function HowTo() {
  return (
    <div className="stack">
      <p className="small muted" style={{ margin: '0 4px' }}>整理於 {GUIDE_UPDATED}。規定和票價常常變，出發前請再看一次官網。</p>
      {JAPAN_GUIDE.map((g) => (
        <details key={g.id} className="card glass guide-sec">
          <summary>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div className="stop-name">{g.title}</div>
              <div className="small muted">{g.lead}</div>
            </div>
            <IconChevronDown size={18} className="guide-chev" aria-hidden />
          </summary>
          <ol className="guide-steps">{g.steps.map((t, i) => <li key={i}>{t}</li>)}</ol>
          {g.tips && (
            <ul className="guide-tips">
              {g.tips.map((t, i) => <li key={i}><IconBulb size={15} aria-hidden />{t}</li>)}
            </ul>
          )}
          {g.links && (
            <div className="row" style={{ marginTop: 12, flexWrap: 'wrap' }}>
              {g.links.map((l) => <ExtLink key={l.url} href={l.url} className="btn btn-sm"><IconExternalLink size={15} />{l.label}</ExtLink>)}
            </div>
          )}
        </details>
      ))}
    </div>
  )
}

function ScheduleSheet({ ctx, place, onClose }: { ctx: Ctx; place: Place; onClose: () => void }) {
  const { b } = ctx
  const days = tripDays(b.trip.start_date, b.trip.end_date)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const already = scheduledDays(place, b.stops)

  async function pick(day: string) {
    setBusy(true)
    setErr(null)
    try {
      await ctx.mutate(() => ctx.repo.insert('stops', [placeToStop(place, day, b.stops)]))
      showPlanDay(day)
      onClose()
      ctx.go('plan')
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e))
      setBusy(false)
    }
  }
  return (
    <Sheet title={`把「${place.name}」排進…`} onClose={onClose}>
      <div className="stack" style={{ gap: 8 }}>
        <p className="small muted" style={{ margin: 0 }}>會加在那天的最後一站，之後可以到行程頁調整順序和交通。</p>
        {days.map((d, i) => {
          const n = b.stops.filter((s) => s.day === d).length
          return (
            <button key={d} className="btn" style={{ justifyContent: 'space-between' }} onClick={() => void pick(d)} disabled={busy || ctx.readOnly}>
              <span>Day {i + 1} · {dayLabel(d)}</span>
              <span className="small muted">{already.includes(d) ? '已經有了 · ' : ''}{n} 站</span>
            </button>
          )
        })}
        {err && <p className="error" role="alert">{err}</p>}
      </div>
    </Sheet>
  )
}

function PlaceForm({ ctx, place: p, onClose }: { ctx: Ctx; place?: Place; onClose: () => void }) {
  const [f, setF] = useState({
    name: p?.name ?? '', category: (p?.category ?? 'spot') as PlaceCategory, region: p?.region ?? '', address: p?.address ?? '',
    coords: coordText(p?.lat, p?.lng), hours: p?.hours ?? '', price: p?.price ?? '', stay: p?.stay_hint ?? '', url: p?.url ?? '', note: p?.note ?? '',
  })
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((s) => ({ ...s, [k]: v }))
  const { busy, err, setErr, save, remove } = useSave(ctx, 'places', p?.id, onClose)

  function submit(e: FormEvent) {
    e.preventDefault()
    const c = f.coords.trim() ? parseCoords(f.coords) : null
    if (f.coords.trim() && !c) return setErr('座標格式不對')
    const url = f.url.trim()
    if (url && !/^https?:\/\//.test(url)) return setErr('網址要以 https:// 開頭')
    void save({
      name: f.name.trim(), category: f.category, region: blank(f.region), address: blank(f.address), lat: c?.lat ?? null, lng: c?.lng ?? null,
      hours: blank(f.hours), price: blank(f.price), stay_hint: blank(f.stay), url: url || null, note: blank(f.note),
    })
  }

  return (
    <Sheet title={p ? '編輯地點' : '新增地點'} onClose={onClose}>
      <form className="stack" onSubmit={submit}>
        <Field label="名稱"><input required maxLength={80} placeholder="東大寺" value={f.name} onChange={(e) => set('name', e.target.value)} /></Field>
        <div className="field-row">
          <Field label="分類">
            <select value={f.category} onChange={(e) => set('category', e.target.value as PlaceCategory)}>
              {Object.entries(PLACE_CATEGORY_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </Field>
          <Field label="地區"><input maxLength={20} placeholder="大阪、奈良…" value={f.region} onChange={(e) => set('region', e.target.value)} /></Field>
        </div>
        <Field label="地址（選填）"><input value={f.address} onChange={(e) => set('address', e.target.value)} /></Field>
        <CoordField value={f.coords} onChange={(v) => set('coords', v)} />
        <Field label="營業時間（選填）"><input placeholder="7:30–17:30，週二休" value={f.hours} onChange={(e) => set('hours', e.target.value)} /></Field>
        <div className="field-row">
          <Field label="門票（選填）"><input placeholder="大人 ¥800" value={f.price} onChange={(e) => set('price', e.target.value)} /></Field>
          <Field label="建議停留（選填）" hint="寫「90 分」或「2 小時」，排進行程時會自動帶入"><input placeholder="90 分" value={f.stay} onChange={(e) => set('stay', e.target.value)} /></Field>
        </div>
        <Field label="官網（選填）"><input type="url" inputMode="url" placeholder="https://" value={f.url} onChange={(e) => set('url', e.target.value)} /></Field>
        <Field label="備註（選填）"><textarea value={f.note} onChange={(e) => set('note', e.target.value)} /></Field>
        <Footer busy={busy} err={err} readOnly={ctx.readOnly} onDelete={p ? remove : undefined} />
      </form>
    </Sheet>
  )
}
