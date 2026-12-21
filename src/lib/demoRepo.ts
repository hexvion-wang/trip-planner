// 示範模式：資料只存在這台瀏覽器的 localStorage，不連任何伺服器。
// 用途：還沒設定 Supabase 時先看介面、試操作。開兩個分頁會互相同步（模擬共編）。
import { addDays, nowIn } from './dates'
import type { Repo, Row, TableName } from './repo'
import type { Trip, TripBundle } from './types'

const KEY = 'trip-demo-db-v1'
const ME = 'demo-me'
type Db = Record<TableName | 'trips' | 'trip_members', Row[]>

function load(): Db {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) return JSON.parse(raw) as Db
  } catch { /* 讀不到就重建 */ }
  const db = seed()
  save(db)
  return db
}
function save(db: Db) {
  try { localStorage.setItem(KEY, JSON.stringify(db)) } catch { /* 忽略 */ }
}

const id = () => crypto.randomUUID()

/** 範例資料：大阪 5 天，從今天往後 40 天出發 */
function seed(): Db {
  const tripId = id()
  const s = addDays(nowIn('Asia/Tokyo').date, 40)
  const d = (n: number) => addDays(s, n)
  const stop = (day: string, position: number, r: Row) => ({
    id: id(), trip_id: tripId, day, position, arrive_time: null, stay_minutes: null, address: null, lat: null, lng: null,
    category: 'spot', note: null, transport_mode: null, transport_minutes: null, transport_fare: null,
    transport_currency: 'JPY', transport_note: null, ...r,
  })
  return {
    trips: [{ id: tripId, title: '大阪（範例）', start_date: s, end_date: d(4), timezone: 'Asia/Tokyo', base_currency: 'TWD', jpy_rate: 0.21 }],
    trip_members: [
      { trip_id: tripId, user_id: ME, nickname: '我', role: 'owner' },
      // 範例暱稱用通用的，不要放真實旅伴的稱呼（這份程式碼會公開）
      { trip_id: tripId, user_id: 'demo-b', nickname: '旅伴 A', role: 'editor' },
      { trip_id: tripId, user_id: 'demo-c', nickname: '旅伴 B', role: 'editor' },
      { trip_id: tripId, user_id: 'demo-d', nickname: '旅伴 C', role: 'editor' },
    ],
    stops: [
      stop(d(0), 0, { arrive_time: '13:40', name: '關西國際機場', lat: 34.432, lng: 135.2304, category: 'transport', transport_mode: 'flight', transport_note: '範例航班' }),
      stop(d(0), 1, { arrive_time: '15:30', name: '難波的飯店（範例）', address: '大阪市中央區難波', category: 'stay', stay_minutes: 60, transport_mode: 'train', transport_minutes: 40, transport_note: '南海電鐵到難波（範例，出發前再查）' }),
      stop(d(0), 2, { arrive_time: '18:00', name: '道頓堀', lat: 34.6687, lng: 135.5013, category: 'food', stay_minutes: 120, transport_mode: 'walk', transport_minutes: 10 }),
      stop(d(1), 0, { arrive_time: '08:30', name: '日本環球影城', lat: 34.6654, lng: 135.4323, stay_minutes: 600, transport_mode: 'train', transport_minutes: 35, transport_note: '轉 JR ゆめ咲線到ユニバーサルシティ站（範例）', note: '快速通關要先買' }),
      stop(d(2), 0, { arrive_time: '09:30', name: '奈良公園', lat: 34.6851, lng: 135.843, stay_minutes: 90, transport_mode: 'train', transport_minutes: 45, transport_note: '近鐵奈良線到近鐵奈良站（範例）' }),
      stop(d(2), 1, { arrive_time: '11:15', name: '東大寺', lat: 34.689, lng: 135.8398, stay_minutes: 90, transport_mode: 'walk', transport_minutes: 10 }),
      stop(d(3), 0, { arrive_time: '10:00', name: '大阪城', lat: 34.6873, lng: 135.5262, stay_minutes: 120, transport_mode: 'subway', transport_minutes: 20 }),
      stop(d(3), 1, { arrive_time: '13:00', name: '黑門市場', lat: 34.6655, lng: 135.5065, category: 'food', stay_minutes: 90, transport_mode: 'subway', transport_minutes: 15 }),
      stop(d(4), 0, { arrive_time: '12:30', name: '關西國際機場', lat: 34.432, lng: 135.2304, category: 'transport', transport_mode: 'train', transport_minutes: 45 }),
    ],
    stays: [
      { id: id(), trip_id: tripId, name: '難波的飯店（範例）', address: '大阪市中央區難波', lat: null, lng: null, check_in: s, check_in_time: '15:00', check_out: d(4), check_out_time: '11:00', note: null },
    ],
    flights: [
      { id: id(), trip_id: tripId, direction: 'outbound', airline: '範例航空', flight_no: 'XX 123', from_airport: 'TPE', to_airport: 'KIX', depart_date: s, depart_time: '09:20', arrive_date: s, arrive_time: '13:00', baggage: '託運 23 kg', note: null },
      { id: id(), trip_id: tripId, direction: 'return', airline: '範例航空', flight_no: 'XX 124', from_airport: 'KIX', to_airport: 'TPE', depart_date: d(4), depart_time: '15:00', arrive_date: d(4), arrive_time: '17:00', baggage: '託運 23 kg', note: null },
    ],
    expenses: [
      { id: id(), trip_id: tripId, paid_by: ME, amount: 3200, currency: 'JPY', rate: 0.21, split_with: [ME, 'demo-b', 'demo-c', 'demo-d'], owner_id: null, category: '餐飲', spent_on: s, note: '章魚燒（範例）' },
      { id: id(), trip_id: tripId, paid_by: 'demo-b', amount: 1800, currency: 'JPY', rate: 0.21, split_with: [ME, 'demo-b'], owner_id: null, category: '交通', spent_on: s, note: '南海電鐵（範例）' },
      { id: id(), trip_id: tripId, paid_by: ME, amount: 900, currency: 'JPY', rate: 0.21, split_with: [ME], owner_id: ME, category: '購物', spent_on: s, note: '自己買的零食（範例）' },
    ],
    checklist_items: [
      { id: id(), trip_id: tripId, kind: 'todo', title: '填 Visit Japan Web', owner_id: null, assignee: null, done: false, position: 0 },
      { id: id(), trip_id: tripId, kind: 'todo', title: '買 USJ 快速通關', owner_id: null, assignee: 'demo-b', done: false, position: 1 },
      { id: id(), trip_id: tripId, kind: 'packing', title: '延長線', owner_id: null, assignee: ME, done: false, position: 2 },
    ],
    places: [
      { id: id(), trip_id: tripId, name: '東大寺', category: 'spot', region: '奈良', address: null, lat: 34.689, lng: 135.8398, hours: '7:30–17:30（範例，出發前再查）', price: '大人 ¥800（範例）', stay_hint: '90 分', url: null, note: null, favorite: true },
      { id: id(), trip_id: tripId, name: '通天閣', category: 'spot', region: '大阪', address: null, lat: 34.6525, lng: 135.5063, hours: null, price: null, stay_hint: '1 小時', url: null, note: '新世界一帶可以順便吃串炸', favorite: false },
      { id: id(), trip_id: tripId, name: '黑門市場', category: 'food', region: '大阪', address: null, lat: 34.6655, lng: 135.5065, hours: null, price: null, stay_hint: null, url: null, note: null, favorite: false },
    ],
    shopping_items: [
      { id: id(), trip_id: tripId, name: '眼藥水（範例）', qty: 2, price: 600, currency: 'JPY', owner_id: ME, where_to: '藥妝店', bought: false, note: null },
    ],
  }
}

export function demoRepo(): Repo {
  let db = load()
  const bc = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('trip-demo') : null
  const listeners = new Set<() => void>()
  const changed = () => {
    save(db)
    bc?.postMessage('changed')
    listeners.forEach((f) => f())
  }
  bc?.addEventListener('message', () => {
    db = load()
    listeners.forEach((f) => f())
  })
  const byTrip = (t: TableName | 'trip_members', tripId: string) => db[t].filter((r) => r.trip_id === tripId)

  return {
    kind: 'demo',
    async getSession() { return { userId: ME, email: null } },
    onAuthChange() { return () => {} },
    async signIn() { return null },
    async signOut() {},
    async handleAuthLink() { return { needsPassword: false, error: null } },
    async setPassword() { return null },
    async sendPasswordReset() { return '示範模式沒有帳號，不需要重設密碼' },

    async listTrips() {
      const mine = new Set(db.trip_members.filter((m) => m.user_id === ME).map((m) => m.trip_id))
      return db.trips.filter((t) => mine.has(t.id)) as unknown as Trip[]
    },
    async createTrip(title, start, end, nickname) {
      const tripId = id()
      db.trips.push({ id: tripId, title, start_date: start, end_date: end, timezone: 'Asia/Tokyo', base_currency: 'TWD', jpy_rate: null })
      db.trip_members.push({ trip_id: tripId, user_id: ME, nickname, role: 'owner' })
      changed()
      return tripId
    },
    async updateTrip(tripId, patch) {
      db.trips = db.trips.map((t) => (t.id === tripId ? { ...t, ...patch } : t))
      changed()
    },
    async loadBundle(tripId) {
      db = load()
      const trip = db.trips.find((t) => t.id === tripId)
      if (!trip) throw new Error('找不到這趟旅程')
      return {
        trip, members: byTrip('trip_members', tripId), stops: byTrip('stops', tripId), stays: byTrip('stays', tripId),
        flights: byTrip('flights', tripId), expenses: byTrip('expenses', tripId), checklist: byTrip('checklist_items', tripId),
        places: byTrip('places', tripId), shopping: byTrip('shopping_items', tripId),
      } as unknown as TripBundle
    },
    async insert(table, rows) {
      db[table].push(...rows.map((r) => ({ id: id(), ...r })))
      changed()
    },
    async update(table, rowId, patch) {
      db[table] = db[table].map((r) => (r.id === rowId ? { ...r, ...patch } : r))
      changed()
    },
    async remove(table, rowId) {
      db[table] = db[table].filter((r) => r.id !== rowId)
      changed()
    },
    async addMember(tripId, email, nickname) {
      // 示範模式沒有真的帳號：直接用 Email 當成員代號
      db.trip_members.push({ trip_id: tripId, user_id: `demo-${email}`, nickname, role: 'editor' })
      changed()
      return true
    },
    async updateNickname(tripId, userId, nickname) {
      db.trip_members = db.trip_members.map((m) => (m.trip_id === tripId && m.user_id === userId ? { ...m, nickname } : m))
      changed()
    },
    async removeMember(tripId, userId) {
      db.trip_members = db.trip_members.filter((m) => !(m.trip_id === tripId && m.user_id === userId))
      changed()
    },
    subscribe(_tripId, onChange) {
      listeners.add(onChange)
      return () => listeners.delete(onChange)
    },
  }
}

/** 清掉示範資料，下次重新產生範例 */
export function resetDemo() {
  try { localStorage.removeItem(KEY) } catch { /* 忽略 */ }
}
