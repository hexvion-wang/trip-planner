// 資料型別：欄位名稱和 supabase/migrations/001_init.sql 一致（snake_case）

/** YYYY-MM-DD */
export type IsoDate = string
/** HH:MM 或 HH:MM:SS */
export type ClockTime = string

export type TransportMode = 'walk' | 'train' | 'subway' | 'bus' | 'taxi' | 'car' | 'flight' | 'ferry' | 'other'
export type StopCategory = 'spot' | 'food' | 'shop' | 'transport' | 'stay' | 'other'
export type PlaceCategory = 'spot' | 'food' | 'shop' | 'transport' | 'other'

export interface Trip {
  id: string
  title: string
  start_date: IsoDate
  end_date: IsoDate
  timezone: string
  base_currency: string
  jpy_rate: number | null
}

export interface Member {
  trip_id: string
  user_id: string
  nickname: string
  role: 'owner' | 'editor'
}

/** 地圖連結需要的最少資訊 */
export interface Locatable {
  name: string
  address?: string | null
  lat?: number | null
  lng?: number | null
}

export interface Stop extends Locatable {
  id: string
  trip_id: string
  day: IsoDate
  position: number
  arrive_time: ClockTime | null
  stay_minutes: number | null
  category: StopCategory | null
  note: string | null
  transport_mode: TransportMode | null
  transport_minutes: number | null
  transport_fare: number | null
  transport_currency: string
  transport_note: string | null
}

export interface Stay extends Locatable {
  id: string
  trip_id: string
  check_in: IsoDate
  check_in_time: ClockTime | null
  check_out: IsoDate
  check_out_time: ClockTime | null
  note: string | null
}

export interface Flight {
  id: string
  trip_id: string
  direction: 'outbound' | 'return' | 'other'
  airline: string | null
  flight_no: string | null
  from_airport: string | null
  to_airport: string | null
  depart_date: IsoDate | null
  depart_time: ClockTime | null
  arrive_date: IsoDate | null
  arrive_time: ClockTime | null
  baggage: string | null
  note: string | null
}

export interface ChecklistItem {
  id: string
  trip_id: string
  kind: 'packing' | 'todo'
  title: string
  owner_id: string | null
  assignee: string | null
  done: boolean
  position: number
}

export interface Place extends Locatable {
  id: string
  trip_id: string
  category: PlaceCategory
  region: string | null
  hours: string | null
  price: string | null
  stay_hint: string | null
  url: string | null
  note: string | null
  favorite: boolean
}

export interface ShoppingItem {
  id: string
  trip_id: string
  name: string
  qty: number
  price: number | null
  currency: string
  /** 誰的購物清單：只有本人看得到 */
  owner_id: string
  where_to: string | null
  bought: boolean
  note: string | null
}

/** 一趟旅程的全部資料（畫面一次載入，離線時也存這一份） */
export interface TripBundle {
  trip: Trip
  members: Member[]
  stops: Stop[]
  stays: Stay[]
  flights: Flight[]
  expenses: Expense[]
  checklist: ChecklistItem[]
  places: Place[]
  shopping: ShoppingItem[]
}

export interface Expense {
  id: string
  trip_id: string
  paid_by: string
  amount: number
  currency: string
  /** 1 單位 currency = 多少旅程的 base_currency */
  rate: number
  split_with: string[]
  /** 有值＝自己的花費（只有本人看得到、不算分帳）；null＝大家的分帳 */
  owner_id: string | null
  category: string | null
  spent_on: IsoDate | null
  note: string | null
}
