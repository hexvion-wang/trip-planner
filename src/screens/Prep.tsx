import { useState, type FormEvent } from 'react'
import { IconLock, IconPlus, IconUsers } from '@tabler/icons-react'
import { CheckButton, Field, ScopeField, Seg, Sheet } from '../components/ui'
import type { ChecklistItem } from '../lib/types'
import { Footer, useSave } from './forms'
import type { Ctx } from './TripApp'

type Kind = ChecklistItem['kind']

/** 常用的個人行李（只加進自己的清單） */
export const STARTER_PACKING = ['護照', '手機充電器、行動電源', '網卡或 eSIM', '日圓現金', '信用卡', '交通 IC 卡（ICOCA 等）', '換洗衣物', '常備藥', '盥洗用品', '購物袋']

/** 常用的行前待辦（加進「大家的」，每項可以再指定誰負責） */
export const STARTER_TODOS = ['訂機票', '訂住宿', '買 USJ 門票和快速通關', '每個人登錄 Visit Japan Web', '買網卡或 eSIM', '換日圓', '保旅遊平安險、不便險', '確認護照效期']

export function Prep({ ctx }: { ctx: Ctx }) {
  const { b, me } = ctx
  const [kind, setKind] = useState<Kind>(() => (sessionStorage.getItem('prep-kind') as Kind) || 'packing')
  const [personal, setPersonal] = useState(kind === 'packing')
  const [title, setTitle] = useState('')
  const [err, setErr] = useState<string | null>(null)
  const [editing, setEditing] = useState<ChecklistItem | null>(null)
  const choose = (k: Kind) => { sessionStorage.setItem('prep-kind', k); setKind(k); setPersonal(k === 'packing') }

  const items = b.checklist.filter((i) => i.kind === kind).sort((a, c) => Number(a.done) - Number(c.done) || a.position - c.position)
  const shared = items.filter((i) => !i.owner_id)
  const mine = items.filter((i) => i.owner_id === me)
  const nick = (id: string) => (id === me ? '我' : b.members.find((m) => m.user_id === id)?.nickname ?? '已離開的旅伴')
  const nextPos = () => Math.max(-1, ...b.checklist.map((i) => i.position)) + 1

  async function run(fn: () => Promise<unknown>) {
    setErr(null)
    try {
      await ctx.mutate(fn)
      return true
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e))
      return false
    }
  }
  async function add(e: FormEvent) {
    e.preventDefault()
    const v = title.trim()
    if (!v) return
    if (await run(() => ctx.repo.insert('checklist_items', [{ trip_id: b.trip.id, kind, title: v, owner_id: personal ? me : null, done: false, position: nextPos() }]))) setTitle('')
  }
  function addStarter() {
    const have = new Set(mine.map((i) => i.title))
    const start = nextPos()
    const rows = STARTER_PACKING.filter((t) => !have.has(t)).map((t, i) => ({ trip_id: b.trip.id, kind: 'packing', title: t, owner_id: me, done: false, position: start + i }))
    void run(() => ctx.repo.insert('checklist_items', rows))
  }

  function addStarterTodos() {
    const have = new Set(shared.map((i) => i.title))
    const start = nextPos()
    const rows = STARTER_TODOS.filter((t) => !have.has(t)).map((t, i) => ({ trip_id: b.trip.id, kind: 'todo', title: t, owner_id: null, done: false, position: start + i }))
    void run(() => ctx.repo.insert('checklist_items', rows))
  }

  const row = (i: ChecklistItem) => (
    <div key={i.id} className={`list-row${i.done ? ' is-done' : ''}`}>
      <CheckButton checked={i.done} onClick={() => void run(() => ctx.repo.update('checklist_items', i.id, { done: !i.done }))} label={`${i.title}${i.done ? ' 已完成' : ' 還沒完成'}`} disabled={ctx.readOnly} />
      <button className="list-main" onClick={() => setEditing(i)}>
        <div className="list-title">{i.title}</div>
        {!i.owner_id && i.assignee && <div className="list-sub">{nick(i.assignee)}負責</div>}
      </button>
    </div>
  )
  const section = (label: string, Icon: typeof IconUsers, list: ChecklistItem[], empty: string) => (
    <>
      <div className="group-title"><Icon size={15} />{label}（{list.filter((i) => i.done).length}/{list.length}）</div>
      {list.length ? <div className="list glass">{list.map(row)}</div> : <p className="small faint" style={{ margin: '0 4px' }}>{empty}</p>}
    </>
  )

  return (
    <main className="page">
      <div className="page-head">
        <div>
          <div className="eyebrow">{b.trip.title}</div>
          <h1 className="title">準備</h1>
        </div>
      </div>

      <Seg<Kind> label="行李或待辦" refract value={kind} onChange={choose} options={[{ id: 'packing', label: '行李' }, { id: 'todo', label: '待辦' }]} />

      <form className="stack" style={{ gap: 8, marginTop: 14 }} onSubmit={add}>
        <div className="quick-add">
          <input placeholder={kind === 'packing' ? '要帶什麼？' : '要做什麼？'} maxLength={80} value={title} onChange={(e) => setTitle(e.target.value)} disabled={ctx.readOnly} aria-label="快速新增" />
          <button className="btn btn-primary" disabled={ctx.readOnly || !title.trim()}>加入</button>
        </div>
        <div className="row small muted">
          加到
          <Seg<'shared' | 'mine'> label="加到大家的或只有我的" value={personal ? 'mine' : 'shared'} onChange={(v) => setPersonal(v === 'mine')}
            options={[{ id: 'shared', label: '大家的' }, { id: 'mine', label: '只有我' }]} />
        </div>
      </form>
      {err && <p className="error" role="alert">{err}</p>}

      {section('大家的', IconUsers, shared, kind === 'packing' ? '還沒有共用的行李，例如吹風機、延長線（一人帶就好的東西）。' : '還沒有大家的待辦，例如訂住宿、買 USJ 快速通關。')}
      {section('只有我看得到', IconLock, mine, kind === 'packing' ? '還沒有自己的行李清單。' : '還沒有自己的待辦。')}

      {kind === 'packing' && mine.length === 0 && (
        <button className="btn" style={{ marginTop: 10 }} onClick={addStarter} disabled={ctx.readOnly}><IconPlus size={16} />加入常用行李（只有我看得到）</button>
      )}

      {kind === 'todo' && shared.length === 0 && (
        <button className="btn" style={{ marginTop: 10 }} onClick={addStarterTodos} disabled={ctx.readOnly}><IconPlus size={16} />加入常用待辦（大家看得到）</button>
      )}

      {editing && <ItemForm ctx={ctx} item={editing} onClose={() => setEditing(null)} />}
    </main>
  )
}

function ItemForm({ ctx, item, onClose }: { ctx: Ctx; item: ChecklistItem; onClose: () => void }) {
  const { b, me } = ctx
  const [f, setF] = useState({ title: item.title, kind: item.kind, assignee: item.assignee ?? '' })
  const { busy, err, save, remove } = useSave(ctx, 'checklist_items', item.id, onClose)
  const personal = item.owner_id != null

  function submit(e: FormEvent) {
    e.preventDefault()
    void save({ title: f.title.trim(), kind: f.kind, assignee: personal ? null : f.assignee || null })
  }
  return (
    <Sheet title="編輯" onClose={onClose}>
      <form className="stack" onSubmit={submit}>
        <Field label="內容"><input required maxLength={80} value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} /></Field>
        <Field label="類型">
          <select value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value as Kind })}>
            <option value="packing">行李</option>
            <option value="todo">待辦</option>
          </select>
        </Field>
        <ScopeField personal={personal} onChange={() => {}} disabled />
        {!personal && (
          <Field label="誰負責">
            <select value={f.assignee} onChange={(e) => setF({ ...f, assignee: e.target.value })}>
              <option value="">大家</option>
              {b.members.map((m) => <option key={m.user_id} value={m.user_id}>{m.user_id === me ? `${m.nickname}（我）` : m.nickname}</option>)}
            </select>
          </Field>
        )}
        <Footer busy={busy} err={err} readOnly={ctx.readOnly} onDelete={remove} />
      </form>
    </Sheet>
  )
}
