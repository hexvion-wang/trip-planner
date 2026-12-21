# trip-planner

多人共編的旅遊行程網頁：每天的行程、每晚住宿、每段交通方式，以及 Google 地圖導航連結；另外有航班、分帳記帳、行李待辦、攻略和購物清單。手機優先，可以「加入主畫面」當 App 用，離線也能看最後一次讀到的行程。

> 這個 repo 只有程式碼。行程、住宿、記帳等資料都存在需要登入的 Supabase 資料庫，不會出現在這裡。

## 技術

Vite、React、TypeScript、PWA、Supabase（Postgres＋RLS＋Realtime），部署在 GitHub Pages。

## 本機開發

```bash
npm install
cp .env.example .env.local   # 填入 Supabase 專案網址和 anon key
npm run dev                  # 只綁 127.0.0.1
npm test                     # 單元測試，加上用 PGlite 跑的資料庫權限（RLS）測試
```

## 第一次設定

1. 在 Supabase 建立專案，到 SQL Editor **依序**貼上 `supabase/migrations/` 裡的每個檔案（001、002…）各執行一次。
2. Authentication → Sign In / Providers：關閉「Allow new users to sign up」，只用後台的「Invite user」邀請成員。
3. 在 GitHub repo 的 Settings → Secrets and variables → Actions → **Variables** 加上 `VITE_SUPABASE_URL`、`VITE_SUPABASE_ANON_KEY`（公開值，不是 Secrets）。
4. Settings → Pages → Source 選 GitHub Actions。
5. Supabase 的 Authentication → URL Configuration：**Site URL** 填網站網址（例如 `https://<帳號>.github.io/trip-planner/`），Redirect URLs 也加上同一個網址。邀請信和重設密碼信的連結會回到這裡，網站會請對方設定密碼。

**絕對不要**把 service_role / secret key 放進網頁或這個 repo；程式偵測到會直接拒絕啟動。

## 不要存進來的資料

訂房／訂票編號、取票序號、護照號碼、信用卡資訊、真實姓名（成員一律用暱稱）。匯入 JSON 時看到疑似這類內容會提醒。

## 匯入行程的 JSON 格式

```json
{
  "format": "trip-planner/v1",
  "stops": [
    { "day": "2027-02-11", "time": "08:30", "name": "日本環球影城", "stayMinutes": 600, "category": "spot",
      "lat": 34.6654, "lng": 135.4323,
      "transport": { "mode": "train", "minutes": 25, "fare": 190, "currency": "JPY", "note": "從前一站怎麼過來" } }
  ],
  "stays": [
    { "name": "飯店名稱", "address": "地址", "checkIn": "2027-02-10", "checkInTime": "15:00", "checkOut": "2027-02-14" }
  ],
  "places": [
    { "name": "黑門市場", "category": "food", "region": "大阪", "hours": "…", "price": "…", "url": "https://…" }
  ]
}
```

`transport.mode`：`walk`、`train`、`subway`、`bus`、`taxi`、`car`、`flight`、`ferry`、`other`。同一天的站依照陣列順序排列。
