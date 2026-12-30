# 📊 Investment Tracker

Web app **HP-friendly** buat pantau portofolio investasi, terhubung ke Google Sheets via
Google Apps Script (backend: API + auto-fetch harga + scraper email).

Arsitektur 3 lapis:

```
📱 Web App (GitHub Pages)  ←→  🧠 Apps Script (API + auto-fetch + scraper)  ←→  📧 Gmail
```

- **Transaction Log** = sumber kebenaran (source of truth). Portofolio & History **dihitung otomatis**.
- Nggak perlu input saldo manual — cukup input transaksi (auto dari email / manual di web app).

---

## 📁 Struktur Proyek

```
investment-tracker/
├── README.md
├── REQUIREMENTS.md          # semua keputusan & data model (source of truth)
├── backend/
│   └── Code.gs              # Apps Script: API + price fetch + scrapers
└── frontend/
    ├── index.html
    ├── styles.css
    └── app.js
```

---

## ✨ Fitur

| Fitur | Keterangan |
|-------|-----------|
| 📱 Mobile-friendly | Responsive, dark theme |
| 🌐 **Toggle mata uang GLOBAL** 🇮🇩 IDR ↔ 🇺🇸 USD | Satu toggle untuk seluruh tampilan |
| ⚡ Kurs **AUTO LIVE** | Dari Google Finance, update tiap dibuka |
| 📈 Grafik: **1D, 3D, 7D, 1M, 3M, 6M, 1Y, 3Y, 5Y, YTD, ALL** | Range waktu |
| 👀 Watchlist harga live | IDX + US/crypto + Gold |
| 🥧 Asset Position (allocation %) | Grup: Banks, US, Crypto, Gold, IDX |
| 🎯 Donut chart | Top 2 aset |
| ✍️ Form input transaksi MANUAL | Tetap ada (jaga-jaga scraper belum nyapa) |
| 📅 History harian | Riwayat total aset per hari |

---

## 🚀 Deployment

### 1️⃣ Backend (Google Apps Script)

1. Buka [script.google.com](https://script.google.com) → **New project**.
2. Hapus kode default, paste isi **`backend/Code.gs`**.
3. Ganti `SPREADSHEET_ID` dengan **ID spreadsheet-mu** (dari URL sheet):
   ```
   https://docs.google.com/spreadsheets/d/<ID_SPREADSHEET_KAMU>/edit#gid=0
   ```
4. **Deploy** → *Test deployments* → *Set up deployment* →
   - Run as: **Me**
   - Execute as: **Me**
   - Access: **Anyone** (penting buat web app bisa akses)
5. Klik **Deploy** → salin URL-nya, misal:
   ```
   https://abc123.script.google.com/macros/exec
   ```

### 2️⃣ Frontend (GitHub Pages)

1. Buat repo GitHub baru, push folder ini ke sana.
2. **Settings → Pages → Source: main branch** → Save.
3. Tunggu sampai online (misal `https://username.github.io/investment-tracker`).

### 3️⃣ Koneksikan (2 cara)

**Cara A — Query param (paling mudah, tanpa edit kode):**
Buka halaman web app lalu tambahkan `?apiUrl=<URL_DEPLOYMENT>`, contoh:
```
https://username.github.io/investment-tracker/?apiUrl=https://abc123.script.google.com/macros/exec
```

**Cara B — Edit `frontend/app.js`:**
Ganti baris `var API_URL = 'GANTI_URL_DEPLOYMENT_ANDA';` dengan URL-mu.

---

## 🔒 Keamanan (mode PRIVATE — opsional)

Agar **hanya kamu** yang bisa lihat datanya (orang yang nemuin link cuma lihat aplikasi kosong):

1. Di Apps Script, buka **Properties** (⋮ → **Properties**) → **Script properties**.
2. Tambah **key** `API_SECRET`, isi dengan **kata sandi rahasia** (misal kode acak panjang).
3. Di `frontend/app.js`, isi:
   ```js
   var SECRET = 'KATASANDISAMA_SAMA_DI_KEPERTAMA';
   ```
4. Deploy ulang. Sekarang tanpa `secret` yang sama → data balik **kosong**.

> Catatan: link-nya tetap **publik** (GitHub Pages gratis = hosting publik). Tapi **datanya** yang terlindungi — link publik ≠ data publik. 🔗

### 🛡️ Checklist keamanan
- [ ] Kata sandi (`API_SECRET` & `SECRET`) disimpan di tempat aman, **jangan** ditulis di README publik.
- [ ] Repo GitHub dibuat **Private**.
- [ ] Nggak pernah share `secret` ke siapa pun.

---

## 🧠 Data Model (di Google Sheets)

3 sheet otomatis dibuat oleh `initSheets()`:

### `Assets` (master)
| Kolom | Contoh |
|-------|--------|
| symbol | `IDX:BMRI`, `NVDA`, `BTC-USD` |
| name | Bank Mandiri, NVIDIA, Bitcoin |
| broker | Stockbit / Pluang / Binance |
| type | IDX / US-STOCK / ETF / CRYPTO / GOLD |
| category | Banks / US / Crypto / Gold (grup allocation) |
| gfSymbol | `idx:bMRI`, `nvda`, `btc-usd` (prefix Google Finance) |
| currency | IDR / USD |

### `Transactions` (source of truth)
| Kolom | Contoh |
|-------|--------|
| date | 2026-12-30 |
| broker | Stockbit |
| type | BUY / SELL / DIVIDEND |
| asset | IDX:BMRI |
| qty | 100 |
| price | 4040 |
| value | 404000 |
| note | opsional |

### `History` (auto-computed)
| Kolom | Contoh |
|-------|--------|
| date | 2026-12-30 |
| totalValue | 12345678 |

> Nilai **dinormalisasi ke IDR (base)** di backend, jadi toggle IDR/USD konsisten.

---

## 🔌 Harga (Google Finance)

- IDX: prefix `idx:` → `idx:bMRI`, `idx:adRO`, …
- US saham & ETF: symbol biasa → `nvda`, `qqq`
- Crypto: pair → `btc-usd`, `eth-usd`
- Gold: `xau-usd`

> ⚠️ **VERIFY** setiap `gfSymbol` di Google Finance sebelum deploy (terutama IDX & gold).

---

## 📧 Scraper Per-Broker

| Broker | Status | Catatan |
|--------|--------|---------|
| ✅ Stockbit | **Aktif** | IDX, PDF text-based, per-baris, harga ×1000 |
| ✅ Pluang | **Aktif** | US saham/ETF, format konsisten, **fraksional**, USD |
| ⏳ Binance | Deferred | Parser dibuat terpisah (tanpa ngganggu web app) |
| ⏳ Tring | Deferred | Parser dibuat terpisah |

Data email broker di-**forward** ke Gmail terkoneksi Apps Script → scraper parse PDF →
tambah ke Transaction Log → Holdings & History auto-update.

---

## 🔒 Catatan Keamanan

- Deployment Apps Script akses **Anyone** (wajib buat web app). Ini risiko: siapa pun bisa panggil API.
- Untuk produksi, pertimbangkan **authorization token** (GET parameter secret) atau **Access: Web app** + CORS.
- Harga di-fetch via Google Finance/Yahoo dari server (Apps Script) — lebih aman dari fetch langsung di browser.

---

## 🗺️ API Endpoints

| Action | Deskripsi |
|--------|-----------|
| `?action=portfolio` | invested / equity / P&L / rates / allocation / top2 / watchlist |
| `?action=history` | [{date, total}] harian (IDR base) |
| `?action=assets` | master asset list |
| `?action=watchlist` | harga live tiap aset |
| `?action=add` | `POST` transaksi manual (broker, type, asset, qty, price, value) |

---

## 📝 Checklist Sebelum Deploy

- [ ] Isi `SPREADSHEET_ID` di `backend/Code.gs`
- [ ] Ganti `gfSymbol` IDX & gold, sudah diverifikasi di Google Finance
- [ ] Deploy Apps Script → salin URL
- [ ] Push ke GitHub → enable Pages
- [ ] Buka web app + tambahkan `?apiUrl=...` (atau edit `app.js`)
- [ ] Kirim contoh email Binance & Tring buat buat parser-nya
