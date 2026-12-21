// 「貼上 JSON 匯入」：Claude 排好行程後產生這個格式，貼進網頁就能一次建好。
// 只做檢查和轉換，不連資料庫；有錯就列出哪一筆、哪一欄。
import { isIsoDate } from './dates'
import type { PlaceCategory, StopCategory, TransportMode } from './types'

export const IMPORT_FORMAT = 'trip-planner/v1'

const MODES: TransportMode[] = ['walk', 'train', 'subway', 'bus', 'taxi', 'car', 'flight', 'ferry', 'other']
const STOP_CATS: StopCategory[] = ['spot', 'food', 'shop', 'transport', 'stay', 'other']
const PLACE_CATS: PlaceCategory[] = ['spot', 'food', 'shop', 'transport', 'other']
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/

/** 不該存進來的東西：看到就提醒（不擋，讓使用者自己刪） */
const SENSITIVE = [
  { re: /訂單編號|訂位代號|確認碼|取票(序號|代碼)|予約番号|確認番号|booking\s*(no|number|ref)|confirmation/i, label: '訂單或取票編號' },
  // 簡寫：「訂單 1234」「訂房#AB12CD」「預約：K8823」
  { re: /(訂單|訂房|訂位|預約|予約)\s*[#＃:：號]?\s*[A-Za-z0-9-]{4,}/, label: '訂單或取票編號' },
  { re: /護照|passport|身分證/i, label: '護照或身分證' },
  { re: /\b(?:\d[ -]?){13,19}\b/, label: '疑似卡號' },
]

export interface StopRow {
  day: string; position: number; arrive_time: string | null; stay_minutes: number | null
  name: string; address: string | null; lat: number | null; lng: number | null
  category: StopCategory | null; note: string | null
  transport_mode: TransportMode | null; transport_minutes: number | null; transport_fare: number | null
  transport_currency: string; transport_note: string | null
}
export interface StayRow {
  name: string; address: string | null; lat: number | null; lng: number | null
  check_in: string; check_in_time: string | null; check_out: string; check_out_time: string | null; note: string | null
}
export interface PlaceRow {
  name: string; category: PlaceCategory; region: string | null; address: string | null; lat: number | null; lng: number | null
  hours: string | null; price: string | null; stay_hint: string | null; url: string | null; note: string | null
}
export interface ImportResult {
  stops: StopRow[]
  stays: StayRow[]
  places: PlaceRow[]
  errors: string[]
  warnings: string[]
}

type Obj = Record<string, unknown>
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v)

export function parseImport(text: string, range?: { start: string; end: string }): ImportResult {
  const r: ImportResult = { stops: [], stays: [], places: [], errors: [], warnings: [] }
  let data: unknown
  try {
    data = JSON.parse(text)
  } catch {
    r.errors.push('不是正確的 JSON，請整段重新複製貼上')
    return r
  }
  if (!isObj(data)) {
    r.errors.push('最外層要是 { … }')
    return r
  }
  if (data.format !== IMPORT_FORMAT) r.errors.push(`format 要是 "${IMPORT_FORMAT}"`)

  // ---- 小工具：讀欄位，錯了就記下位置 ----
  const err = (path: string, msg: string) => r.errors.push(`${path}：${msg}`)
  const str = (o: Obj, k: string, path: string, opt: { required?: boolean; max?: number } = {}): string | null => {
    const v = o[k]
    if (v == null || v === '') {
      if (opt.required) err(`${path}.${k}`, '必填')
      return null
    }
    if (typeof v !== 'string') { err(`${path}.${k}`, '要是文字'); return null }
    const s = v.trim()
    if (opt.max && s.length > opt.max) err(`${path}.${k}`, `最多 ${opt.max} 字`)
    // 同一欄、同一類只提醒一次
    for (const label of new Set(SENSITIVE.filter(({ re }) => re.test(s)).map((x) => x.label))) {
      r.warnings.push(`${path}.${k} 看起來有${label}，建議刪掉再匯入`)
    }
    return s
  }
  const num = (o: Obj, k: string, path: string, min: number, max: number): number | null => {
    const v = o[k]
    if (v == null || v === '') return null
    if (typeof v !== 'number' || !Number.isFinite(v) || v < min || v > max) { err(`${path}.${k}`, `要是 ${min}～${max} 的數字`); return null }
    return v
  }
  const date = (o: Obj, k: string, path: string): string => {
    const v = o[k]
    if (!isIsoDate(v)) { err(`${path}.${k}`, '日期格式要是 YYYY-MM-DD'); return '' }
    return v
  }
  const time = (o: Obj, k: string, path: string): string | null => {
    const v = o[k]
    if (v == null || v === '') return null
    if (typeof v !== 'string' || !TIME.test(v)) { err(`${path}.${k}`, '時間格式要是 HH:MM（24 小時制）'); return null }
    return v
  }
  const oneOf = <T extends string>(o: Obj, k: string, path: string, list: T[]): T | null => {
    const v = o[k]
    if (v == null || v === '') return null
    if (!list.includes(v as T)) { err(`${path}.${k}`, `只能是 ${list.join('、')}`); return null }
    return v as T
  }
  const coords = (o: Obj, path: string) => {
    const lat = num(o, 'lat', path, -90, 90)
    const lng = num(o, 'lng', path, -180, 180)
    if ((lat == null) !== (lng == null)) err(path, 'lat 和 lng 要一起填')
    return { lat, lng }
  }
  const list = (k: string): unknown[] => {
    const v = data[k as keyof typeof data]
    if (v == null) return []
    if (!Array.isArray(v)) { r.errors.push(`${k} 要是陣列 [ … ]`); return [] }
    return v
  }
  const inRange = (d: string, path: string) => {
    if (range && d && (d < range.start || d > range.end)) err(path, `${d} 不在旅程日期（${range.start}～${range.end}）內`)
  }

  // ---- 行程的每一站：position 依同一天出現的順序 ----
  const posByDay = new Map<string, number>()
  list('stops').forEach((raw, i) => {
    const p = `stops[${i}]`
    if (!isObj(raw)) return err(p, '要是 { … }')
    const day = date(raw, 'day', p)
    inRange(day, `${p}.day`)
    const t = isObj(raw.transport) ? raw.transport : {}
    if (raw.transport != null && !isObj(raw.transport)) err(`${p}.transport`, '要是 { … }')
    const tp = `${p}.transport`
    const pos = posByDay.get(day) ?? 0
    posByDay.set(day, pos + 1)
    r.stops.push({
      day, position: pos,
      arrive_time: time(raw, 'time', p),
      stay_minutes: num(raw, 'stayMinutes', p, 0, 1440),
      name: str(raw, 'name', p, { required: true, max: 80 }) ?? '',
      address: str(raw, 'address', p),
      ...coords(raw, p),
      category: oneOf(raw, 'category', p, STOP_CATS),
      note: str(raw, 'note', p),
      transport_mode: oneOf(t, 'mode', tp, MODES),
      transport_minutes: num(t, 'minutes', tp, 0, 1440),
      transport_fare: num(t, 'fare', tp, 0, 1_000_000),
      transport_currency: str(t, 'currency', tp) ?? 'JPY',
      transport_note: str(t, 'note', tp),
    })
  })

  // ---- 住宿 ----
  list('stays').forEach((raw, i) => {
    const p = `stays[${i}]`
    if (!isObj(raw)) return err(p, '要是 { … }')
    const check_in = date(raw, 'checkIn', p)
    const check_out = date(raw, 'checkOut', p)
    if (check_in && check_out && check_out <= check_in) err(p, '退房日要晚於入住日')
    r.stays.push({
      name: str(raw, 'name', p, { required: true, max: 80 }) ?? '',
      address: str(raw, 'address', p),
      ...coords(raw, p),
      check_in, check_in_time: time(raw, 'checkInTime', p),
      check_out, check_out_time: time(raw, 'checkOutTime', p),
      note: str(raw, 'note', p),
    })
  })

  // ---- 攻略、候選景點 ----
  list('places').forEach((raw, i) => {
    const p = `places[${i}]`
    if (!isObj(raw)) return err(p, '要是 { … }')
    const url = str(raw, 'url', p)
    if (url && !/^https?:\/\//.test(url)) err(`${p}.url`, '要是 http:// 或 https:// 開頭的網址')
    r.places.push({
      name: str(raw, 'name', p, { required: true, max: 80 }) ?? '',
      category: oneOf(raw, 'category', p, PLACE_CATS) ?? 'spot',
      region: str(raw, 'region', p),
      address: str(raw, 'address', p),
      ...coords(raw, p),
      hours: str(raw, 'hours', p),
      price: str(raw, 'price', p),
      stay_hint: str(raw, 'stayHint', p),
      url,
      note: str(raw, 'note', p),
    })
  })

  if (!r.errors.length && !r.stops.length && !r.stays.length && !r.places.length) r.errors.push('沒有任何可以匯入的資料')
  return r
}
