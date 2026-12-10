# Dashboard IT — Agent Guide

## Quick start

```bash
# Install everything
npm run install:all

# Start backend (port 3001) + frontend dev server (port 3000)
npm run start:backend   # or: cd backend && node server.js
npm run start:frontend  # or: cd frontend && npm start

# Build frontend for production
npm run build:frontend  # or: cd frontend && npm run build
```

Frontend dev server proxies `/api/*` and WebSocket to `localhost:3001` via CRA's `"proxy"` field.

## Architecture

| Layer | Dir | Entry | Port |
|-------|-----|-------|------|
| Backend | `backend/` | `server.js` (monolith) | 3001 |
| Frontend | `frontend/` | `src/index.js` → `App.js` | 3000 (CRA) |

- **Database:** SQLite via `sql.js` at `backend/noc.db` — no migrations, no ORM. Schema is created on startup if missing.
- **Real-time:** WebSocket (native `ws`) on the same HTTP server. HTTP polling fallback (hosts 5s, system 5s, bandwidth 1s).
- **Auth:** Single-admin. Password default `admin` (env `ADMIN_PASSWORD`), token via `crypto.randomBytes(32)` di memory-map `authTokens`, TTL 24 jam. `requireAuth` melindungi semua `/api/*` kecuali `/api/auth/login`. Token bisa lewat header `Authorization: Bearer` atau query `?token=` (untuk `<img>` snapshot / HLS). WebSocket pakai `?token=` di URL query.
- **Telegram bot:** Notifikasi DOWN/RECOVERED (host/CCTV/UniFi/Ruijie) + perintah 2 arah via long polling `getUpdates` (tanpa webhook). Config di tabel `telegram_settings` (id=1), endpoint `GET/PUT /api/notifications/telegram/settings` + `POST .../test`. Perintah: `/cctv`, `/cctv <id|nama>` (kirim snapshot via `captureCameraSnapshot()`), `/procurement`, `/project`, `/project_add <judul>`, `/order_add`, `/ping <ip>`, `/status`, `/stats`, `/report`, `/backup`, `/restart`, `/cancel`, `/help`. Polling dimulai saat boot jika `enabled`, auto-restart saat settings diubah, stop jika token invalid. Hanya merespons `chat_id` terdaftar. **Inline keyboard** (`TG_KEYBOARD_MAIN` + `procurementKeyboard()`/`orderActionKeyboard()`/`cctvKeyboard()`) diproses di `handleTelegramCallback` (callback `callback_query`); tombol menjalankan handler yang sama seperti perintah `/`. Pesan `/start`/`/help` & `⚙️ Bantuan` di-`pin` via `telegramPinMessage` supaya menu selalu tampil di atas. **Tambah order** (`/order_add` atau tombol) = guided 2-langkah via state `telegramOrderState` (Map per `chat_id`: `waiting_pr` → `waiting_item`), timeout 10 menit, `/cancel` membatalkan; hasil `INSERT INTO it_orders` + broadcast `order_added`. **Project tick**: `/project` render tombol ✅ per item project (callback `prj:<id>`), logika toggle sama dengan endpoint REST, pesan di-update in-place via `telegramEditMessageText` (mencegah tombol basi). Checklist periode (harian/mingguan/bulanan/tahunan) **tidak** ditampilkan di Telegram. **Backup DB**: `runDailyBackup()` gzip snapshot `noc.db` (`createBackupFile()`) → simpan `backend/backup_database/noc-backup-YYYY-MM-DD.db.gz` (folder dibuat bila belum ada) + kirim `telegramSendDocument` ke chat terdaftar, retensi 7 hari (`BACKUP_RETENTION_DAYS` — file berusia >7 hari dihapus), jadwal 02:00. Menu **Backup DB** di web (`BackupPage`, tab `backup`) memakai API `POST /api/backup/run` (manual, nama pakai jam), `GET /api/backup/list`, `GET /api/backup/download/:file`, `DELETE /api/backup/:file`. **Daily report**: `buildDailyReport()` (host/CCTV/order/project/sistem — tanpa checklist periode) via `/report` atau jadwal 07:00. Scheduler gabungan `startDailyJobs()` (setInterval 60s, flag `lastBackupDate`/`lastReportDate`). **Restart server** via `/restart`: `restartServer()` spawn proses baru (`node -e` dengan `setTimeout` 2.5s lalu `require(server.js)`, `detached` + `unref`) lalu `process.exit(0)` — cegah race EADDRINUSE; hanya dari chat_id terdaftar.
- **Language:** Indonesian (UI labels, SOP docs, checklist items, error messages, comments).
- **UI:** TailwindCSS (loaded via CDN in `public/index.html` — no build-time purging) + custom dark theme in `index.css`.

## Project conventions

- **No tests, no linter, no formatter, no typecheck** configured. Verify with `node --check server.js` and `npm run build` (frontend).
- **Backend is a single file.** Do not split `server.js` without explicit request.
- **Frontend uses JSX** across all components (CRA default). Some older pages use `React.createElement` — don't follow that pattern for new code.
- **No JS framework routing** — `activePage` state in `App.js` switches between page components.
- **No env file** — backend uses `PORT` env var (default 3001) and `ADMIN_PASSWORD`; frontend uses `REACT_APP_API_URL` in production.
- **Axios calls** go through the interceptor in `src/context/AuthContext.js` (auto-adds token). For `<img>`/HLS use `authUrl(path)` from `src/api.js` to append `?token=`.
- **Market List IT:** `initProcurementTable()` in `server.js`; CRUD `/api/orders`, `/api/assets`, `POST /api/orders/:id/arrive` (auto-create asset per qty).
- **Hide tab:** preferensi tampil/sembunyi tab disimpan di `localStorage` (key `dashboard_it_hidden_tabs`, daftar id yang di-hide), dikelola via `SettingsModal` (ikon gear). `ALL_TABS` di `src/utils/tabs.js`; tab Dashboard selalu tampil. Jika halaman aktif di-hide, `App.js` otomatis pindah ke dashboard.
- **Dashboard:** System & Bandwidth panel (datanya tetap di-poll di `App.js`) dirender di bagian bawah `DashboardPage` (section "Monitoring Server"); halaman Host Connection hanya berisi NotificationBanner, SummaryCards, MonitoringTable, ChartsPanel.
- **Restart perangkat:** tombol Restart di halaman UniFi/Ruijie (`POST /api/unifi/reboot`, `/api/ruijie/reboot`) dengan `ConfirmModal`; event `RESTART` tercatat di history.

## Notable quirks

- **HLS streaming** for CCTV requires `ffmpeg` on the system PATH (invoked as subprocess).
- **UniFi / Ruijie integrations** communicate over HTTPS with `rejectUnauthorized: false`.
- **Topology Map & Mikrotik sudah dihapus** — jangan buat ulang endpoint/komponen terkait.
- **Backup files present** (`backend/server - Copy.js`, `backend/noc.db (2).bak`) — avoid editing them; work with the live files.
- **Data retention:** `monitoring_logs` 14 days (was 90 — table is ~90% of DB size; old detail kept in `backend/backups/monitoring_logs_archive_*.sql.gz`), `status_events` 90 days, bandwidth/system/speedtest 30 days. `cleanupLogs()` runs daily and `VACUUM`s when `freelist_count > 1000`.
- **DB writes are crash-safe:** `writeDB()` writes `noc.db.tmp` then `renameSync` (atomic). Business data uses `saveDB()` (immediate); high-volume `monitoring_logs` inserts use `dbRun(..., { defer: true })` → `saveDBDeferred()` coalesces disk writes to max 1×/20s. `flushAndExit()` on `SIGINT`/`SIGTERM`/`exit` flushes pending writes.
- **Telegram calls:** always `family: 4` (host IPv6 ULA is unroutable) and wrapped in `withTelegramRetry()` (3 attempts, backoff `1500*(i+1)`, transient errors only).
- **Dev runtime:** backend lama mungkin masih jalan di port 3001/3002 → uji backend baru pakai `PORT` lain yang bebas (cek `Get-NetTCPConnection` bila perlu). **Jangan jalankan 2 instance backend di port yang sama** — akan `EADDRINUSE`. Kalau user mengelola backend sendiri, agent tidak boleh spawn instance kedua di port 3002.

## Knowledge Graph

Project ini sudah di-index oleh **graphify** (v0.9.46). Output ada di `graphify-out/`:
- `GRAPH_REPORT.md` — overview arsitektur + 23 komunitas kode
- `graph.json` — data graph (413 nodes, 779 edges)
- `graph.html` — visualisasi interaktif (buka di browser)
- `.graphify_analysis.json` — metadata analisis

Saat ada pertanyaan arsitektur / dependensi / struktur code, baca `GRAPH_REPORT.md` dulu untuk context cepat.
