import { describe, expect, it } from 'vitest'
import { IMPORT_FORMAT, parseImport } from './importer'

const range = { start: '2027-02-10', end: '2027-02-14' }
const ok = (body: object) => JSON.stringify({ format: IMPORT_FORMAT, ...body })

describe('匯入 JSON', () => {
  it('正常的一天兩站＋一間住宿', () => {
    const r = parseImport(ok({
      stops: [
        { day: '2027-02-11', time: '08:30', name: '日本環球影城', stayMinutes: 600, category: 'spot',
          transport: { mode: 'train', minutes: 25, fare: 190, note: 'JR ゆめ咲線 往桜島' } },
        { day: '2027-02-11', time: '19:30', name: '道頓堀', lat: 34.6687, lng: 135.5013, transport: { mode: 'subway' } },
        { day: '2027-02-12', name: '奈良公園' },
      ],
      stays: [{ name: '難波的飯店', checkIn: '2027-02-10', checkInTime: '15:00', checkOut: '2027-02-14' }],
    }), range)
    expect(r.errors).toEqual([])
    expect(r.stops.map((s) => [s.day, s.position, s.name])).toEqual([
      ['2027-02-11', 0, '日本環球影城'], ['2027-02-11', 1, '道頓堀'], ['2027-02-12', 0, '奈良公園'],
    ])
    expect(r.stops[0]).toMatchObject({ transport_mode: 'train', transport_minutes: 25, transport_fare: 190, transport_currency: 'JPY' })
    expect(r.stops[1]).toMatchObject({ lat: 34.6687, lng: 135.5013 })
    expect(r.stays[0]).toMatchObject({ check_in: '2027-02-10', check_out: '2027-02-14', check_in_time: '15:00' })
  })

  it('不是 JSON', () => expect(parseImport('{abc').errors[0]).toContain('不是正確的 JSON'))
  it('格式名稱不對', () => expect(parseImport(JSON.stringify({ stops: [{ day: '2027-02-11', name: 'x' }] })).errors[0]).toContain('format'))
  it('空的', () => expect(parseImport(ok({})).errors).toEqual(['沒有任何可以匯入的資料']))

  it('錯誤會指出哪一筆、哪一欄', () => {
    const r = parseImport(ok({
      stops: [
        { day: '2027-2-11', name: 'x' },
        { day: '2027-02-11', time: '25:00', name: '' },
        { day: '2027-02-11', name: 'y', lat: 34.6, transport: { mode: 'rocket' } },
        { day: '2027-02-20', name: 'z' },
      ],
    }), range)
    expect(r.errors).toEqual([
      'stops[0].day：日期格式要是 YYYY-MM-DD',
      'stops[1].time：時間格式要是 HH:MM（24 小時制）',
      'stops[1].name：必填',
      'stops[2]：lat 和 lng 要一起填',
      'stops[2].transport.mode：只能是 walk、train、subway、bus、taxi、car、flight、ferry、other',
      'stops[3].day：2027-02-20 不在旅程日期（2027-02-10～2027-02-14）內',
    ])
  })

  it('退房日要晚於入住日', () => {
    const r = parseImport(ok({ stays: [{ name: 'x', checkIn: '2027-02-12', checkOut: '2027-02-12' }] }))
    expect(r.errors).toContain('stays[0]：退房日要晚於入住日')
  })

  it('網址只接受 http(s)', () => {
    const r = parseImport(ok({ places: [{ name: 'x', url: 'javascript:alert(1)' }] }))
    expect(r.errors).toContain('places[0].url：要是 http:// 或 https:// 開頭的網址')
  })

  it('看到訂單編號、護照、卡號會提醒', () => {
    const r = parseImport(ok({
      stays: [{ name: '飯店', checkIn: '2027-02-10', checkOut: '2027-02-12', note: '訂單編號 ABC123' }],
      places: [{ name: 'x', note: '護照要帶' }, { name: 'y', note: '刷 4111 1111 1111 1111' }],
    }))
    expect(r.errors).toEqual([])
    expect(r.warnings).toEqual([
      'stays[0].note 看起來有訂單或取票編號，建議刪掉再匯入',
      'places[0].note 看起來有護照或身分證，建議刪掉再匯入',
      'places[1].note 看起來有疑似卡號，建議刪掉再匯入',
    ])
  })

  it('簡寫的訂單號碼也會提醒，而且同一欄只提醒一次', () => {
    const r = parseImport(ok({
      stays: [
        { name: '飯店', checkIn: '2027-02-10', checkOut: '2027-02-12', note: '訂房#AB12CD' },
        { name: '飯店2', checkIn: '2027-02-12', checkOut: '2027-02-13', note: '訂單編號 ABC123' },
      ],
      places: [{ name: 'x', note: '要先預約' }, { name: 'y', note: '訂位 2 人' }],
    }))
    expect(r.warnings).toEqual([
      'stays[0].note 看起來有訂單或取票編號，建議刪掉再匯入',
      'stays[1].note 看起來有訂單或取票編號，建議刪掉再匯入',
    ])
  })

  it('交通說明裡的訂單號碼也會提醒', () => {
    const r = parseImport(ok({ stops: [{ day: '2027-02-10', name: 'a', transport: { mode: 'train', note: '訂單 1234 測試' } }] }))
    expect(r.warnings).toEqual(['stops[0].transport.note 看起來有訂單或取票編號，建議刪掉再匯入'])
  })

  it('攻略沒填分類預設是景點', () => {
    expect(parseImport(ok({ places: [{ name: '黑門市場' }] })).places[0].category).toBe('spot')
  })
})
