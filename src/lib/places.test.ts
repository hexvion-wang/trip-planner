import { describe, expect, it } from 'vitest'
import { filterPlaces, parseStayHint, placeToStop, regionsOf, scheduledDays } from './places'
import type { Place } from './types'

const place = (p: Partial<Place>): Place => ({
  id: Math.random().toString(), trip_id: 't', name: '地點', category: 'spot', region: null, address: null, lat: null, lng: null,
  hours: null, price: null, stay_hint: null, url: null, note: null, favorite: false, ...p,
})

describe('filterPlaces', () => {
  const list = [
    place({ name: '東大寺', region: '奈良' }),
    place({ name: '一蘭', category: 'food', region: '大阪', favorite: true }),
    place({ name: '大阪城', region: '大阪', note: '天守閣' }),
  ]
  it('分類、收藏、地區、關鍵字都能篩，收藏排前面', () => {
    expect(filterPlaces(list, { category: 'all', region: null, query: '' }).map((p) => p.name)[0]).toBe('一蘭')
    expect(filterPlaces(list, { category: 'food', region: null, query: '' }).map((p) => p.name)).toEqual(['一蘭'])
    expect(filterPlaces(list, { category: 'fav', region: null, query: '' }).map((p) => p.name)).toEqual(['一蘭'])
    expect(filterPlaces(list, { category: 'all', region: '奈良', query: '' }).map((p) => p.name)).toEqual(['東大寺'])
    expect(filterPlaces(list, { category: 'all', region: null, query: '天守' }).map((p) => p.name)).toEqual(['大阪城'])
  })
  it('regionsOf 去重複、去空白', () => {
    expect(regionsOf([...list, place({ region: ' 大阪 ' }), place({ region: '' })])).toHaveLength(2)
  })
})

describe('parseStayHint', () => {
  it.each([
    ['90 分', 90], ['1.5 小時', 90], ['2 小時 30 分', 150], ['約 2h', 120], ['半天', null], [null, null], ['0 分', null],
  ])('%s → %s', (s, want) => expect(parseStayHint(s)).toBe(want))
})

describe('placeToStop', () => {
  it('排在那天最後，帶上座標和建議停留', () => {
    const p = place({ name: '東大寺', lat: 34.689, lng: 135.8398, stay_hint: '90 分' })
    const row = placeToStop(p, '2027-02-12', [{ day: '2027-02-12', position: 0 }, { day: '2027-02-12', position: 3 }, { day: '2027-02-11', position: 9 }])
    expect(row).toMatchObject({ day: '2027-02-12', position: 4, name: '東大寺', lat: 34.689, stay_minutes: 90, category: 'spot' })
    expect(placeToStop(p, '2027-02-13', []).position).toBe(0)
  })
  it('scheduledDays 用名稱找已經排進去的日子', () => {
    expect(scheduledDays({ name: '東大寺 ' }, [{ name: '東大寺', day: '2' }, { name: '東大寺', day: '1' }, { name: '奈良公園', day: '1' }])).toEqual(['1', '2'])
  })
})
