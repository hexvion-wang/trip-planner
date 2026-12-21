import { useState, type FormEvent } from 'react'
import { IconMapPin, IconPlus, IconRefresh, IconSparkles } from '@tabler/icons-react'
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

export function Login({ repo, notice }: { repo: Repo; notice?: string | null }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<string | null>(notice ?? null)
  const [info, setInfo] = useState<string | null>(null)

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setInfo(null)
    setMsg(await repo.signIn(email, password))
    setBusy(false)
  }

  async function forgot() {
    if (!email.trim()) {
      setMsg('先在上面填你的 Email，再按「忘記密碼」')
      return
    }
    setBusy(true)
    const err = await repo.sendPasswordReset(email)
    setBusy(false)
    setMsg(err)
    // 不管這個 Email 有沒有帳號都顯示一樣的話，避免被拿來試探誰有帳號
    if (!err) setInfo('如果這個 Email 有帳號，幾分鐘內會收到重設密碼的信。點信裡的連結回到這裡設定新密碼。')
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
        {info && <p className="hint" role="status">{info}</p>}
        <button className="btn btn-primary btn-block" disabled={busy}>{busy ? '請稍候…' : '登入'}</button>
        <button type="button" className="btn btn-ghost btn-block" disabled={busy} onClick={forgot}>忘記密碼</button>
      </form>
    </main>
  )
}

/** 從邀請信或重設密碼信進來：先設定自己的密碼 */
export function SetPassword({ repo, email, onDone }: { repo: Repo; email: string | null; onDone: () => void }) {
  const [pw, setPw] = useState('')
  const [pw2, setPw2] = useState('')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<string | null>(null)

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (pw.length < 10) return setMsg('密碼至少要 10 個字元')
    if (pw !== pw2) return setMsg('兩次輸入的密碼不一樣')
    setBusy(true)
    const err = await repo.setPassword(pw)
    setBusy(false)
    if (err) return setMsg(err)
    onDone()
  }

  return (
    <main className="center-page">
      <form className="center-card glass stack" onSubmit={submit}>
        <div className="icon-tile"><IconMapPin size={20} /></div>
        <h1 className="title">設定密碼</h1>
        <p className="muted small">之後用 {email ?? '這個 Email'} 和這組密碼登入。建議交給密碼管理器產生、保存。</p>
        {/* 讓密碼管理器知道這組密碼屬於哪個帳號 */}
        <input type="email" autoComplete="username" value={email ?? ''} readOnly hidden />
        <Field label="新密碼（至少 10 個字元）">
          <input type="password" required minLength={10} autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} />
        </Field>
        <Field label="再輸入一次">
          <input type="password" required autoComplete="new-password" value={pw2} onChange={(e) => setPw2(e.target.value)} />
        </Field>
        {msg && <p className="error" role="alert">{msg}</p>}
        <button className="btn btn-primary btn-block" disabled={busy}>{busy ? '設定中…' : '設定密碼並進入'}</button>
      </form>
    </main>
  )
}

/** 選旅程或建立新旅程 */
export function TripPicker({ repo, trips, email, onPick, onCreated, onRefresh }: {
  repo: Repo
  trips: Trip[]
  email: string | null
  onPick: (id: string) => void
  onCreated: (id: string) => void
  onRefresh: () => Promise<void>
}) {
  const [creating, setCreating] = useState(false)
  const [refreshing, setRefreshing] = useState(false)
  const [checked, setChecked] = useState(false)

  async function refresh() {
    setRefreshing(true)
    await onRefresh()
    setRefreshing(false)
    setChecked(true)
  }

  // 旅伴第一次進來：通常是要等擁有者把自己加進旅程，不是要自己建一趟
  if (trips.length === 0 && !creating) {
    return (
      <main className="center-page">
        <section className="center-card glass stack">
          <div className="icon-tile"><IconMapPin size={20} /></div>
          <h1 className="title">還沒加入任何旅程</h1>
          <p className="muted small">
            請旅程的擁有者到「更多 → 成員」，用你的 Email{email && <>（<b>{email}</b>）</>}把你加進去，加好後按下面的「重新整理」。
          </p>
          {checked && !refreshing && <p className="hint" role="status">還沒有被加進旅程，晚點再試一次。</p>}
          <button className="btn btn-primary btn-block" disabled={refreshing} onClick={refresh}>
            <IconRefresh size={18} />{refreshing ? '查詢中…' : '重新整理'}
          </button>
          <button className="btn btn-ghost btn-block" onClick={() => setCreating(true)}>
            <IconPlus size={18} />我要自己建立一趟新旅程
          </button>
        </section>
      </main>
    )
  }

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
        {creating && <CreateTrip repo={repo} onCreated={onCreated} onCancel={() => setCreating(false)} />}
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
