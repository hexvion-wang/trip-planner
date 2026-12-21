// 用 PGlite（在 Node 裡跑的真正 Postgres）執行 001_init.sql，模擬 Supabase 的登入身分，
// 實測「不是成員就什麼都讀不到、改不了」。不連任何雲端服務。
import { PGlite } from '@electric-sql/pglite'
import { readFileSync } from 'node:fs'
import { beforeAll, describe, expect, it } from 'vitest'

const MIGRATIONS = ['001_init.sql', '002_private_shopping_expenses.sql'].map((f) =>
  readFileSync(new URL(`./migrations/${f}`, import.meta.url), 'utf8'),
)

// 模擬 Supabase 環境：auth.users、auth.uid()、anon／authenticated 角色、Realtime publication。
// autoGrant：建專案時有沒有勾「Grant API access to new tables automatically」，兩種都要測。
const supabaseStub = (autoGrant: boolean) => `
  create role anon nologin;
  create role authenticated nologin;
  create schema auth;
  create table auth.users (id uuid primary key, email text);
  create function auth.uid() returns uuid language sql stable as
    $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  grant usage on schema auth to anon, authenticated;
  grant execute on function auth.uid() to anon, authenticated;
  grant usage on schema public to anon, authenticated;
  ${autoGrant ? 'alter default privileges in schema public grant all on tables to anon, authenticated;' : ''}
  alter default privileges in schema public grant execute on functions to anon, authenticated;
  create publication supabase_realtime;
`

const U = {
  me: '00000000-0000-0000-0000-00000000000a',
  b: '00000000-0000-0000-0000-00000000000b',
  c: '00000000-0000-0000-0000-00000000000c',
  stranger: '00000000-0000-0000-0000-00000000000d',
}

let db: PGlite
let tripId: string

/** 以某個人的身分執行（null＝沒登入的 anon） */
async function as<T>(user: string | null, fn: () => Promise<T>): Promise<T> {
  await db.exec(user ? `set role authenticated; set request.jwt.claim.sub = '${user}';` : `set role anon; set request.jwt.claim.sub = '';`)
  try {
    return await fn()
  } finally {
    await db.exec(`reset role; set request.jwt.claim.sub = '';`)
  }
}
const rows = async (sql: string, params: unknown[] = []) => (await db.query(sql, params)).rows
const count = async (sql: string, params: unknown[] = []) => (await rows(sql, params)).length

describe.each([
  ['自動開放新資料表', true],
  ['不自動開放新資料表', false],
])('Supabase 建專案時選「%s」', (_label, autoGrant) => {
beforeAll(async () => {
  db = new PGlite()
  await db.exec(supabaseStub(autoGrant))
  for (const m of MIGRATIONS) await db.exec(m)
  await db.exec(`insert into auth.users values
    ('${U.me}', 'me@example.test'), ('${U.b}', 'b@example.test'),
    ('${U.c}', 'c@example.test'), ('${U.stranger}', 'stranger@example.test');`)

  tripId = await as(U.me, async () => {
    const [{ id }] = (await rows(`select public.create_trip('大阪', '2027-02-10', '2027-02-14', '我') as id`)) as { id: string }[]
    await rows(`select public.add_trip_member($1, 'B@example.test', '旅伴 A')`, [id])
    await rows(`select public.add_trip_member($1, 'c@example.test', '旅伴 B')`, [id])
    await rows(`insert into public.stops (trip_id, day, name) values ($1, '2027-02-11', '日本環球影城')`, [id])
    await rows(`insert into public.stays (trip_id, name, check_in, check_out) values ($1, '難波的飯店', '2027-02-10', '2027-02-14')`, [id])
    await rows(`insert into public.checklist_items (trip_id, title) values ($1, '買 USJ 快速通關')`, [id])
    await rows(`insert into public.checklist_items (trip_id, title, owner_id) values ($1, '我的私人項目', $2)`, [id, U.me])
    await rows(`insert into public.expenses (trip_id, paid_by, amount, split_with) values ($1, $2, 4000, $3)`, [id, U.me, [U.me, U.b, U.c]])
    return id
  })
}, 60_000)

describe('RLS：只有旅程成員看得到', () => {
  it('建立旅程的人自動成為擁有者，成員用暱稱', async () => {
    const ms = await as(U.me, () => rows(`select nickname, role from public.trip_members order by role desc, nickname`))
    expect(ms).toEqual([
      { nickname: '我', role: 'owner' }, { nickname: '旅伴 A', role: 'editor' }, { nickname: '旅伴 B', role: 'editor' },
    ])
  })

  it('成員看得到行程、住宿、記帳', async () => {
    await as(U.b, async () => {
      expect(await count(`select * from public.trips`)).toBe(1)
      expect(await count(`select * from public.stops`)).toBe(1)
      expect(await count(`select * from public.stays`)).toBe(1)
      expect(await count(`select * from public.expenses`)).toBe(1)
    })
  })

  it('不是成員的登入帳號：每張表都是空的', async () => {
    await as(U.stranger, async () => {
      for (const t of ['trips', 'trip_members', 'stops', 'stays', 'flights', 'expenses', 'checklist_items', 'places', 'shopping_items']) {
        expect(await count(`select * from public.${t}`), t).toBe(0)
      }
    })
  })

  it('沒登入（anon）：每張表都沒有權限', async () => {
    await as(null, async () => {
      for (const t of ['trips', 'trip_members', 'stops', 'stays', 'flights', 'expenses', 'checklist_items', 'places', 'shopping_items']) {
        await expect(rows(`select * from public.${t}`), t).rejects.toThrow(/permission denied/)
      }
    })
  })

  it('沒登入不能呼叫建立旅程、加成員的函式', async () => {
    await as(null, async () => {
      await expect(rows(`select public.create_trip('x', '2027-01-01', '2027-01-02', 'x')`)).rejects.toThrow(/permission denied/)
      await expect(rows(`select public.add_trip_member($1, 'stranger@example.test', 'x')`, [tripId])).rejects.toThrow(/permission denied/)
    })
  })
})

describe('RLS：不能寫進別人的旅程', () => {
  it('非成員新增行程會被擋', async () => {
    await as(U.stranger, async () => {
      await expect(rows(`insert into public.stops (trip_id, day, name) values ($1, '2027-02-11', '亂入')`, [tripId])).rejects.toThrow(/row-level security/)
    })
  })

  it('非成員改、刪不到任何東西', async () => {
    await as(U.stranger, async () => {
      expect(await count(`update public.stops set name = '被改了' where trip_id = $1 returning id`, [tripId])).toBe(0)
      expect(await count(`delete from public.trips where id = $1 returning id`, [tripId])).toBe(0)
    })
  })

  it('非成員不能把自己加進旅程', async () => {
    await as(U.stranger, async () => {
      await expect(rows(`insert into public.trip_members (trip_id, user_id, nickname) values ($1, $2, '亂入')`, [tripId, U.stranger])).rejects.toThrow(/permission denied/)
      await expect(rows(`select public.add_trip_member($1, 'stranger@example.test', '亂入')`, [tripId])).rejects.toThrow('只有旅程擁有者')
    })
  })

  it('一般成員不能加人，也不能把自己升成擁有者', async () => {
    await as(U.b, async () => {
      await expect(rows(`select public.add_trip_member($1, 'stranger@example.test', 'x')`, [tripId])).rejects.toThrow('只有旅程擁有者')
      await expect(rows(`update public.trip_members set role = 'owner' where user_id = $1`, [U.b])).rejects.toThrow(/permission denied/)
    })
  })

  it('成員可以改自己的暱稱，改不到別人的', async () => {
    await as(U.b, async () => {
      expect(await count(`update public.trip_members set nickname = '旅伴 A2' where user_id = $1 returning 1`, [U.b])).toBe(1)
      expect(await count(`update public.trip_members set nickname = '亂改' where user_id = $1 returning 1`, [U.me])).toBe(0)
    })
  })

  it('一般成員不能改旅程設定、不能刪旅程', async () => {
    await as(U.c, async () => {
      expect(await count(`update public.trips set title = 'x' where id = $1 returning id`, [tripId])).toBe(0)
      expect(await count(`delete from public.trips where id = $1 returning id`, [tripId])).toBe(0)
    })
  })

  it('擁有者不能把自己移除', async () => {
    await as(U.me, async () => {
      expect(await count(`delete from public.trip_members where user_id = $1 returning 1`, [U.me])).toBe(0)
    })
  })

  it('加一個不存在的 Email 只回 false', async () => {
    const r = await as(U.me, () => rows(`select public.add_trip_member($1, 'nobody@example.test', 'x') as ok`, [tripId]))
    expect(r).toEqual([{ ok: false }])
  })
})

describe('RLS：記帳與個人清單', () => {
  it('分攤的人一定要是成員', async () => {
    await as(U.me, async () => {
      await expect(rows(`insert into public.expenses (trip_id, paid_by, amount, split_with) values ($1, $2, 100, $3)`, [tripId, U.me, [U.me, U.stranger]])).rejects.toThrow(/row-level security/)
      await expect(rows(`insert into public.expenses (trip_id, paid_by, amount, split_with) values ($1, $2, 100, $3)`, [tripId, U.stranger, [U.me]])).rejects.toThrow(/row-level security/)
    })
  })

  it('個人項目只有本人看得到，共用項目大家都看得到', async () => {
    expect(await as(U.me, () => count(`select * from public.checklist_items`))).toBe(2)
    expect(await as(U.b, () => count(`select * from public.checklist_items`))).toBe(1)
  })

  it('不能替別人建立個人項目', async () => {
    await as(U.b, async () => {
      await expect(rows(`insert into public.checklist_items (trip_id, title, owner_id) values ($1, 'x', $2)`, [tripId, U.me])).rejects.toThrow(/row-level security/)
    })
  })

  it('修改時自動記下是誰改的', async () => {
    const r = await as(U.c, () => rows(`update public.stops set note = '早點去排隊' where trip_id = $1 returning updated_by`, [tripId]))
    expect(r).toEqual([{ updated_by: U.c }])
  })
})

describe('RLS：購物只有自己、記帳分大家和自己', () => {
  it('購物清單只有新增的人看得到', async () => {
    await as(U.me, () => rows(`insert into public.shopping_items (trip_id, name) values ($1, '合利他命')`, [tripId]))
    expect(await as(U.me, () => count(`select * from public.shopping_items`))).toBe(1)
    expect(await as(U.b, () => count(`select * from public.shopping_items`))).toBe(0)
  })

  it('不能替別人新增購物項目，也改不到別人的', async () => {
    await as(U.b, async () => {
      await expect(rows(`insert into public.shopping_items (trip_id, name, owner_id) values ($1, 'x', $2)`, [tripId, U.me])).rejects.toThrow(/row-level security/)
      expect(await count(`update public.shopping_items set bought = true returning id`)).toBe(0)
      expect(await count(`delete from public.shopping_items returning id`)).toBe(0)
    })
  })

  it('非成員連自己的購物項目都不能建在別人的旅程', async () => {
    await as(U.stranger, async () => {
      await expect(rows(`insert into public.shopping_items (trip_id, name) values ($1, 'x')`, [tripId])).rejects.toThrow(/row-level security/)
    })
  })

  it('自己的花費只有自己看得到；大家的分帳大家都看得到', async () => {
    await as(U.me, () => rows(`insert into public.expenses (trip_id, paid_by, amount, split_with, owner_id) values ($1, $2, 500, $3, $2)`, [tripId, U.me, [U.me]]))
    expect(await as(U.me, () => count(`select * from public.expenses`))).toBe(2)
    expect(await as(U.b, () => count(`select * from public.expenses`))).toBe(1)
    expect(await as(U.b, () => count(`select * from public.expenses where owner_id is not null`))).toBe(0)
  })

  it('自己的花費只能自己付、只算自己', async () => {
    await as(U.me, async () => {
      await expect(rows(`insert into public.expenses (trip_id, paid_by, amount, split_with, owner_id) values ($1, $2, 100, $3, $2)`, [tripId, U.me, [U.me, U.b]])).rejects.toThrow(/row-level security/)
      await expect(rows(`insert into public.expenses (trip_id, paid_by, amount, split_with, owner_id) values ($1, $2, 100, $3, $4)`, [tripId, U.b, [U.b], U.me])).rejects.toThrow(/row-level security/)
    })
    await as(U.b, async () => {
      await expect(rows(`insert into public.expenses (trip_id, paid_by, amount, split_with, owner_id) values ($1, $2, 100, $3, $2)`, [tripId, U.me, [U.me]])).rejects.toThrow(/row-level security/)
    })
  })

  it('別人改不到、刪不到我自己的花費', async () => {
    await as(U.b, async () => {
      expect(await count(`update public.expenses set note = 'x' where owner_id is not null returning id`)).toBe(0)
      expect(await count(`delete from public.expenses where owner_id = $1 returning id`, [U.me])).toBe(0)
    })
  })
})
})
