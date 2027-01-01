// 行程小卡旁邊的代表照：依地點名稱對應到 public/photos 裡的小圖（240px WebP，約 10～20 KB）。
// 照片都來自 Wikimedia Commons 的自由授權作品，裁成正方形；授權要求標示作者，畫面最下面會列出來。
export interface StopPhoto {
  file: string
  by: string
  license: string
  source: string
  /** 不是那家店本身，只是同類的示意照；照片來源會標「示意」 */
  sample?: boolean
}

const commons = (file: string, by: string, license: string, page: string): StopPhoto =>
  ({ file, by, license, source: `https://commons.wikimedia.org/wiki/File:${page}` })

const sample = (p: StopPhoto): StopPhoto => ({ ...p, sample: true })

const PHOTOS: Record<string, StopPhoto> = {
  '関西国際空港': commons('kix.webp', 'Wpcpey', 'CC BY 3.0', 'Kansai_International_Airport_Terminal_1_Interior1_2014.jpg'),
  '黒門市場': commons('kuromon.webp', 'Mc681', 'CC BY-SA 4.0', 'Kuromon-ichiba_in_201408.JPG'),
  '心斎橋筋商店街': commons('shinsaibashi.webp', 'Terence Ong', 'CC BY 2.5', 'Shinsaibashi_2.JPG'),
  '道頓堀 グリコサイン': commons('dotonbori.webp', 'Tokumeigakarinoaoshima', 'CC0', 'Glico_sign_at_night,_24th_October_2014_(5).JPG'),
  '大阪城天守閣': commons('osaka-castle.webp', 'DXR', 'CC BY-SA 4.0', 'Osaka_Castle,_Keep_tower,_South_view_20190415_1.jpg'),
  '大阪城公園 梅林': commons('ume-grove.webp', 'Mc681', 'CC BY-SA 4.0', 'Plum_Grove_in_Osaka_Castle_Park_in_201503_006.JPG'),
  '天神橋筋商店街': commons('tenjinbashi.webp', 'DVMG', 'CC BY 3.0', 'Tenjinbashisuji_shopping_street_-_panoramio_(25).jpg'),
  '大阪駅': commons('osaka-station.webp', 'Kirakirameister', 'CC BY-SA 3.0', 'Osaka_Station_City.JPG'),
  '梅田スカイビル 空中庭園展望台': commons('umeda-sky.webp', 'Martin Falbisoner', 'CC BY-SA 4.0', 'Umeda_Sky_Building,_Osaka,_November_2016_-01.jpg'),
  'ユニバーサル・スタジオ・ジャパン': commons('usj.webp', 'Rebirth10', 'CC0', 'Universal_Studios_Japan_2019,08.jpg'),
  '南海なんば駅': commons('nankai-namba.webp', 'AgainErick', 'CC BY-SA 4.0', 'Nankai_8007_-_Nankai_8000_series_-_at_Namba_station_NK01.jpg'),
  '難波八阪神社': commons('namba-yasaka.webp', 'Thomas Housieaux', 'CC BY 4.0', 'Namba_Yasaka-Jinja.png'),
  'なんばパークス': commons('namba-parks.webp', '663highland', 'CC BY 2.5', '150328_Namba_Parks_Osaka_Japan01bs3.jpg'),
  奈良公園: commons('nara-park.webp', 'uniquex', 'CC BY-SA 3.0', 'A_deer_at_Nara_Park,_Japan.jpeg'),
  '東大寺 大仏殿': commons('todaiji.webp', 'ONO Masanobu', 'CC0', 'Todai-ji_Daibutsuden_front_view_in_2011.jpg'),
  水谷茶屋: commons('mizuya-chaya.webp', '663highland', 'CC BY 2.5', 'Nara_Mizutani-tyaya01ds3872.jpg'),
  春日大社: commons('kasuga-taisha.webp', 'Tetiana Stepanets', 'CC BY-SA 4.0', 'Hanging_bronze_lanterns_at_Kasuga-taisha_-_July_2025.jpg'),
  東向商店街: commons('higashimuki.webp', 'Cun Cun', 'CC BY-SA 4.0', 'Higashimuki-Nara-June_2019.jpg'),
  '東大寺 二月堂': commons('nigatsudo.webp', 'Kansaikiwi', 'CC BY-SA 3.0', 'Omizutori.jpg'),
  中谷堂: commons('nakatanido.webp', 'marufish', 'CC BY-SA 2.0', 'Sanjodori_Nakatanido.jpg'),
  '天極堂 奈良本店': commons('kuzukiri.webp', 'hirotomo', 'CC BY-SA 2.0', 'Kudzu-kiri_by_hirotomo_in_Nara.jpg'),
  '志津香 公園店': sample(commons('kamameshi.webp', '妖精書士', 'CC0', 'Gomoku_kamameshi_(Kamameshi-Haru).jpg')),
  春日荷茶屋: sample(commons('kayu.webp', 'KarlDubost', 'CC BY-SA 3.0', 'Nanakusa_kayu.jpg')),
  'ROKUMEI COFFEE CO. NARA': sample(commons('croissant.webp', 'Shixart1985', 'CC BY 2.0', 'Coffee,_croissants,_and_jam_on_a_plate_with_cookies_on_a_table_during_breakfast_time_in_a_cozy_setting.jpg')),
  'aka tombo coffee': sample(commons('flat-white.webp', 'Finbar Concaig', 'CC BY-SA 4.0', 'Flatwhite_(cropped).jpg')),
  '北極星 心斎橋本店': commons('hokkyokusei.webp', 'POHAN', 'CC BY 2.0', 'Chicken_omurice_lunch_set_by_POHAN_in_Osaka.jpg'),
  '大鳥大社': commons('otori-taisha.webp', 'Iflwlou', 'CC BY-SA 4.0', 'Ōtori_taisha_(2024)_03.jpg'),
  '伏見稻荷大社': commons('fushimi-inari.webp', 'Luka Peternel', 'CC BY-SA 4.0', 'Fushimi-Inari-Shrine-Senbon-Torii-2018-Luka-Peternel.jpg'),
  '清水寺+週邊景點（+八阪神社）': commons('kiyomizu.webp', 'Oilstreet', 'CC BY 2.5', 'Kiyomizu-dera_in_Kyoto-r.jpg'),
  '福太郎 本店': sample(commons('okonomiyaki.webp', 'Cheng-en Cheng', 'CC BY-SA 2.0', '2019-11-15_Okonomiyaki_at_Namba.jpg')),
  '鮮魚 魚豊': sample(commons('unadon.webp', 'Toshihiro Gamo', 'CC BY 2.0', 'Eel_bowl,_bowl_of_eel_and_rice;_2013.jpg')),
  'MooKEN': sample(commons('cream-puff.webp', 'Hykw-a4', 'CC BY-SA 3.0', 'Shu-cream.jpg')),
  'GOKAGO': sample(commons('matcha-latte.webp', 'Irvan Ary Maulana', 'CC BY-SA 4.0', 'Matcha_tea_latte_with_rosetta_latte_art.jpg')),
  '鶏Soba 座銀': sample(commons('paitan-ramen.webp', 'Totti', 'CC BY-SA 4.0', 'Santoka_ramen.jpg')),
  'Ramen New York New York': sample(commons('shoyu-ramen.webp', 'Quercus acuta', 'CC BY-SA 4.0', 'Shoyu_Ramen（Tokyo_Ramen）_-_01.jpg')),
  'ルイズ N.Y. ピザパーラー': sample(commons('pizza.webp', 'Lizard10979', 'CC BY 2.0', 'NewYorkSlices.jpg')),
  'LiLo Coffee Roasters': sample(commons('latte-art.webp', 'Takeaway', 'CC BY-SA 3.0', 'Latte_at_Doppio_Ristretto_Chiang_Mai_01.jpg')),
  'カタパン屋 亀井商店': sample(commons('mugi-senbei.webp', 'くろふね', 'CC BY 4.0', '麦せんべい（太陽堂）20251230-P1077982.jpg')),
  '貝だし麺きた田': sample(commons('clam-ramen.webp', 'Qwert1234', 'CC BY-SA 4.0', 'Freshwater_clam_Ramen.JPG')),
  'GION GOZU 四条店': sample(commons('purin.webp', 'Clairenguyen23', 'CC BY-SA 4.0', 'Japanese_Caramel_Custard_Pudding,_Purin,_Flan.jpg')),
}

/** 不是那個地點本身，只是同類的示意照 */
const SUSHI = sample(commons('sushi.webp', 'EverJean from Kyoto', 'CC BY 2.0', 'Conveyor_belt_sushi_by_EverJean_in_Kyoto.jpg'))
/** 住宿一律用同一張示意照：這個檔案在公開 repo 裡，不要寫出實際住哪裡 */
export const STAY_PHOTO = commons('room.webp', 'Christian Kloeppel', 'CC BY 2.0', 'Al_Bustan_Rotana_room.jpg')

/** 這一站的代表照；沒有就回傳 null，小卡照原本的樣子顯示 */
export function photoFor(name: string, category?: string | null): StopPhoto | null {
  const key = name.trim()
  if (category === 'stay') return STAY_PHOTO
  if (Object.hasOwn(PHOTOS, key)) return PHOTOS[key]
  if (/寿司|壽司/.test(key)) return SUSHI
  return null
}

export const photoUrl = (p: StopPhoto) => `${import.meta.env.BASE_URL}photos/${p.file}`
