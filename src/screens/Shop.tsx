import { useState, type FormEvent } from 'react'
import { IconLock, IconPlus } from '@tabler/icons-react'
import { CheckButton, Field, Sheet } from '../components/ui'
import { money } from '../lib/format'
import { defaultRate, shoppingTotals, toBase } from '../lib/ledger'
import type { ShoppingItem } from '../lib/types'
import { blank, Footer, useSave } from './forms'
import type { Ctx } from './TripApp'

export function Shop({ ctx }: { ctx: Ctx }) {
  const { b, me } = ctx
  const t = b.trip
  // 資料庫只會給自己的；這裡再過濾一次，示範模式也一樣
  const items = b.shopping.filter((i) => i.owner_id === me)
  const left = items.filter((i) => !i.bought)
  const done = items.filter((i) => i.bought)
  const totals = shoppingTotals(items, t)
  const [editing, setEditing] = useState<ShoppingItem | 'new' | null>(null)
  const [name, setName] = useState('')
  const [err, setErr] = useState<string | null>(null)

  async function quickAdd(e: FormEvent) {
    e.preventDefault()
    if (!name.trim()) return
    setErr(null)
    try {
      await ctx.mutate(() => ctx.repo.insert('shopping_items', [{ trip_id: t.id, owner_id: me, name: name.trim(), qty: 1, currency: 'JPY' }]))
      setName('')
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e))
    }
  }
  async function toggle(i: ShoppingItem) {
    setErr(null)
    try {
      await ctx.mutate(() => ctx.repo.update('shopping_items', i.id, { bought: !i.bought }))
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e))
    }
  }

  const row = (i: ShoppingItem) => {
    const sub = [i.qty > 1 && `× ${i.qty}`, i.where_to, i.note].filter(Boolean).join(' · ')
    const baseAmt = i.price != null ? toBase(i.price * i.qty, defaultRate(t, i.currency)) : null
    return (
      <div key={i.id} className={`list-row${i.bought ? ' is-done' : ''}`}>
        <CheckButton checked={i.bought} onClick={() => void toggle(i)} label={`${i.name}${i.bought ? ' 已買' : ' 還沒買'}`} disabled={ctx.readOnly} />
        <button className="list-main" onClick={() => setEditing(i)}>
          <div className="list-title">{i.name}</div>
          {sub && <div className="list-sub">{sub}</div>}
        </button>
        {i.price != null && (
          <div className="list-amt">
            <b>{money(i.price * i.qty, i.currency)}</b>
            {i.currency !== t.base_currency && baseAmt != null && <span>≈ {money(baseAmt, t.base_currency)}</span>}
          </div>
        )}
      </div>
    )
  }

  return (
    <main className="page">
      <div className="page-head">
        <div>
          <div className="eyebrow">{t.title}</div>
          <h1 className="title">購物</h1>
        </div>
        <button className="icon-btn" onClick={() => setEditing('new')} aria-label="新增想買的東西" disabled={ctx.readOnly}><IconPlus size={20} /></button>
      </div>

      <p className="banner demo"><IconLock size={16} style={{ flex: 'none', marginTop: 2 }} />購物清單只有你自己看得到，旅伴看不到；大家各買各的。</p>

      <form className="quick-add" onSubmit={quickAdd}>
        <input placeholder="想買什麼？輸入後按 Enter" maxLength={80} value={name} onChange={(e) => setName(e.target.value)} disabled={ctx.readOnly} aria-label="快速新增想買的東西" />
        <button className="btn btn-primary" disabled={ctx.readOnly || !name.trim()}>加入</button>
      </form>
      {err && <p className="error" role="alert">{err}</p>}

      {items.length > 0 && (
        <section className="card glass" style={{ marginTop: 14 }}>
          <div className="row">
            <div className="stat"><b>{left.length}</b><span>還沒買</span></div>
            <div className="stat"><b>{money(totals.left.base, t.base_currency)}</b><span>還要花</span></div>
            <div className="stat"><b>{money(totals.bought.base, t.base_currency)}</b><span>已經花</span></div>
          </div>
          {totals.all.unknown > 0 && <p className="hint" style={{ margin: '10px 0 0' }}>有 {totals.all.unknown} 樣是日圓但還沒設定匯率，沒算進台幣合計。</p>}
        </section>
      )}

      {items.length === 0 ? (
        <section className="card glass empty" style={{ marginTop: 14 }}>
          <p style={{ margin: 0 }}>還沒有想買的東西。</p>
          <p className="small faint" style={{ marginBottom: 0 }}>例如藥妝、零食、伴手禮。可以記數量、價格和在哪裡買，買了就勾掉。</p>
        </section>
      ) : (
        <>
          {left.length > 0 && <><div className="group-title">還沒買（{left.length}）</div><div className="list glass">{left.map(row)}</div></>}
          {done.length > 0 && <><div className="group-title">已經買了（{done.length}）</div><div className="list glass">{done.map(row)}</div></>}
        </>
      )}

      {editing && <ShopForm ctx={ctx} item={editing === 'new' ? undefined : editing} onClose={() => setEditing(null)} />}
    </main>
  )
}

function ShopForm({ ctx, item, onClose }: { ctx: Ctx; item?: ShoppingItem; onClose: () => void }) {
  const t = ctx.b.trip
  const [f, setF] = useState({
    name: item?.name ?? '', qty: item?.qty.toString() ?? '1', price: item?.price?.toString() ?? '',
    currency: item?.currency ?? 'JPY', where: item?.where_to ?? '', note: item?.note ?? '',
  })
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((p) => ({ ...p, [k]: v }))
  const { busy, err, setErr, save, remove } = useSave(ctx, 'shopping_items', item?.id, onClose)

  function submit(e: FormEvent) {
    e.preventDefault()
    const qty = Number(f.qty)
    if (!Number.isInteger(qty) || qty < 1 || qty > 999) return setErr('數量是 1～999 的整數')
    const price = f.price.trim() === '' ? null : Number(f.price)
    if (price != null && !(price >= 0)) return setErr('價格不能是負的')
    void save({
      ...(item ? {} : { owner_id: ctx.me }),
      name: f.name.trim(), qty, price, currency: f.currency, where_to: blank(f.where), note: blank(f.note),
    })
  }

  const rate = defaultRate(t, f.currency)
  const est = f.price.trim() && Number(f.qty) > 0 ? toBase(Number(f.price) * Number(f.qty), rate) : null
  return (
    <Sheet title={item ? '編輯' : '想買的東西'} onClose={onClose}>
      <form className="stack" onSubmit={submit}>
        <Field label="名稱"><input required maxLength={80} placeholder="合利他命、薯條三兄弟…" value={f.name} onChange={(e) => set('name', e.target.value)} /></Field>
        <div className="field-row">
          <Field label="數量"><input required type="number" min={1} max={999} inputMode="numeric" value={f.qty} onChange={(e) => set('qty', e.target.value)} /></Field>
          <Field label="幣別">
            <select value={f.currency} onChange={(e) => set('currency', e.target.value)}>
              <option value="JPY">日圓 JPY</option>
              {t.base_currency !== 'JPY' && <option value={t.base_currency}>{t.base_currency === 'TWD' ? '台幣 TWD' : t.base_currency}</option>}
            </select>
          </Field>
        </div>
        <Field label="單價（選填）" hint={est != null && f.currency !== t.base_currency ? `合計約 ${money(est, t.base_currency)}` : undefined}>
          <input type="number" min={0} step="any" inputMode="decimal" value={f.price} onChange={(e) => set('price', e.target.value)} />
        </Field>
        <Field label="在哪裡買（選填）"><input maxLength={80} placeholder="唐吉訶德道頓堀店、機場免稅店…" value={f.where} onChange={(e) => set('where', e.target.value)} /></Field>
        <Field label="備註（選填）"><textarea value={f.note} onChange={(e) => set('note', e.target.value)} /></Field>
        <p className="hint" style={{ margin: 0 }}>只有你自己看得到。</p>
        <Footer busy={busy} err={err} readOnly={ctx.readOnly} onDelete={item ? remove : undefined} />
      </form>
    </Sheet>
  )
}
