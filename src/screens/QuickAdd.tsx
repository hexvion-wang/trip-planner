import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type FormEvent, type KeyboardEvent } from 'react'
import { flushSync } from 'react-dom'
import {
  IconArrowUp, IconBed, IconCheck, IconDots, IconLoader2, IconPlus, IconShoppingBag, IconTicket, IconToolsKitchen2, IconTrain,
} from '@tabler/icons-react'
import { money } from '../lib/format'
import { defaultRate, EXPENSE_CATEGORIES, expenseRow } from '../lib/ledger'
import { cleanAmount, quickDraft, quickSummary } from '../lib/quickAdd'
import { useSave } from './forms'
import type { Ctx } from './TripApp'

/** 打到一半改用完整表單時，帶過去的內容 */
export interface ExpensePrefill { amount: string; currency: string; category: string }
interface Saved { id: string; amount: number; currency: string }
interface Props { ctx: Ctx; personal: boolean; onMore: (p: ExpensePrefill) => void }

const CAT_ICON: Record<(typeof EXPENSE_CATEGORIES)[number], typeof IconBed> = {
  餐飲: IconToolsKitchen2, 交通: IconTrain, 門票: IconTicket, 購物: IconShoppingBag, 住宿: IconBed, 其他: IconDots,
}
const CURRENCY: Record<string, { symbol: string; name: string }> = { JPY: { symbol: '¥', name: '日圓' }, TWD: { symbol: 'NT$', name: '台幣' } }
const RIM = ['tl', 'tr', 'bl', 'br', 't', 'b']
const CLOSE_MS = 320
const UNDO_MS = 6000

/** 點按鈕時不要搶走輸入框的焦點，手機鍵盤才不會收起來 */
const keepFocus = (e: { preventDefault: () => void }) => e.preventDefault()

/** 鍵盤蓋住畫面下方多高（iPhone 的鍵盤不會改變 innerHeight，只有 visualViewport 知道） */
function useKeyboardHeight(): number {
  const [h, setH] = useState(0)
  useEffect(() => {
    const vv = window.visualViewport
    if (!vv) return
    const on = () => setH(vv.scale > 1.01 ? 0 : Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop)))
    on()
    vv.addEventListener('resize', on)
    vv.addEventListener('scroll', on)
    return () => {
      vv.removeEventListener('resize', on)
      vv.removeEventListener('scroll', on)
    }
  }, [])
  return h
}

/** 記帳頁右下角的圓鈕：按下去彈開成膠囊，打金額就能存。大家的或自己的，由目前在哪一頁決定 */
export function QuickAdd({ ctx, personal, onMore }: Props) {
  const [n, setN] = useState(0) // 記完一筆就換一個新的，狀態全部歸零
  const [saved, setSaved] = useState<Saved | null>(null)
  const [undo, setUndo] = useState<{ busy: boolean; err: string | null }>({ busy: false, err: null })

  useEffect(() => {
    if (!saved || undo.busy) return
    const t = setTimeout(() => setSaved(null), UNDO_MS)
    return () => clearTimeout(t)
  }, [saved, undo])

  /** 換成新的圓鈕後把焦點放回去，鍵盤和讀屏使用者才不會迷路 */
  function reset() {
    flushSync(() => setN((x) => x + 1))
    if (document.activeElement === document.body) document.querySelector<HTMLElement>('.qa-fab')?.focus({ preventScroll: true })
  }

  async function onUndo() {
    if (!saved || undo.busy) return
    setUndo({ busy: true, err: null })
    try {
      await ctx.mutate(() => ctx.repo.remove('expenses', saved.id))
      setSaved(null)
      setUndo({ busy: false, err: null })
    } catch (e) {
      setUndo({ busy: false, err: e instanceof Error ? e.message : String(e) })
    }
  }

  return (
    <>
      <Entry key={n} ctx={ctx} personal={personal} onMore={onMore} onOpen={() => setSaved(null)} onClosed={reset}
        onSaved={(s) => { setUndo({ busy: false, err: null }); setSaved(s) }} />
      <div role="status">
        {saved && (
          <div className="qa-toast glass">
            <span>{undo.err ?? `已記 ${money(saved.amount, saved.currency)}`}</span>
            <button type="button" onClick={() => void onUndo()} disabled={undo.busy}>復原</button>
          </div>
        )}
      </div>
    </>
  )
}

function Entry({ ctx, personal, onMore, onOpen, onSaved, onClosed }: Props & {
  onOpen: () => void; onSaved: (s: Saved) => void; onClosed: () => void
}) {
  const { trip } = ctx.b
  const [open, setOpen] = useState(false)
  const [amount, setAmount] = useState('')
  const [currency, setCurrency] = useState('JPY')
  const [category, setCategory] = useState<string>('餐飲')
  const [done, setDone] = useState(false)
  const [id] = useState(() => crypto.randomUUID()) // 先取好編號：復原要用，網路不穩重試時也不會記成兩筆
  const lock = useRef<'idle' | 'sending' | 'saved'>('idle') // busy 要等下一次畫面更新才擋得住，連按兩下會來不及
  const box = useRef<HTMLDivElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const fab = useRef<HTMLButtonElement>(null)

  const { busy, err, setErr, save } = useSave(ctx, 'expenses', undefined, finish)
  const q = { amount, currency, category, personal }

  // 膠囊寬度：左邊留 44px，彈過頭（約 12.6%）時才不會衝出畫面
  const [vw, setVw] = useState(window.innerWidth)
  const [rest, setRest] = useState(98) // 圓鈕離畫面底部多遠（含 iPhone 安全區）
  useLayoutEffect(() => {
    const on = () => {
      setVw(window.innerWidth)
      if (box.current) setRest(parseFloat(getComputedStyle(box.current).bottom))
    }
    on()
    window.addEventListener('resize', on)
    return () => window.removeEventListener('resize', on)
  }, [])
  const width = Math.min(330, vw - 60)
  const kb = useKeyboardHeight()
  const CATS = 60 // 膠囊下方那排分類的高度
  const lift = open ? Math.max(CATS, kb + CATS + 12 - rest) : 0

  function start() {
    onOpen()
    // 日圓沒有匯率就算不出台幣，直接用完整表單
    if (defaultRate(trip, currency) == null) return onMore({ amount, currency, category })
    // iPhone 只有在「點下去的當下」聚焦才會跳鍵盤，所以先同步畫好再 focus
    flushSync(() => setOpen(true))
    input.current?.focus({ preventScroll: true })
  }

  /** 收起來；打好的金額留著，下次打開還在 */
  function close() {
    if (lock.current !== 'idle') return
    input.current?.blur()
    flushSync(() => setOpen(false))
    fab.current?.focus({ preventScroll: true })
  }

  /** 存好了：先讓人看到打勾，再縮回圓鈕 */
  function finish() {
    lock.current = 'saved'
    setDone(true)
    setTimeout(() => {
      input.current?.blur()
      setOpen(false)
      onSaved({ id, amount: Number(amount), currency })
      setTimeout(onClosed, CLOSE_MS)
    }, 420)
  }

  function submit(e: FormEvent) {
    e.preventDefault()
    if (lock.current !== 'idle') return
    // 上次其實有存進去、只是回應沒收到：不要再送一次
    if (ctx.b.expenses.some((x) => x.id === id)) return finish()
    const draft = quickDraft(q, ctx)
    if (!draft) return more()
    const row = expenseRow(draft, ctx.me, ctx.b.members.map((m) => m.user_id))
    if (typeof row === 'string') return setErr(row)
    lock.current = 'sending'
    void save({ id, ...row }).then(() => {
      if (lock.current === 'sending') lock.current = 'idle' // 沒存成功，可以再按一次
    })
  }

  function more() {
    if (lock.current !== 'idle') return
    setOpen(false)
    onMore({ amount, currency, category })
  }

  function onKey(e: KeyboardEvent) {
    if (!open) return
    if (e.key === 'Escape') {
      e.stopPropagation()
      close()
    }
    if (e.key !== 'Tab') return
    // 打開時 Tab 只在膠囊裡面繞
    const els = [...box.current!.querySelectorAll<HTMLElement>('button:not(:disabled), input')].filter((x) => !x.closest('[inert]'))
    const first = els[0], last = els[els.length - 1]
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault()
      last.focus()
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault()
      first.focus()
    }
  }

  return (
    <>
      <div className="qa-scrim" data-open={open} onClick={close} />
      <div className="qa" ref={box} style={{ '--lift': `${lift}px`, '--w': `${width}px` } as CSSProperties} data-open={open} onKeyDown={onKey}>
        <div className="qa-glow" />
        <div className="qa-surface glass-refract" />
        <div className="qa-rim" aria-hidden="true">{RIM.map((c) => <i key={c} className={c} />)}</div>

        <button ref={fab} type="button" className="qa-fab" onClick={start} disabled={ctx.readOnly} inert={open} aria-haspopup="dialog"
          aria-label={amount && !done ? `繼續記一筆，已輸入 ${amount}` : '記一筆'}>
          <IconPlus size={24} />
          {amount && !open && !done && <span className="qa-dot" />}
        </button>

        <div className="qa-in" inert={!open} role="dialog" aria-modal="true" aria-label="快速記一筆">
          <div className="qa-above">
            {err && <p className="error" role="alert">{err}</p>}
            <div className="qa-info">
              <span aria-live="polite">{quickSummary(q, ctx)}</span>
              <button type="button" onClick={more} disabled={busy}>更多</button>
            </div>
          </div>
          <form className="qa-bar" onSubmit={submit}>
            <input ref={input} className="qa-amt" inputMode="decimal" enterKeyHint="done" autoComplete="off" placeholder="金額" aria-label="金額"
              readOnly={busy} value={amount} onChange={(e) => { setAmount(cleanAmount(e.target.value)); setErr(null) }} />
            {trip.base_currency !== 'JPY' && (
              <div className="qa-cur" role="group" aria-label="幣別">
                {['JPY', trip.base_currency].map((c) => (
                  <button key={c} type="button" aria-pressed={c === currency} aria-label={CURRENCY[c]?.name ?? c} disabled={busy}
                    onMouseDown={keepFocus} onClick={() => setCurrency(c)}>{CURRENCY[c]?.symbol ?? c}</button>
                ))}
              </div>
            )}
            <button className={`qa-ok${done ? ' done' : ''}`} aria-label={done ? '已存好' : busy ? '儲存中' : '存這筆'}
              onMouseDown={keepFocus} disabled={busy || !(Number(amount) > 0)}>
              {done ? <IconCheck size={22} stroke={2.6} /> : busy ? <IconLoader2 size={20} className="qa-spin" /> : <IconArrowUp size={22} />}
            </button>
          </form>
          <div className="qa-cats" role="group" aria-label="分類">
            {EXPENSE_CATEGORIES.map((c) => {
              const Icon = CAT_ICON[c]
              return (
                <button key={c} type="button" aria-pressed={c === category} disabled={busy} onMouseDown={keepFocus} onClick={() => setCategory(c)}>
                  <Icon size={20} stroke={1.7} aria-hidden="true" />{c}
                </button>
              )
            })}
          </div>
        </div>
      </div>
    </>
  )
}
