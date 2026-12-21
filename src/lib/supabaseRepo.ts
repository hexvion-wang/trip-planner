// 正式版：資料存在 Supabase，權限由資料庫的 RLS 把關（見 supabase/migrations/001_init.sql）。
import type { SupabaseClient } from '@supabase/supabase-js'
import { parseAuthLink } from './authLink'
import { friendlyError, isNetworkFailure, OfflineError, type Repo, type Session, type TableName } from './repo'
import type { Trip, TripBundle } from './types'

const TABLES: TableName[] = ['stops', 'stays', 'flights', 'expenses', 'checklist_items', 'places', 'shopping_items']

function fail(error: { message: string } | null): void {
  if (!error) return
  if (isNetworkFailure(error.message) || !navigator.onLine) throw new OfflineError()
  throw new Error(friendlyError(error.message))
}

let linkResult: Promise<{ needsPassword: boolean; error: string | null }> | null = null

export function supabaseRepo(client: SupabaseClient): Repo {
  const toSession = (s: { user: { id: string; email?: string } } | null): Session | null =>
    s ? { userId: s.user.id, email: s.user.email ?? null } : null

  return {
    kind: 'supabase',

    async getSession() {
      const { data } = await client.auth.getSession()
      return toSession(data.session)
    },

    onAuthChange(cb) {
      const { data } = client.auth.onAuthStateChange((_e, s) => cb(toSession(s)))
      return () => data.subscription.unsubscribe()
    },

    async signIn(email, password) {
      const { error } = await client.auth.signInWithPassword({ email: email.trim(), password })
      if (!error) return null
      return error.message === 'Invalid login credentials' ? 'Email 或密碼錯誤' : `登入失敗：${friendlyError(error.message)}`
    },

    async signOut() {
      await client.auth.signOut()
    },

    handleAuthLink() {
      // 網址只能讀一次（讀完就清掉），所以結果記起來，重複呼叫都拿同一個
      linkResult ??= (async () => {
        const link = parseAuthLink(location.hash)
        if (!link) return { needsPassword: false, error: null }
        // 先把 token 從網址列清掉，再登入
        history.replaceState(null, '', location.pathname + location.search)
        if (link.kind === 'error') return { needsPassword: false, error: link.message }
        const { error } = await client.auth.setSession({ access_token: link.accessToken, refresh_token: link.refreshToken })
        if (error) return { needsPassword: false, error: `連結無法使用：${friendlyError(error.message)}` }
        return { needsPassword: link.needsPassword, error: null }
      })()
      return linkResult
    },

    async setPassword(password) {
      const { error } = await client.auth.updateUser({ password })
      if (!error) return null
      if (/same.*password|different from the old/i.test(error.message)) return '新密碼不能和舊密碼一樣'
      if (/weak|at least|characters/i.test(error.message)) return '密碼太簡單或太短，請換一組更長的'
      return `設定失敗：${friendlyError(error.message)}`
    },

    async sendPasswordReset(email) {
      const { error } = await client.auth.resetPasswordForEmail(email.trim(), { redirectTo: location.origin + location.pathname })
      if (!error) return null
      if (/rate limit|too many|seconds/i.test(error.message)) return '寄太多次了，請過一陣子再試'
      return `寄送失敗：${friendlyError(error.message)}`
    },

    async listTrips() {
      const { data, error } = await client.from('trips').select('*').order('start_date', { ascending: false })
      fail(error)
      return (data ?? []) as Trip[]
    },

    async createTrip(title, start, end, nickname) {
      const { data, error } = await client.rpc('create_trip', { p_title: title, p_start: start, p_end: end, p_nickname: nickname })
      fail(error)
      return data as string
    },

    async updateTrip(id, patch) {
      const { error } = await client.from('trips').update(patch).eq('id', id)
      fail(error)
    },

    async loadBundle(tripId) {
      const one = (t: string) => client.from(t).select('*').eq('trip_id', tripId)
      const [trip, members, ...rest] = await Promise.all([
        client.from('trips').select('*').eq('id', tripId).single(),
        one('trip_members'),
        ...TABLES.map(one),
      ])
      for (const r of [trip, members, ...rest]) fail(r.error)
      const [stops, stays, flights, expenses, checklist, places, shopping] = rest.map((r) => r.data ?? [])
      return { trip: trip.data, members: members.data ?? [], stops, stays, flights, expenses, checklist, places, shopping } as TripBundle
    },

    async insert(table, rows) {
      if (!rows.length) return
      const { error } = await client.from(table).insert(rows)
      fail(error)
    },

    async update(table, id, patch) {
      const { error } = await client.from(table).update(patch).eq('id', id)
      fail(error)
    },

    async remove(table, id) {
      const { error } = await client.from(table).delete().eq('id', id)
      fail(error)
    },

    async addMember(tripId, email, nickname) {
      const { data, error } = await client.rpc('add_trip_member', { p_trip: tripId, p_email: email, p_nickname: nickname })
      fail(error)
      return data === true
    },

    async updateNickname(tripId, userId, nickname) {
      const { error } = await client.from('trip_members').update({ nickname }).eq('trip_id', tripId).eq('user_id', userId)
      fail(error)
    },

    async removeMember(tripId, userId) {
      const { error } = await client.from('trip_members').delete().eq('trip_id', tripId).eq('user_id', userId)
      fail(error)
    },

    subscribe(tripId, onChange) {
      // Supabase 的刪除事件不能用欄位過濾（只帶主鍵），所以新增、修改照旅程過濾，刪除事件全部收、再重新讀一次
      const ch = client.channel(`trip-${tripId}`)
      for (const table of [...TABLES, 'trip_members']) {
        const filter = `trip_id=eq.${tripId}`
        ch.on('postgres_changes', { event: 'INSERT', schema: 'public', table, filter }, onChange)
        ch.on('postgres_changes', { event: 'UPDATE', schema: 'public', table, filter }, onChange)
        ch.on('postgres_changes', { event: 'DELETE', schema: 'public', table }, onChange)
      }
      ch.on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'trips', filter: `id=eq.${tripId}` }, onChange)
      ch.subscribe()
      return () => {
        void client.removeChannel(ch)
      }
    },
  }
}
