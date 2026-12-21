import { describe, expect, it } from 'vitest'
import { directionsUrl, mapQuery, placeUrl, travelMode } from './maps'

const usj = { name: '日本環球影城', address: '大阪市此花區' }
const nara = { name: '奈良公園', lat: 34.685, lng: 135.843 }

describe('mapQuery', () => {
  it('有座標就用座標', () => expect(mapQuery(nara)).toBe('34.685,135.843'))
  it('沒座標用名稱加地址', () => expect(mapQuery(usj)).toBe('日本環球影城 大阪市此花區'))
  it('空白地址不會多出空格', () => expect(mapQuery({ name: ' 東大寺 ', address: '  ' })).toBe('東大寺'))
  it('座標是 0 也算有座標', () => expect(mapQuery({ name: 'x', lat: 0, lng: 0 })).toBe('0,0'))
  it('座標是 NaN 不算', () => expect(mapQuery({ name: 'x', lat: NaN, lng: 1 })).toBe('x'))
})

describe('placeUrl', () => {
  it('中文會編碼', () => {
    expect(placeUrl(usj)).toBe(
      'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent('日本環球影城 大阪市此花區'),
    )
  })
  it('& 之類的符號不會打斷網址', () => {
    expect(placeUrl({ name: 'A&B?=#' })).toContain('query=A%26B%3F%3D%23')
  })
})

describe('directionsUrl', () => {
  it('兩站之間、搭電車', () => {
    const url = directionsUrl(usj, nara, 'train')
    expect(url).toBe(
      'https://www.google.com/maps/dir/?api=1&origin=' + encodeURIComponent('日本環球影城 大阪市此花區') +
        '&destination=' + encodeURIComponent('34.685,135.843') + '&travelmode=transit',
    )
  })
  it('沒有起點＝從目前位置導航', () => {
    const url = directionsUrl(null, nara, 'walk')
    expect(url).not.toContain('origin=')
    expect(url).toContain('travelmode=walking')
  })
  it('飛機或沒填交通方式就不帶 travelmode', () => {
    expect(directionsUrl(usj, nara, 'flight')).not.toContain('travelmode')
    expect(directionsUrl(usj, nara)).not.toContain('travelmode')
  })
})

describe('travelMode', () => {
  it('計程車用開車路線', () => expect(travelMode('taxi')).toBe('driving'))
  it('地鐵、公車、渡輪都是大眾運輸', () => {
    expect(travelMode('subway')).toBe('transit')
    expect(travelMode('bus')).toBe('transit')
    expect(travelMode('ferry')).toBe('transit')
  })
})
