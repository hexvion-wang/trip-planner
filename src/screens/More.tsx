import { useState, type FormEvent } from 'react'
import { IconFileImport, IconLock, IconLogout, IconPencil, IconSwitchHorizontal, IconTrash, IconUserPlus, IconUsers } from '@tabler/icons-react'
import { Field, Sheet } from '../components/ui'
import { dayLabel, shortDate } from '../lib/format'
import { parseImport, type ImportResult } from '../lib/importer'
import type { Row } from '../lib/repo'
import type { Ctx } from './TripApp'

export function More({ ctx, onSwitchTrip, onSignOut }: { ctx: Ctx; onSwitchTrip: () => void; onSignOut: () => Promise<void> }) {
  const [sheet, setSheet] = useState<'import' | 'trip' | 'nick' | null>(null)
  const t = ctx.b.trip
  const demo = ctx.repo.kind === 'demo'

  return (
    <main className="page">
      <div className="page-head">
        <div>
          <div className="eyebrow">{t.title}</div>
          <h1 className="title">更多</h1>
        </div>
      </div>

      <div className="stack">
        <section className="card glass">
          <div className="card-head">
            <div style={{ flex: 1 }}>
              <div className="stop-name">{t.title}</div>
              <div className="small muted">{dayLabel(t.start_date)} – {dayLabel(t.end_date)}</div>
            </div>
            {ctx.isOwner && <button className="icon-btn sm" onClick={() => setSheet('trip')} aria-label="編輯旅程" disabled={ctx.readOnly}><IconPencil size={16} /></button>}
          </div>
          <button className="btn btn-block" onClick={() => setSheet('import')} disabled={ctx.readOnly}><IconFileImport size={18} />匯入行程（貼上 JSON）</button>
        </section>

        <Members ctx={ctx} onEditNick={() => setSheet('nick')} />

        <section className="card glass stack" style={{ gap: 8 }}>
          <div className="card-head" style={{ marginBottom: 0 }}>
            <div className="icon-tile"><IconLock size={18} /></div>
            <h2 className="section-title">資料與隱私</h2>
          </div>
          <p className="small muted" style={{ margin: 0 }}>
            {demo ? '示範模式的資料只存在這個瀏覽器。' : '行程存在需要登入的資料庫，只有這趟旅程的成員看得到。'}
            為了沒網路也能看，最後一次讀到的資料會存在這支手機，登出時會清掉。
          </p>
          <p className="small muted" style={{ margin: 0 }}>請不要填訂房／訂票編號、取票序號、護照號碼或信用卡資訊。</p>
          <p className="small muted" style={{ margin: 0 }}>點「地圖」「路線」「導航」才會打開 Google 地圖，這時 Google 會知道你查的地點。</p>
        </section>

        <div className="row">
          <button className="btn spacer" onClick={onSwitchTrip}><IconSwitchHorizontal size={18} />切換旅程</button>
          <button className="btn spacer" onClick={() => void onSignOut()}><IconLogout size={18} />{demo ? '離開示範模式' : '登出'}</button>
        </div>
      </div>

      {sheet === 'import' && <ImportSheet ctx={ctx} onClose={() => setSheet(null)} />}
      {sheet === 'trip' && <TripSheet ctx={ctx} onClose={() => setSheet(null)} />}
      {sheet === 'nick' && <NickSheet ctx={ctx} onClose={() => setSheet(null)} />}
    </main>
  )
}

function Members({ ctx, onEditNick }: { ctx: Ctx; onEditNick: () => void }) {
  const [email, setEmail] = useState('')
  const [nick, setNick] = useState('')
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [busy, setBusy] = useState(false)
  const members = [...ctx.b.members].sort((a, b) => (a.role === b.role ? a.nickname.localeCompare(b.nickname) : a.role === 'owner' ? -1 : 1))

  async function add(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setMsg(null)
    try {
      let ok = false
      await ctx.mutate(async () => { ok = await ctx.repo.addMember(ctx.b.trip.id, email.trim(), nick.trim()) })
      setMsg(ok
        ? { ok: true, text: `已加入「${nick.trim()}」` }
        : { ok: false, text: '這個 Email 還沒有帳號。請先到 Supabase 後台 Authentication → Users → Invite user 寄邀請信，對方設好密碼後再加一次。' })
      if (ok) { setEmail(''); setNick('') }
    } catch (e) {
      setMsg({ ok: false, text: e instanceof Error ? e.message : String(e) })
    }
    setBusy(false)
  }

  async function removeMember(userId: string, name: string) {
    if (!confirm(`要把「${name}」移出這趟旅程嗎？他就看不到任何資料了。`)) return
    try {
      await ctx.mutate(() => ctx.repo.removeMember(ctx.b.trip.id, userId))
    } catch (e) {
      setMsg({ ok: false, text: e instanceof Error ? e.message : String(e) })
    }
  }

  return (
    <section className="card glass">
      <div className="card-head">
        <div className="icon-tile"><IconUsers size={18} /></div>
        <h2 className="section-title">旅伴（{members.length}）</h2>
      </div>
      <div className="stack" style={{ gap: 8 }}>
        {members.map((m) => (
          <div key={m.user_id} className="row">
            <div className="stop-name" style={{ fontSize: 15 }}>{m.nickname}</div>
            {m.role === 'owner' && <span className="chip">擁有者</span>}
            {m.user_id === ctx.me && <span className="chip">我</span>}
            <div className="spacer" />
            {m.user_id === ctx.me && <button className="icon-btn sm" onClick={onEditNick} aria-label="改我的暱稱" disabled={ctx.readOnly}><IconPencil size={16} /></button>}
            {ctx.isOwner && m.user_id !== ctx.me && (
              <button className="icon-btn sm" onClick={() => void removeMember(m.user_id, m.nickname)} aria-label={`移除 ${m.nickname}`} disabled={ctx.readOnly}><IconTrash size={16} /></button>
            )}
          </div>
        ))}
      </div>

      {ctx.isOwner && (
        <form className="stack" style={{ marginTop: 16, gap: 10 }} onSubmit={add}>
          <div className="field-row">
            <Field label="旅伴的 Email"><input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
            <Field label="暱稱"><input required maxLength={20} value={nick} onChange={(e) => setNick(e.target.value)} /></Field>
          </div>
          <p className="hint" style={{ margin: 0 }}>對方要先有帳號（後台寄邀請信、他自己設密碼）。加之前請先問過他同意。</p>
          {msg && <p className={msg.ok ? 'small' : 'error'} role="status" style={{ margin: 0 }}>{msg.text}</p>}
          <button className="btn" disabled={busy || ctx.readOnly}><IconUserPlus size={18} />加入旅程</button>
        </form>
      )}
    </section>
  )
}

function NickSheet({ ctx, onClose }: { ctx: Ctx; onClose: () => void }) {
  const mine = ctx.b.members.find((m) => m.user_id === ctx.me)
  const [nick, setNick] = useState(mine?.nickname ?? '')
  const [err, setErr] = useState<string | null>(null)
  async function submit(e: FormEvent) {
    e.preventDefault()
    try {
      await ctx.mutate(() => ctx.repo.updateNickname(ctx.b.trip.id, ctx.me, nick.trim()))
      onClose()
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e))
    }
  }
  return (
    <Sheet title="我的暱稱" onClose={onClose}>
      <form className="stack" onSubmit={submit}>
        <Field label="暱稱" hint="旅伴看到的名字，不用填真名"><input required maxLength={20} value={nick} onChange={(e) => setNick(e.target.value)} /></Field>
        {err && <p className="error">{err}</p>}
        <button className="btn btn-primary">儲存</button>
      </form>
    </Sheet>
  )
}

function TripSheet({ ctx, onClose }: { ctx: Ctx; onClose: () => void }) {
  const t = ctx.b.trip
  const [f, setF] = useState({ title: t.title, start: t.start_date, end: t.end_date, rate: t.jpy_rate?.toString() ?? '' })
  const [err, setErr] = useState<string | null>(null)
  async function submit(e: FormEvent) {
    e.preventDefault()
    if (f.end < f.start) return setErr('回程日不能早於出發日')
    const rate = f.rate.trim() === '' ? null : Number(f.rate)
    if (rate != null && !(rate > 0 && rate < 1000)) return setErr('匯率要是大於 0 的數字，例如 0.21')
    const outside = ctx.b.stops.filter((s) => s.day < f.start || s.day > f.end).length
    if (outside && !confirm(`有 ${outside} 站的日期會落在新日期範圍外，行程頁就看不到它們（資料不會刪掉）。確定嗎？`)) return
    try {
      await ctx.mutate(() => ctx.repo.updateTrip(t.id, { title: f.title.trim(), start_date: f.start, end_date: f.end, jpy_rate: rate }))
      onClose()
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e))
    }
  }
  return (
    <Sheet title="編輯旅程" onClose={onClose}>
      <form className="stack" onSubmit={submit}>
        <Field label="旅程名稱"><input required maxLength={60} value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} /></Field>
        <div className="field-row">
          <Field label="出發日"><input type="date" required value={f.start} onChange={(e) => setF({ ...f, start: e.target.value })} /></Field>
          <Field label="回程日"><input type="date" required value={f.end} min={f.start} onChange={(e) => setF({ ...f, end: e.target.value })} /></Field>
        </div>
        <Field label={`日圓匯率（1 日圓 ＝ 多少 ${t.base_currency}）`} hint="記帳和購物用來換算，例如 0.21。出發前換好錢再照實際匯率改。"><input type="number" min={0} step="any" inputMode="decimal" placeholder="0.21" value={f.rate} onChange={(e) => setF({ ...f, rate: e.target.value })} /></Field>
        {err && <p className="error">{err}</p>}
        <button className="btn btn-primary">儲存</button>
      </form>
    </Sheet>
  )
}

/** 貼上 Claude 產生的 JSON：先檢查、預覽，確認後才寫進去 */
function ImportSheet({ ctx, onClose }: { ctx: Ctx; onClose: () => void }) {
  const t = ctx.b.trip
  const [text, setText] = useState('')
  const [result, setResult] = useState<ImportResult | null>(null)
  const [replace, setReplace] = useState(false)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)

  const check = () => setResult(parseImport(text, { start: t.start_date, end: t.end_date }))
  const days = result ? [...new Set(result.stops.map((s) => s.day))].sort() : []
  const existingOnDays = ctx.b.stops.filter((s) => days.includes(s.day))

  async function run() {
    if (!result || result.errors.length) return
    setBusy(true)
    setErr(null)
    try {
      await ctx.mutate(async () => {
        if (replace) await Promise.all(existingOnDays.map((s) => ctx.repo.remove('stops', s.id)))
        // 加在後面：這天原本最大的 position 之後
        const offset = new Map<string, number>()
        if (!replace) for (const s of existingOnDays) offset.set(s.day, Math.max(offset.get(s.day) ?? 0, s.position + 1))
        const withTrip = (rows: object[]): Row[] => rows.map((r) => ({ trip_id: t.id, ...r }) as Row)
        await ctx.repo.insert('stops', withTrip(result.stops.map((s) => ({ ...s, position: s.position + (offset.get(s.day) ?? 0) }))))
        await ctx.repo.insert('stays', withTrip(result.stays))
        await ctx.repo.insert('places', withTrip(result.places))
      })
      onClose()
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e))
      setBusy(false)
    }
  }

  return (
    <Sheet title="匯入行程" onClose={onClose}>
      <div className="stack">
        <p className="small muted" style={{ margin: 0 }}>把 Claude 給你的整段 JSON 貼在下面，先按「檢查」，確認沒問題再匯入。</p>
        <Field label="JSON">
          <textarea
            value={text}
            onChange={(e) => { setText(e.target.value); setResult(null) }}
            style={{ minHeight: 180, fontFamily: 'ui-monospace, Menlo, monospace', fontSize: 13 }}
            spellCheck={false}
            placeholder='{ "format": "trip-planner/v1", "stops": [ … ] }'
          />
        </Field>
        {!result && <button className="btn btn-primary" onClick={check} disabled={!text.trim()}>檢查</button>}

        {result && (
          <>
            {result.errors.length > 0 ? (
              <div className="stack" style={{ gap: 4 }} role="alert">
                <p className="error" style={{ margin: 0 }}>有 {result.errors.length} 個問題，修好再匯入：</p>
                {result.errors.slice(0, 12).map((e) => <p key={e} className="small error" style={{ margin: 0 }}>· {e}</p>)}
              </div>
            ) : (
              <div className="card glass small">
                <div>行程：{result.stops.length} 站（{days.map((d) => `${dayLabel(d)} ${result.stops.filter((s) => s.day === d).length} 站`).join('、') || '無'}）</div>
                <div>住宿：{result.stays.length} 間{result.stays.map((s) => `「${s.name}」${shortDate(s.check_in)}–${shortDate(s.check_out)}`).join('、')}</div>
                {result.places.length > 0 && <div>攻略：{result.places.length} 個地點</div>}
              </div>
            )}
            {result.warnings.map((w) => <p key={w} className="warn-text" style={{ margin: 0 }}>⚠ {w}</p>)}
            {!result.errors.length && existingOnDays.length > 0 && (
              <label className="row small" style={{ cursor: 'pointer' }}>
                <input type="checkbox" checked={replace} onChange={(e) => setReplace(e.target.checked)} />
                取代這幾天原本的 {existingOnDays.length} 站（不勾＝加在原本的後面）
              </label>
            )}
            {err && <p className="error" role="alert">{err}</p>}
            {!result.errors.length && <button className="btn btn-primary" onClick={() => void run()} disabled={busy || ctx.readOnly}>{busy ? '匯入中…' : '確認匯入'}</button>}
          </>
        )}
      </div>
    </Sheet>
  )
}
