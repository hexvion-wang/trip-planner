import { useState, type FormEvent } from 'react'
import { IconMapPin, IconPlus, IconSparkles } from '@tabler/icons-react'
import { Field } from '../components/ui'
import { addDays, nowIn } from '../lib/dates'
import type { Repo } from '../lib/repo'
import type { Trip } from '../lib/types'
import { shortDate } from '../lib/format'

/** 還沒設定 Supabase 時（本機開發）：說明怎麼設定，或先進示範模式 */
export function Setup({ onDemo }: { onDemo: () => void }) {
  return (
    <main className="center-page">
      <section className="center-card glass stack">
        <div className="icon-tile"><IconMapPin size={20} /></div>
        <h1 className="title">旅行手帖</h1>
        <p className="muted">還沒設定資料庫。複製 <code>.env.example</code> 成 <code>.env.local</code>，填入 Supabase 專案網址和 anon key，再重新啟動。</p>
        <button className="btn btn-primary btn-block" onClick={onDemo}><IconSparkles size={18} />先用示範模式看看</button>
        <p className="hint">示範模式的資料只存在這個瀏覽器，不會上傳到任何地方。</p>
      </section>
    </main>
  )
}

export function Login({ repo }: { repo: Repo }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<string | null>(null)

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setMsg(await repo.signIn(email, password))
    setBusy(false)
  }

  return (
    <main className="center-page">
      <form className="center-card glass stack" onSubmit={submit}>
        <div className="icon-tile"><IconMapPin size={20} /></div>
        <h1 className="title">旅行手帖</h1>
        <p className="muted small">用旅程擁有者寄給你的邀請信設定密碼後，在這裡登入。這裡不能自己註冊。</p>
        <Field label="Email">
          <input type="email" required autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} />
        </Field>
        <Field label="密碼">
          <input type="password" required autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
        </Field>
        {msg && <p className="error" role="alert">{msg}</p>}
        <button className="btn btn-primary btn-block" disabled={busy}>{busy ? '登入中…' : '登入'}</button>
      </form>
    </main>
  )
}

/** 選旅程或建立新旅程 */
export function TripPicker({ repo, trips, onPick, onCreated }: { repo: Repo; trips: Trip[]; onPick: (id: string) => void; onCreated: (id: string) => void }) {
  const [creating, setCreating] = useState(trips.length === 0)
  return (
    <main className="page">
      <div className="page-head">
        <div>
          <div className="eyebrow">我的旅程</div>
          <h1 className="title">旅行手帖</h1>
        </div>
        {!creating && <button className="icon-btn" onClick={() => setCreating(true)} aria-label="建立旅程"><IconPlus size={20} /></button>}
      </div>
      <div className="stack">
        {creating && <CreateTrip repo={repo} onCreated={onCreated} onCancel={trips.length ? () => setCreating(false) : undefined} />}
        {trips.map((t) => (
          <button key={t.id} className="card glass row" style={{ textAlign: 'left', cursor: 'pointer' }} onClick={() => onPick(t.id)}>
            <div className="icon-tile"><IconMapPin size={18} /></div>
            <div>
              <div className="stop-name">{t.title}</div>
              <div className="small muted">{shortDate(t.start_date)} – {shortDate(t.end_date)}</div>
            </div>
          </button>
        ))}
      </div>
    </main>
  )
}

function CreateTrip({ repo, onCreated, onCancel }: { repo: Repo; onCreated: (id: string) => void; onCancel?: () => void }) {
  const today = nowIn('Asia/Taipei').date
  const [title, setTitle] = useState('')
  const [start, setStart] = useState(addDays(today, 30))
  const [end, setEnd] = useState(addDays(today, 34))
  const [nickname, setNickname] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (end < start) return setErr('回程日不能早於出發日')
    setBusy(true)
    setErr(null)
    try {
      onCreated(await repo.createTrip(title.trim(), start, end, nickname.trim()))
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e))
      setBusy(false)
    }
  }

  return (
    <form className="card glass stack" onSubmit={submit}>
      <h2 className="section-title">建立旅程</h2>
      <Field label="旅程名稱"><input required maxLength={60} placeholder="大阪 4 人行" value={title} onChange={(e) => setTitle(e.target.value)} /></Field>
      <div className="field-row">
        <Field label="出發日"><input type="date" required value={start} onChange={(e) => setStart(e.target.value)} /></Field>
        <Field label="回程日"><input type="date" required value={end} min={start} onChange={(e) => setEnd(e.target.value)} /></Field>
      </div>
      <Field label="你的暱稱" hint="旅伴會看到這個名字，不用填真名"><input required maxLength={20} value={nickname} onChange={(e) => setNickname(e.target.value)} /></Field>
      {err && <p className="error" role="alert">{err}</p>}
      <div className="row">
        {onCancel && <button type="button" className="btn" onClick={onCancel}>取消</button>}
        <button className="btn btn-primary spacer" disabled={busy}>{busy ? '建立中…' : '建立'}</button>
      </div>
    </form>
  )
}
