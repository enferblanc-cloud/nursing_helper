# 社區護理小幫手（測試版）

點選就能產生英文家訪護理紀錄，並提供清洗液、內層和外層敷料建議。

> 敷料建議還沒有經過護理人員審核，不能當作照護依據。請勿輸入任何病人資料。

填寫的內容只留在使用者自己的瀏覽器，不會上傳。網站也設定了不讓搜尋引擎收錄，但拿到網址的人都能打開。

## 第一次準備（Windows）

1. 安裝 [Node.js LTS](https://nodejs.org/)（22.19 以上）和 [Git for Windows](https://git-scm.com/downloads/win)。
2. 安裝 Claude Code。可以用[桌面版](https://code.claude.com/docs/en/desktop-quickstart)，或打開 PowerShell 貼上：

   ```powershell
   irm https://claude.ai/install.ps1 | iex
   ```

3. 把這個資料夾解壓縮到固定位置，例如「文件」。

## 1. 用 Claude Code 打開

在這個資料夾裡按右鍵，選「在終端機中開啟」，輸入：

```powershell
npm.cmd install
claude
```

Claude Code 會自動讀 `CLAUDE.md`，知道這個專案的規則。想先在自己電腦上看，就跟它說「幫我在本機執行」，或輸入 `npm.cmd run dev`，再打開 http://localhost:8787 。

## 2. GitHub

程式放在 https://github.com/enferblanc-cloud/nursing_helper ，分支是 `main`。這個 repository 是公開的，不要放進病人資料，也不要寫出真實的工作地點、服務或機構名稱。

在新的電腦上，先跟 Claude Code 說「幫我 clone 這個 repository」，再開始修改。

## 3. 放上 Cloudflare

1. 登入 [Cloudflare](https://dash.cloudflare.com/)，打開 **Workers & Pages**，按 **Create application**，選 **GitHub**。
2. 授權後選 `nursing_helper` 這個 repository。
3. 確認設定：
   - Worker 名稱：`nurse-note-helper`（要和 `wrangler.jsonc` 裡的 `name` 一樣，不然會失敗）
   - Build command：留空
   - Deploy command：`npx wrangler deploy`
4. 按 **Save and Deploy**。完成後網址會是 `https://nurse-note-helper.你的帳號子網域.workers.dev`。

之後只要把修改推送到 GitHub 的 `main`，Cloudflare 就會自動更新網站。

不想連 GitHub 也可以：輸入 `npx.cmd wrangler login` 登入，再輸入 `npm.cmd run deploy`。

## 平常修改

用中文跟 Claude Code 說要改什麼，例如「PLAN 加一個選項……」。改完請它執行測試，再推送到 GitHub。

| 指令 | 用途 |
| --- | --- |
| `npm.cmd run dev` | 在自己電腦上看 |
| `npm.cmd test` | 檢查敷料規則的所有組合 |
| `npm.cmd run test:ui` | 用瀏覽器檢查畫面、複製和儲存（第一次先執行 `npx.cmd playwright install chromium`） |

## 想把網站關掉

在 Cloudflare 打開這個 Worker，到 **Settings** 把 `workers.dev` 網址停用，或直接刪除 Worker。

字型使用 Red Hat Display、Red Hat Text 和 Noto Sans TC，授權（SIL Open Font License）放在 `public/fonts/`。
