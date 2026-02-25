# Supabase 部署指南

## 📋 概述

本指南將幫助你完成以下設定：
1. 建立 Supabase 專案
2. 設定資料庫和 Storage
3. 配置本地環境
4. 部署到 Vercel（推薦）

---

## 🚀 步驟 1：建立 Supabase 專案

### 1.1 註冊/登入 Supabase

1. 前往 [https://supabase.com](https://supabase.com)
2. 點擊「Start your project」或「Sign In」
3. 使用 GitHub 帳號登入（推薦）或 Email 註冊

### 1.2 建立新專案

1. 點擊「New Project」
2. 填寫以下資訊：
   - **Organization**: 選擇或建立組織
   - **Project name**: `glp1-face-track`（或自訂名稱）
   - **Database password**: 設定一個安全的密碼（**請保存此密碼**）
   - **Region**: 選擇 `Southeast Asia (Singapore)` - 離台灣最近
3. 點擊「Create new project」
4. 等待約 2 分鐘讓專案建立完成

---

## 🗄️ 步驟 2：設定資料庫

### 2.1 執行 SQL 腳本

1. 在 Supabase Dashboard 左側選單，點擊 **SQL Editor**
2. 點擊「New query」
3. 將 `supabase/setup.sql` 的內容複製貼上
4. 點擊「Run」執行

你應該會看到「Success. No rows returned」的訊息。

### 2.2 驗證資料表已建立

1. 左側選單點擊 **Table Editor**
2. 確認看到以下資料表：
   - `measurements`
   - `weight_records`

---

## 📁 步驟 3：設定 Storage

### 3.1 建立 Storage Bucket

1. 左側選單點擊 **Storage**
2. 如果看到 `measurements` bucket，表示 SQL 腳本已自動建立
3. 如果沒有，手動建立：
   - 點擊「New bucket」
   - Name: `measurements`
   - 勾選「Public bucket」
   - 點擊「Create bucket」

---

## 🔑 步驟 4：取得 API 金鑰

1. 左側選單點擊 **Settings**（齒輪圖示）
2. 點擊 **API**
3. 複製以下兩個值：

```
Project URL: https://xxxxxxxxxxxxx.supabase.co
anon public: eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
```

---

## ⚙️ 步驟 5：配置本地環境

### 5.1 編輯 .env 檔案

開啟專案根目錄的 `.env` 檔案，填入你的 Supabase 資訊：

```env
SUPABASE_URL=https://你的專案id.supabase.co
SUPABASE_ANON_KEY=你的anon-key
```

### 5.2 生成配置檔案

```bash
npm run build:config
```

這會生成 `supabase/config.js` 檔案。

### 5.3 本地測試

```bash
npm run dev
npm run test:compute-backends
npm run test:pose-correction
npm run test:predeploy-check
```

開啟瀏覽器訪問 `http://localhost:3000`

`test:compute-backends` 會一次執行後端計算相關測試（CPU / WebGPU 偵測、初始化與執行期 fallback、觀測指標、metric shadow compare、metrics version v3 相容性）。

---

## 🌐 步驟 6：部署到 Vercel（推薦）

### 6.1 Push 到 GitHub

```bash
git add .
git commit -m "Add Supabase configuration"
git push origin main
```

### 6.2 連接 Vercel

1. 前往 [https://vercel.com](https://vercel.com)
2. 使用 GitHub 帳號登入
3. 點擊「Add New Project」
4. 選擇你的 GitHub repository
5. 點擊「Import」

### 6.3 設定環境變數

在 Vercel 專案設定頁面：

1. 展開「Environment Variables」區塊
2. 新增以下變數：

| Name | Value |
|------|-------|
| `SUPABASE_URL` | `https://你的專案id.supabase.co` |
| `SUPABASE_ANON_KEY` | `你的anon-key` |

3. 點擊「Deploy」

### 6.4 修改 Vercel Build 設定

由於需要在部署時生成 config.js，需要修改 Build Command：

1. 進入專案 Settings → General
2. Build Command 改為: `npm run build`
3. `npm run build` 會先執行 `npm run predeploy:check`，若 `SUPABASE_ANON_KEY` 被截斷或格式錯誤會直接中止部署

### 6.5 WebGPU 漸進式加速說明（部署後行為）

- 若設定為 `webgpu`，系統會先嘗試 WebGPU；不可用或初始化失敗時自動降級到 `cpu`
- 執行期間若 WebGPU 計算失敗，會自動切換到 `cpu` 繼續運作
- UI 會顯示觀測指標：目前 backend 與 fallback 次數
- 量測資料維持 `metrics.version = 3`（相容性基線 v3）

---

## ✅ 完成！

部署完成後，你會獲得一個 `.vercel.app` 網址，例如：
`https://glp1-face-track.vercel.app`

---

## 🔒 安全性提醒

- ✅ `anon key` 是公開的，可以安全地放在前端
- ❌ `service_role key` 是私密的，**絕對不要**放在前端或 Git
- ✅ RLS (Row Level Security) 已啟用，用戶只能存取自己的資料

---

## 🆘 常見問題

### Q: 登入時出現錯誤？
A: 檢查 Supabase Dashboard > Authentication > Providers，確認 Email 已啟用

### Q: 圖片上傳失敗？
A: 檢查 Storage bucket 的 RLS policies 是否正確設定

### Q: 資料無法同步？
A: 確認 `.env` 檔案中的 URL 和 Key 正確無誤

---

## 📊 免費額度

| 項目 | 額度 |
|------|------|
| 資料庫 | 500 MB |
| 檔案儲存 | 1 GB |
| 頻寬 | 5 GB/月 |
| 並發連線 | 50 |

對於個人使用或小型公開服務通常足夠。
