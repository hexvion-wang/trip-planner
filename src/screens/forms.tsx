import { useState, type FormEvent, type ReactNode } from 'react'
import { IconTrash } from '@tabler/icons-react'
import { Field, Sheet } from '../components/ui'
import { tripDays } from '../lib/dates'
import { CATEGORY_LABEL, dayLabel, parseCoords } from '../lib/format'
import { TRANSPORT_LABEL } from '../lib/maps'
import type { Row, TableName } from '../lib/repo'
import type { Flight, Stay, Stop, StopCategory, TransportMode } from '../lib/types'
import type { Ctx } from './TripApp'

export const blank = (s: string) => (s.trim() === '' ? null : s.trim())
const numOrNull = (s: string) => (s.trim() === '' ? null : Number(s))
export const coordText = (lat?: number | null, lng?: number | null) => (lat != null && lng != null ? `${lat}, ${lng}` : '')
const NO_IDS = '不要填訂房／訂票編號、取票序號或護照號碼。'

/** 共用的存檔／刪除邏輯 */
export function useSave(ctx: Ctx, table: TableName, id: string | undefined, onDone: () => void) {
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const run = async (fn: () => Promise<unknown>) => {
    setBusy(true)
    setErr(null)
    try {
      await ctx.mutate(fn)
      onDone()
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e))
      setBusy(false)
    }
  }
  return {
    busy, err, setErr,
    save: (row: Row) => run(() => (id ? ctx.repo.update(table, id, row) : ctx.repo.insert(table, [{ trip_id: ctx.b.trip.id, ...row }]))),
    remove: () => {
      if (id && confirm('確定要刪除嗎？刪了就不能復原。')) void run(() => ctx.repo.remove(table, id))
    },
  }
}

export function Footer({ busy, err, onDelete, readOnly }: { busy: boolean; err: string | null; onDelete?: () => void; readOnly: boolean }) {
  return (
    <>
      {err && <p className="error" role="alert">{err}</p>}
      {readOnly && <p className="warn-text">目前離線，不能存檔。</p>}
      <div className="row" style={{ marginTop: 4 }}>
        {onDelete && (
          <button type="button" className="btn btn-danger" onClick={onDelete} disabled={busy || readOnly}>
            <IconTrash size={16} />刪除
          </button>
        )}
        <button className="btn btn-primary spacer" disabled={busy || readOnly}>{busy ? '儲存中…' : '儲存'}</button>
      </div>
    </>
  )
}

export function CoordField({ value, onChange }: { value: string; onChange: (v: string) => void }): ReactNode {
  const bad = value.trim() !== '' && !parseCoords(value)
  return (
    <Field label="座標（選填）" hint="在 Google 地圖長按地點會出現座標，複製貼在這裡；也可以直接貼地圖網址。有座標的導航最準。">
      <input inputMode="text" placeholder="34.6654, 135.4323" value={value} onChange={(e) => onChange(e.target.value)} />
      {bad && <small className="error">看不出座標，格式像「34.66, 135.43」</small>}
    </Field>
  )
}

// ---------------- 行程的一站 ----------------
export function StopForm({ ctx, stop, day, onClose }: { ctx: Ctx; stop?: Stop; day: string; onClose: () => void }) {
  const s = stop
  const [f, setF] = useState({
    day: s?.day ?? day,
    time: s?.arrive_time?.slice(0, 5) ?? '',
    name: s?.name ?? '',
    address: s?.address ?? '',
    coords: coordText(s?.lat, s?.lng),
    category: (s?.category ?? 'spot') as StopCategory,
    stay: s?.stay_minutes?.toString() ?? '',
    note: s?.note ?? '',
    mode: (s?.transport_mode ?? '') as TransportMode | '',
    minutes: s?.transport_minutes?.toString() ?? '',
    fare: s?.transport_fare?.toString() ?? '',
    tnote: s?.transport_note ?? '',
  })
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((p) => ({ ...p, [k]: v }))
  const { busy, err, setErr, save, remove } = useSave(ctx, 'stops', s?.id, onClose)

  function submit(e: FormEvent) {
    e.preventDefault()
    const c = f.coords.trim() ? parseCoords(f.coords) : null
    if (f.coords.trim() && !c) return setErr('座標格式不對')
    // 新增、或換到別天：排在那天最後
    const sameDay = ctx.b.stops.filter((x) => x.day === f.day && x.id !== s?.id).map((x) => x.position)
    void save({
      day: f.day,
      ...(s && s.day === f.day ? {} : { position: sameDay.length ? Math.max(...sameDay) + 1 : 0 }),
      arrive_time: blank(f.time), name: f.name.trim(), address: blank(f.address),
      lat: c?.lat ?? null, lng: c?.lng ?? null, category: f.category,
      stay_minutes: numOrNull(f.stay), note: blank(f.note),
      transport_mode: f.mode || null, transport_minutes: numOrNull(f.minutes), transport_fare: numOrNull(f.fare),
      transport_note: blank(f.tnote),
    })
  }

  return (
    <Sheet title={s ? '編輯這一站' : '新增一站'} onClose={onClose}>
      <form className="stack" onSubmit={submit}>
        <Field label="地點名稱"><input required maxLength={80} placeholder="日本環球影城" value={f.name} onChange={(e) => set('name', e.target.value)} /></Field>
        <div className="field-row">
          <Field label="哪一天">
            <select value={f.day} onChange={(e) => set('day', e.target.value)}>
              {tripDays(ctx.b.trip.start_date, ctx.b.trip.end_date).map((d, i) => <option key={d} value={d}>Day {i + 1} · {dayLabel(d)}</option>)}
            </select>
          </Field>
          <Field label="抵達時間"><input type="time" value={f.time} onChange={(e) => set('time', e.target.value)} /></Field>
        </div>
        <div className="field-row">
          <Field label="類別">
            <select value={f.category} onChange={(e) => set('category', e.target.value as StopCategory)}>
              {Object.entries(CATEGORY_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </Field>
          <Field label="停留（分鐘）"><input type="number" min={0} max={1440} inputMode="numeric" value={f.stay} onChange={(e) => set('stay', e.target.value)} /></Field>
        </div>
        <Field label="地址（選填）"><input value={f.address} onChange={(e) => set('address', e.target.value)} /></Field>
        <CoordField value={f.coords} onChange={(v) => set('coords', v)} />
        <Field label="備註（選填）"><textarea value={f.note} onChange={(e) => set('note', e.target.value)} /></Field>

        <h3 className="section-title" style={{ fontSize: 15, marginTop: 6 }}>怎麼到這一站</h3>
        <div className="field-row">
          <Field label="交通方式">
            <select value={f.mode} onChange={(e) => set('mode', e.target.value as TransportMode | '')}>
              <option value="">未定</option>
              {Object.entries(TRANSPORT_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </Field>
          <Field label="大約幾分鐘"><input type="number" min={0} max={1440} inputMode="numeric" value={f.minutes} onChange={(e) => set('minutes', e.target.value)} /></Field>
        </div>
        <Field label="車資（日圓，選填）"><input type="number" min={0} inputMode="numeric" value={f.fare} onChange={(e) => set('fare', e.target.value)} /></Field>
        <Field label="搭乘說明（選填）" hint="例如：JR 大阪環狀線外回り，3 號月台，往西九条"><input value={f.tnote} onChange={(e) => set('tnote', e.target.value)} /></Field>
        <Footer busy={busy} err={err} readOnly={ctx.readOnly} onDelete={s ? remove : undefined} />
      </form>
    </Sheet>
  )
}

// ---------------- 住宿 ----------------
export function StayForm({ ctx, stay, onClose }: { ctx: Ctx; stay?: Stay; onClose: () => void }) {
  const t = ctx.b.trip
  const [f, setF] = useState({
    name: stay?.name ?? '', address: stay?.address ?? '', coords: coordText(stay?.lat, stay?.lng),
    inDate: stay?.check_in ?? t.start_date, inTime: stay?.check_in_time?.slice(0, 5) ?? '15:00',
    outDate: stay?.check_out ?? t.end_date, outTime: stay?.check_out_time?.slice(0, 5) ?? '11:00',
    note: stay?.note ?? '',
  })
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((p) => ({ ...p, [k]: v }))
  const { busy, err, setErr, save, remove } = useSave(ctx, 'stays', stay?.id, onClose)

  function submit(e: FormEvent) {
    e.preventDefault()
    if (f.outDate <= f.inDate) return setErr('退房日要晚於入住日')
    const c = f.coords.trim() ? parseCoords(f.coords) : null
    if (f.coords.trim() && !c) return setErr('座標格式不對')
    void save({
      name: f.name.trim(), address: blank(f.address), lat: c?.lat ?? null, lng: c?.lng ?? null,
      check_in: f.inDate, check_in_time: blank(f.inTime), check_out: f.outDate, check_out_time: blank(f.outTime), note: blank(f.note),
    })
  }

  return (
    <Sheet title={stay ? '編輯住宿' : '新增住宿'} onClose={onClose}>
      <form className="stack" onSubmit={submit}>
        <Field label="住宿名稱"><input required maxLength={80} value={f.name} onChange={(e) => set('name', e.target.value)} /></Field>
        <Field label="地址" hint="導航會用這個地址；日文地址直接貼上就好"><input value={f.address} onChange={(e) => set('address', e.target.value)} /></Field>
        <CoordField value={f.coords} onChange={(v) => set('coords', v)} />
        <div className="field-row">
          <Field label="入住日"><input type="date" required value={f.inDate} onChange={(e) => set('inDate', e.target.value)} /></Field>
          <Field label="入住時間"><input type="time" value={f.inTime} onChange={(e) => set('inTime', e.target.value)} /></Field>
        </div>
        <div className="field-row">
          <Field label="退房日"><input type="date" required value={f.outDate} min={f.inDate} onChange={(e) => set('outDate', e.target.value)} /></Field>
          <Field label="退房時間"><input type="time" value={f.outTime} onChange={(e) => set('outTime', e.target.value)} /></Field>
        </div>
        <Field label="備註（選填）" hint={NO_IDS}><textarea value={f.note} onChange={(e) => set('note', e.target.value)} /></Field>
        <Footer busy={busy} err={err} readOnly={ctx.readOnly} onDelete={stay ? remove : undefined} />
      </form>
    </Sheet>
  )
}

// ---------------- 航班 ----------------
export function FlightForm({ ctx, flight, onClose }: { ctx: Ctx; flight?: Flight; onClose: () => void }) {
  const t = ctx.b.trip
  const dir = flight?.direction ?? (ctx.b.flights.some((x) => x.direction === 'outbound') ? 'return' : 'outbound')
  const defDate = dir === 'return' ? t.end_date : t.start_date
  const [f, setF] = useState({
    direction: dir, airline: flight?.airline ?? '', no: flight?.flight_no ?? '',
    from: flight?.from_airport ?? '', to: flight?.to_airport ?? '',
    dDate: flight?.depart_date ?? defDate, dTime: flight?.depart_time?.slice(0, 5) ?? '',
    aDate: flight?.arrive_date ?? defDate, aTime: flight?.arrive_time?.slice(0, 5) ?? '',
    baggage: flight?.baggage ?? '', note: flight?.note ?? '',
  })
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((p) => ({ ...p, [k]: v }))
  const { busy, err, setErr, save, remove } = useSave(ctx, 'flights', flight?.id, onClose)
  const iata = (s: string) => s.trim().toUpperCase()

  function submit(e: FormEvent) {
    e.preventDefault()
    const no = f.no.trim().toUpperCase()
    if (no && !/^[A-Z0-9]{2,3} ?[0-9]{1,4}[A-Z]?$/.test(no)) return setErr('班次格式像「IT 216」或「JX821」')
    for (const code of [f.from, f.to]) if (code && !/^[A-Za-z]{3}$/.test(code.trim())) return setErr('機場代碼是 3 個英文字母，例如 TPE、KIX')
    void save({
      direction: f.direction, airline: blank(f.airline), flight_no: no || null,
      from_airport: blank(iata(f.from)), to_airport: blank(iata(f.to)),
      depart_date: blank(f.dDate), depart_time: blank(f.dTime), arrive_date: blank(f.aDate), arrive_time: blank(f.aTime),
      baggage: blank(f.baggage), note: blank(f.note),
    })
  }

  return (
    <Sheet title={flight ? '編輯航班' : '新增航班'} onClose={onClose}>
      <form className="stack" onSubmit={submit}>
        <div className="seg glass" role="group" aria-label="去程或回程">
          {(['outbound', 'return', 'other'] as const).map((d) => (
            <button type="button" key={d} aria-pressed={f.direction === d} onClick={() => set('direction', d)}>{{ outbound: '去程', return: '回程', other: '其他' }[d]}</button>
          ))}
        </div>
        <div className="field-row">
          <Field label="航空公司"><input value={f.airline} onChange={(e) => set('airline', e.target.value)} /></Field>
          <Field label="班次"><input placeholder="IT 216" autoCapitalize="characters" value={f.no} onChange={(e) => set('no', e.target.value)} /></Field>
        </div>
        <div className="field-row">
          <Field label="出發機場"><input placeholder="TPE" maxLength={3} autoCapitalize="characters" value={f.from} onChange={(e) => set('from', e.target.value)} /></Field>
          <Field label="抵達機場"><input placeholder="KIX" maxLength={3} autoCapitalize="characters" value={f.to} onChange={(e) => set('to', e.target.value)} /></Field>
        </div>
        <div className="field-row">
          <Field label="起飛日"><input type="date" value={f.dDate} onChange={(e) => set('dDate', e.target.value)} /></Field>
          <Field label="起飛時間（當地）"><input type="time" value={f.dTime} onChange={(e) => set('dTime', e.target.value)} /></Field>
        </div>
        <div className="field-row">
          <Field label="抵達日"><input type="date" value={f.aDate} onChange={(e) => set('aDate', e.target.value)} /></Field>
          <Field label="抵達時間（當地）"><input type="time" value={f.aTime} onChange={(e) => set('aTime', e.target.value)} /></Field>
        </div>
        <Field label="行李額度（選填）"><input placeholder="託運 20 kg、手提 7 kg" value={f.baggage} onChange={(e) => set('baggage', e.target.value)} /></Field>
        <Field label="備註（選填）" hint={NO_IDS}><textarea value={f.note} onChange={(e) => set('note', e.target.value)} /></Field>
        <Footer busy={busy} err={err} readOnly={ctx.readOnly} onDelete={flight ? remove : undefined} />
      </form>
    </Sheet>
  )
}
