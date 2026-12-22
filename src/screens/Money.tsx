import { useMemo, useState, type FormEvent } from 'react'
import { IconArrowRight, IconPlus, IconWallet } from '@tabler/icons-react'
import { CheckButton, Field, ScopeField, Seg, Sheet } from '../components/ui'
import { tripDays } from '../lib/dates'
import { dayLabel, money } from '../lib/format'
import { defaultRate, EXPENSE_CATEGORIES, expenseRow, myShare } from '../lib/ledger'
import { balances, centsToWhole, settle } from '../lib/settle'
import type { Expense } from '../lib/types'
import { blank, Footer, useSave } from './forms'
import { QuickAdd, type ExpensePrefill } from './QuickAdd'
import type { Ctx } from './TripApp'

type View = 'shared' | 'mine'

export function Money({ ctx }: { ctx: Ctx }) {
  const { b, me } = ctx
  const base = b.trip.base_currency
  const [view, setView] = useState<View>(() => (sessionStorage.getItem('money-view') as View) || 'shared')
  const [editing, setEditing] = useState<Expense | 'new' | null>(null)
  // 快速記帳按「更多」時帶過來的內容；從完整表單存好後 quickKey 加一，讓膠囊裡的金額歸零
  const [prefill, setPrefill] = useState<ExpensePrefill | null>(null)
  const [quickKey, setQuickKey] = useState(0)
  const choose = (v: View) => { sessionStorage.setItem('money-view', v); setView(v) }

  const nick = (id: string) => b.members.find((m) => m.user_id === id)?.nickname ?? '已離開的旅伴'
  const shared = useMemo(() => b.expenses.filter((e) => !e.owner_id), [b.expenses])
  const mine = b.expenses.filter((e) => e.owner_id === me)
  const list = view === 'shared' ? shared : mine

  const { transfers, error } = useMemo(() => {
    try {
      return { transfers: settle(balances(shared)), error: null }
    } catch (e) {
      return { transfers: [], error: e instanceof Error ? e.message : String(e) }
    }
  }, [shared])

  const total = Math.round(list.reduce((s, e) => s + e.amount * e.rate, 0))
  const myPart = shared.reduce((s, e) => s + myShare(e, me), 0)

  // 依日期分組，新的在上；沒填日期的放最後
  const groups = useMemo(() => {
    const m = new Map<string, Expense[]>()
    for (const e of list) {
      const k = e.spent_on ?? ''
      m.set(k, [...(m.get(k) ?? []), e])
    }
    return [...m.entries()].sort(([a], [b]) => (a === '' ? 1 : b === '' ? -1 : b.localeCompare(a)))
  }, [list])

  return (
    <main className="page has-fab">
      <div className="page-head">
        <div>
          <div className="eyebrow">{b.trip.title}</div>
          <h1 className="title">記帳</h1>
        </div>
      </div>

      <Seg<View> label="大家的分帳或我自己的" refract value={view} onChange={choose}
        options={[{ id: 'shared', label: '大家的分帳' }, { id: 'mine', label: '我自己的' }]} />

      <section className="card glass" style={{ marginTop: 14 }}>
        <div className="row">
          <div className="stat"><b>{money(total, base)}</b><span>{view === 'shared' ? '大家總共花了' : '我自己花了'}</span></div>
          {view === 'shared' && <div className="stat"><b>{money(myPart, base)}</b><span>我要負擔</span></div>}
          <div className="stat"><b>{list.length}</b><span>筆</span></div>
        </div>
        {view === 'mine' && <p className="hint" style={{ margin: '10px 0 0' }}>這裡的花費只有你自己看得到，不算進分帳。</p>}
        {b.trip.jpy_rate == null && <p className="hint" style={{ margin: '10px 0 0' }}>還沒設定日圓匯率，記日圓時要自己填。{ctx.isOwner ? '可以到「更多 → 編輯旅程」設定。' : '可以請擁有者到「更多 → 編輯旅程」設定。'}</p>}
      </section>

      {view === 'shared' && shared.length > 0 && (
        <section className="card glass" style={{ marginTop: 12 }}>
          <div className="card-head" style={{ marginBottom: 8 }}>
            <div className="icon-tile"><IconWallet size={18} /></div>
            <h2 className="section-title">怎麼結清</h2>
          </div>
          {error && <p className="error">{error}</p>}
          {!error && transfers.length === 0 && <p className="small muted" style={{ margin: 0 }}>目前大家剛好打平，不用轉帳。</p>}
          <div className="stack" style={{ gap: 8 }}>
            {transfers.map((t) => (
              <div key={`${t.from}-${t.to}`} className="row small" style={{ flexWrap: 'wrap' }}>
                <b style={{ color: t.from === me ? 'var(--warn)' : undefined }}>{t.from === me ? '我' : nick(t.from)}</b>
                <IconArrowRight size={14} className="faint" />
                <b>{t.to === me ? '我' : nick(t.to)}</b>
                <span className="spacer" />
                <b className="mono">{money(centsToWhole(t.amount), base)}</b>
              </div>
            ))}
          </div>
          {transfers.length > 0 && <p className="hint" style={{ margin: '10px 0 0' }}>已經算成最少的轉帳次數。轉完錢之後記一筆台幣：付款人選轉帳的人、分攤只勾收錢的人，帳就打平了。</p>}
        </section>
      )}

      {list.length === 0 ? (
        <section className="card glass empty" style={{ marginTop: 12 }}>
          <p style={{ marginTop: 0 }}>{view === 'shared' ? '還沒有大家的花費。' : '還沒有記自己的花費。'}</p>
          <button className="btn btn-primary" onClick={() => setEditing('new')} disabled={ctx.readOnly}><IconPlus size={16} />記一筆</button>
        </section>
      ) : (
        groups.map(([day, items]) => (
          <div key={day || 'none'}>
            <div className="group-title">{day ? dayLabel(day) : '沒填日期'}</div>
            <div className="list glass">
              {items.map((e) => (
                <div key={e.id} className="list-row">
                  <button className="list-main" onClick={() => setEditing(e)}>
                    <div className="list-title">{e.note || e.category || '花費'}</div>
                    <div className="list-sub">
                      {[e.category && e.note ? e.category : null, !e.owner_id && `${e.paid_by === me ? '我' : nick(e.paid_by)}付`, !e.owner_id && `${new Set(e.split_with).size} 人分`].filter(Boolean).join(' · ')}
                    </div>
                  </button>
                  <div className="list-amt">
                    <b>{money(e.amount, e.currency)}</b>
                    {e.currency !== base && <span>≈ {money(Math.round(e.amount * e.rate), base)}</span>}
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))
      )}

      <QuickAdd key={quickKey} ctx={ctx} personal={view === 'mine'} onMore={(p) => { setPrefill(p); setEditing('new') }} />

      {editing && (
        <ExpenseForm ctx={ctx} expense={editing === 'new' ? undefined : editing} personalDefault={view === 'mine'} prefill={prefill}
          onSaved={() => { if (prefill) setQuickKey((k) => k + 1) }} onClose={() => { setEditing(null); setPrefill(null) }} />
      )}
    </main>
  )
}

function ExpenseForm({ ctx, expense: e, personalDefault, prefill, onSaved, onClose }: {
  ctx: Ctx; expense?: Expense; personalDefault: boolean; prefill: ExpensePrefill | null; onSaved: () => void; onClose: () => void
}) {
  const { b, me } = ctx
  const t = b.trip
  const days = tripDays(t.start_date, t.end_date)
  const memberIds = b.members.map((m) => m.user_id)
  const [f, setF] = useState(() => ({
    personal: e ? e.owner_id != null : personalDefault,
    amount: e?.amount.toString() ?? prefill?.amount ?? '',
    currency: e?.currency ?? prefill?.currency ?? 'JPY',
    rate: (e?.rate ?? defaultRate(t, prefill?.currency ?? 'JPY'))?.toString() ?? '',
    paidBy: e?.paid_by ?? me,
    splitWith: e?.split_with ?? memberIds,
    category: e?.category ?? prefill?.category ?? '餐飲',
    spentOn: e ? e.spent_on ?? '' : days.includes(ctx.today) ? ctx.today : '',
    note: e?.note ?? '',
  }))
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((p) => ({ ...p, [k]: v }))
  const { busy, err, setErr, save, remove } = useSave(ctx, 'expenses', e?.id, () => { onSaved(); onClose() })
  const isBase = f.currency === t.base_currency

  function changeCurrency(c: string) {
    setF((p) => ({ ...p, currency: c, rate: (defaultRate(t, c) ?? (p.rate || '')).toString() }))
  }
  function toggleSplit(id: string) {
    setF((p) => ({ ...p, splitWith: p.splitWith.includes(id) ? p.splitWith.filter((x) => x !== id) : [...p.splitWith, id] }))
  }

  function submit(ev: FormEvent) {
    ev.preventDefault()
    const row = expenseRow({
      personal: f.personal, amount: Number(f.amount), currency: f.currency, rate: isBase ? 1 : Number(f.rate),
      paidBy: f.paidBy, splitWith: f.splitWith, category: f.category || null, spentOn: f.spentOn || null, note: blank(f.note),
    }, me, memberIds)
    if (typeof row === 'string') return setErr(row)
    void save(row)
  }

  const base = Number(f.amount) * (isBase ? 1 : Number(f.rate))
  return (
    <Sheet title={e ? '編輯花費' : '記一筆'} onClose={onClose}>
      <form className="stack" onSubmit={submit}>
        <ScopeField personal={f.personal} onChange={(p) => set('personal', p)} disabled={!!e} />
        {e && <p className="hint" style={{ margin: '-6px 0 0' }}>記好之後不能改誰看得到；要改就刪掉重記。</p>}
        <div className="field-row">
          <Field label="金額"><input required type="number" min={0} step="any" inputMode="decimal" value={f.amount} onChange={(ev) => set('amount', ev.target.value)} /></Field>
          <Field label="幣別">
            <select value={f.currency} onChange={(ev) => changeCurrency(ev.target.value)}>
              <option value="JPY">日圓 JPY</option>
              {t.base_currency !== 'JPY' && <option value={t.base_currency}>{t.base_currency === 'TWD' ? '台幣 TWD' : t.base_currency}</option>}
            </select>
          </Field>
        </div>
        {!isBase && (
          <Field label={`匯率（1 ${f.currency} ＝ 多少 ${t.base_currency}）`} hint={Number.isFinite(base) && base > 0 ? `約 ${money(Math.round(base), t.base_currency)}` : '例如日圓換台幣大約 0.21'}>
            <input required type="number" min={0} step="any" inputMode="decimal" value={f.rate} onChange={(ev) => set('rate', ev.target.value)} />
          </Field>
        )}
        <div className="field-row">
          <Field label="分類">
            <select value={f.category} onChange={(ev) => set('category', ev.target.value)}>
              {EXPENSE_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
              {f.category && !(EXPENSE_CATEGORIES as readonly string[]).includes(f.category) && <option value={f.category}>{f.category}</option>}
            </select>
          </Field>
          <Field label="哪一天">
            <select value={f.spentOn} onChange={(ev) => set('spentOn', ev.target.value)}>
              <option value="">不填（出發前等）</option>
              {days.map((d, i) => <option key={d} value={d}>Day {i + 1} · {dayLabel(d)}</option>)}
              {f.spentOn && !days.includes(f.spentOn) && <option value={f.spentOn}>{dayLabel(f.spentOn)}</option>}
            </select>
          </Field>
        </div>
        <Field label="內容（選填）"><input maxLength={80} placeholder="章魚燒、USJ 門票…" value={f.note} onChange={(ev) => set('note', ev.target.value)} /></Field>

        {!f.personal && (
          <>
            <Field label="誰付的">
              <select value={f.paidBy} onChange={(ev) => set('paidBy', ev.target.value)}>
                {b.members.map((m) => <option key={m.user_id} value={m.user_id}>{m.user_id === me ? `${m.nickname}（我）` : m.nickname}</option>)}
              </select>
            </Field>
            <div className="field">
              <span>哪些人分（平均分）</span>
              <div className="check-grid">
                {b.members.map((m) => (
                  <label key={m.user_id}>
                    <CheckButton checked={f.splitWith.includes(m.user_id)} onClick={() => toggleSplit(m.user_id)} label={`${m.nickname} 要分攤`} />
                    {m.user_id === me ? `${m.nickname}（我）` : m.nickname}
                  </label>
                ))}
              </div>
            </div>
          </>
        )}
        <Footer busy={busy} err={err} readOnly={ctx.readOnly} onDelete={e ? remove : undefined} />
      </form>
    </Sheet>
  )
}
