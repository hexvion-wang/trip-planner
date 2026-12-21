import { describe, expect, it } from 'vitest'
import { missingNights, nightCount, nightsOfTrip, stayForNight } from './stays'
import type { Stay } from './types'

function stay(id: string, check_in: string, check_out: string): Stay {
  return { id, trip_id: 't', name: id, check_in, check_out, check_in_time: null, check_out_time: null, note: null }
}

// 2/10 出發、2/14 回來：要住 2/10、2/11、2/12、2/13 四晚
const A = stay('難波飯店', '2027-02-10', '2027-02-12')
const B = stay('梅田飯店', '2027-02-12', '2027-02-14')

describe('每晚住宿', () => {
  it('入住當晚算、退房當晚不算', () => {
    expect(stayForNight([A, B], '2027-02-10')?.id).toBe('難波飯店')
    expect(stayForNight([A, B], '2027-02-11')?.id).toBe('難波飯店')
    expect(stayForNight([A, B], '2027-02-12')?.id).toBe('梅田飯店')
    expect(stayForNight([A, B], '2027-02-14')).toBeNull()
  })
  it('最後一天不算一晚', () => {
    expect(nightsOfTrip('2027-02-10', '2027-02-14', [A, B]).map((r) => r.night)).toEqual([
      '2027-02-10', '2027-02-11', '2027-02-12', '2027-02-13',
    ])
  })
  it('找出還沒訂的晚上', () => expect(missingNights('2027-02-10', '2027-02-14', [A])).toEqual(['2027-02-12', '2027-02-13']))
  it('同一晚排了兩間會標出來', () => {
    const C = stay('重複', '2027-02-11', '2027-02-13')
    const rows = nightsOfTrip('2027-02-10', '2027-02-14', [A, B, C])
    expect(rows.find((r) => r.night === '2027-02-11')?.conflicts.map((s) => s.id)).toEqual(['難波飯店', '重複'])
    expect(rows.find((r) => r.night === '2027-02-10')?.conflicts).toEqual([])
  })
  it('住幾晚', () => {
    expect(nightCount(A)).toBe(2)
    expect(nightCount(stay('x', '2027-02-28', '2027-03-02'))).toBe(2)
  })
})
