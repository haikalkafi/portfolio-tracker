# 📊 Investment Tracker — Requirements & Decisions

> Dokumentasi semua keputusan & requirement proyek. Source of truth buat codingan.

---

## 🎯 Tujuan Utama
Web app (HP-friendly) buat pantau portofolio investasi, terhubung ke Google Sheets via
Google Apps Script (backend: API + auto-fetch harga + scraper email).

---

## 🏗️ Arsitektur
```
📱 Web App (GitHub Pages)  ←→  🧠 Apps Script (API + auto-fetch + scraper)  ←→  📧 Gmail
        ↑                                                              ↑
   Toggle IDR/USD + tampilkan         Scraper per-broker (PDF/email)
   Portfolio / History / Grafik       Auto-fetch harga (Google Finance)
```

- **Transaction Log** = sumber kebenaran (source of truth). Portofolio & History **dihitung otomatis** darinya.
- Nggak perlu input manual saldo lagi — cukup input transaksi (auto dari email / manual di web app).

---

## ✅ Fitur Web App (Frontend)
| Fitur | Keterangan |
|-------|-----------|
| Tampil di HP (mobile-friendly) | Responsive |
| **Toggle mata uang GLOBAL** 🇮🇩 IDR ↔ 🇺🇸 USD | Satu toggle untuk seluruh tampilan |
| Kurs **AUTO LIVE** | Dari Google Finance, update tiap dibuka |
| Grafik: **1D, 3D, 7D, 1M, 3M, 6M, 1Y, 3Y, 5Y, YTD, ALL** | Range waktu (ganti dari 1W/1M/1Y/3Y/5Y) |
| Watchlist harga live | IDX + US/crypto + Gold |
| Asset Position (allocation %) | Grup: BTC, QQQ, Gold, NVDA, Banks, IDX, Cash |
| Donut chart | Top 2 aset |
| **Form input transaksi MANUAL** | Tetap ada, buat jaga-jaga kalau scraper belum nyapa |
| History harian | Riwayat total aset per hari |

---

## 🧠 Backend — Data Model (di Google Sheets)

### Sheet 1: `Assets` (daftar aset master)
| Kolom | Contoh |
|-------|--------|
| symbol | `IDX:BMRI`, `NVDA`, `BTC-USD` |
| name | BMRI, NVIDIA, Bitcoin |
| broker | Stockbit / Pluang / Binance |
| type | IDX / US-STOCK / ETF / CRYPTO / GOLD |
| category | Banks / US / Crypto / Gold (grup allocation) |
| gfSymbol | `idx:b MRI`, `nvda`, `btc-usd` (prefix Google Finance) |
| currency | IDR / USD |

### Sheet 2: `Transactions` (SOURCED truth)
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

### Sheet 3: `History` (dihitung otomatis)
| Kolom | Contoh |
|-------|--------|
| date | 2026-12-30 |
| totalValue | 12345678 |

---

## 🪙 Mata Uang (Currency Toggle)
- **GLOBAL**: semua nilai ikut toggle.
- **Kurs live** dari Google Finance (USD/IDR).
- Aset IDR → konversi ke USD (bagi kurs); Aset USD → konversi ke IDR (× kurs).

---

## 📧 Scraper Per-Broker

### ✅ Stockbit (IDX saham)
- PDF text-based. **Per-baris**: cek kolom **Buy** atau **Sell**.
- Symbol Google Finance: `idx:<kode>` (idx:bMRI, idx:adMR, idx:adRO, idx:bipi, idx:tiNS, idx:prDL).
- Harga & nilai dalam **ribuan (×1000)**.
- Total Value punya 2 kolom (total buy, total sell).

### ✅ Pluang (US saham + ETF, pake Indonesia)
- Format **sangat konsisten** (1 template email).
- Deteksi per-baris:
  | Tipe | Penanda | Kolom |
  |------|---------|-------|
  | Beli | `"Pembelian kamu berhasil!"` | Jumlah Pembelian, Harga, Nilai Pembelian |
  | Jual | `"Penjualan kamu berhasil!"` | Jumlah Penjualan, Harga, Nilai Penjualan |
  | Dividen | `"Kamu menerima Dividen"` | Dividen per Saham, Net Dividen (→ income wallet) |
- **SAHAM FRAKSIONAL** (pecahan): NVDA 0.018, QQQ 0.019. Holdings simpan pecahan, harga USD. Nggak ada konversi.
- ETF & US saham format **SAMA PERSIS** → 1 parser untuk keduanya.

### ⏳ Binance (crypto) — DEFERRED
- English. Format email berbeda. Nanti dibuat parser-nya (tanpa ngganggu web app).

### ⏳ Tring (gold) — DEFERRED
- Nanti dibuat parser-nya.

> **Catatan arsitektur**: Scraper = lapis TERPISAH. Update scraper TIDAK ngganggu web app.

---

## 🔌 Harga (Google Finance)
- IDX: prefix `idx:` → `idx:bMRI`, `idx:adMR`
- US saham & ETF: symbol biasa → `nvda`, `qqq`
- Crypto: pair → `btc-usd`, `eth-usd`
- Gold: `xau-usd` (perlu verifikasi)

---

## 📁 Struktur Proyek
```
investment-tracker/
├── README.md
├── REQUIREMENTS.md
├── backend/
│   └── Code.gs                 # Apps Script: API + price fetch + scrapers
├── frontend/
│   ├── index.html
│   ├── styles.css
│   └── app.js
└── docs/
```

---

## 🚀 Deployment
1. **Frontend**: push ke GitHub repo → enable GitHub Pages (main branch).
2. **Backend**: paste `backend/Code.gs` ke [script.google.com](https://script.google.com), set Spreadsheet ID, deploy as web app.
3. Frontend panggil API Apps Script (config URL di `frontend/app.js`).
