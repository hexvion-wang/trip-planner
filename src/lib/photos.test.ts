import { describe, expect, it } from 'vitest'
import { photoFor, STAY_PHOTO } from './photos'
import source from './photos.ts?raw'

describe('行程小卡的照片', () => {
  it('用地點名稱對應，前後空白不影響', () => {
    expect(photoFor(' 奈良公園 ')?.file).toBe('nara-park.webp')
    expect(photoFor('沒有照片的地方')).toBeNull()
    expect(photoFor('toString')).toBeNull()
  })
  it('壽司店和住宿用示意照', () => {
    expect(photoFor('某某回転寿司')?.file).toBe('sushi.webp')
    expect(photoFor('任何住處', 'stay')).toBe(STAY_PHOTO)
  })
  it('店家：有本店照片的不標示意，用同類餐點的要標', () => {
    expect(photoFor('中谷堂')?.sample).toBeUndefined()
    expect(photoFor('志津香 公園店')).toMatchObject({ file: 'kamameshi.webp', sample: true })
  })
  it('程式裡寫的檔案都存在，也沒有多餘的檔案', () => {
    const used = [...new Set(source.match(/[a-z-]+\.webp/g))].sort()
    const files = Object.keys(import.meta.glob('/public/photos/*.webp')).map((p) => p.split('/').pop()).sort()
    expect(files).toEqual(used)
  })
})
