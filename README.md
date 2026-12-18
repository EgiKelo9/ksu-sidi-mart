# Sistem *Business Intelligence* KSU SIDI Mart (OLAP & *K-Means Clustering*)

Prototipe aplikasi web *Business Intelligence* (BI) yang mengintegrasikan **Data Warehouse (*Galaxy Schema*)**, metode **Online Analytical Processing (OLAP)** untuk analisis penjualan multidimensi, dan algoritma ***K-Means Clustering*** untuk segmentasi pergerakan stok barang (*Fast-Moving*, *Slow-Moving*, dan *Non-Moving*) pada **KSU SIDI Mart**.

Proyek ini dikembangkan sebagai bagian dari Skripsi di Program Studi Informatika, Fakultas Matematika dan Ilmu Pengetahuan Alam, Universitas Udayana (2026).

---

## Informasi Akademik

| Atribut | Keterangan |
| :--- | :--- |
| **Judul Skripsi** | Implementasi *Business Intelligence* dengan Metode OLAP dan *K-Means Clustering* untuk Analisis Penjualan dan Segmentasi Stok Barang pada KSU SIDI Mart |
| **Penulis / Pengembang** | I Made Gede Aryadana Baraja Putra (NIM. 2308561070) |
| **Program Studi / Instansi** | Program Studi Informatika, FMIPA, Universitas Udayana |
| **Metodologi** | *Waterfall* & *Nine Step Kimball Methodology* |

---

## Fitur Utama Sistem (`KF-01` s.d. `KF-08`)

1. **Unggah *Batch* PDF, Validasi 7 Kolom & Pipeline ETL Otomatis (`KF-01`–`KF-04`)**
   * Menerima unggahan tunggal maupun *batch* berkas PDF laporan *stock control* multi-halaman POS KSU SIDI Mart, menolak non-PDF, mencegah duplikasi berkas (`SHA-256`), serta memvalidasi 7 kolom wajib (`TANGGAL`, `REF#`, `KODE`, `MASUK`, `KELUAR`, `HARGA`, `QTY`).
   * Memproses 7 kode transaksi (`OPN`, `SALDO`, `SALE`, `TRF+`, `TRF-`, `ADJ+`, `ADJ-`), dengan `SALDO` khusus sebagai acuan rekonsiliasi.
   * Mendeteksi transaksi batal (*void*) dari pola 3 baris berurutan dengan `REF#` sama (termasuk kasus pembatalan ganda), menormalisasi variasi kode ke 13 kategori barang, menerapkan *last cost lookup*, menormalkan anomali harga bundel dus/kerat/slof pada transaksi `SALE` (aturan 2-tingkat berbasis median `SALE` & harga modal riil), serta menandai `4.813` item tanpa *master data* (`StatusDihapus = TRUE`, atribut kosong diisi `"Tidak Diketahui"`).
   * Target durasi ETL untuk `217.036`–`300.000` baris: **$\le 15$ menit** (`KF-02`).

2. **Penanda Visual Anomali Data (`KF-05`)**
   * Menampilkan *banner* peringatan merah di Halaman Beranda dan sorotan baris merah muda pada tabel untuk produk dengan sisa stok negatif (`QTY < 0`) tanpa menghentikan analisis.
   * Menandai baris transaksi batal (*void*) dengan sorotan kuning dan garis coretan (*strikethrough*) pada tabel pratinjau sebelum data disimpan.

3. **Autentikasi & Kedaluwarsa Sesi Otomatis (`KF-06`, `KNF-02`, `KNF-03`)**
   * Akses terbatas untuk aktor `Staff` (staf admin / manajer KSU SIDI Mart) menggunakan signed *HTTP-only cookie* (`HMAC-SHA256`) dengan kedaluwarsa otomatis setelah **30 menit tidak aktif**.
   * Seluruh koneksi basis data dan kueri SQL terisolasi penuh di sisi server (Next.js *API Routes*).

4. **Dashboard Analisis Penjualan Multidimensi OLAP (`KF-07`, `KNF-01`)**
   * Mendukung operasi **Roll-up**, **Drill-down**, **Slice**, dan **Dice** pada dimensi **Waktu** (`Tahun -> Bulan -> Tanggal`) dan dimensi **Produk** (`13 Kategori -> NamaProduk`).
   * Menampilkan **5 Barang Terlaris**, **5 Barang Tidak Laku**, **5 Barang Teruntung**, grafik garis tren penjualan bulanan, grafik batang berkelompok perbandingan kategori 3 bulan terakhir, serta tabel transaksi dengan pencarian dan paginasi (target respons **$< 5$ detik**).

5. **Dashboard Segmentasi Stok *K-Means Clustering* (`KF-08`)**
   * Menjalankan *cross-fact query* tahunan per item ke tabel `segmentasi_stok` untuk 5 fitur numerik (`StokBuka`, `StokMasuk`, `StokKeluar`, `StokTutup`, `StockoutDays`), *data cleaning*, penanganan outlier, normalisasi *Min-Max*, dan *Multi-Run K-Means Clustering* (`k = 3`, `n_init = 10`) berbasis kerangka **FSN** (*Fast-Moving*, *Slow-Moving*, *Non-Moving*).
   * Menampilkan evaluasi validitas internal **Silhouette Coefficient** (target $\ge 0{,}5$) dan **Davies-Bouldin Index (DBI)**, kartu sampel 5 barang per klaster, *scatter plot* sebaran klaster (+ modal detail), grafik perbandingan nilai sentroid 5 fitur (skala `0–1`), serta tabel riwayat mutasi stok dengan filter periode, kategori, segmen FSN, dan pencarian produk.

---

## Tumpukan Teknologi (*Tech Stack*, Tabel 3.5)

* **Antarmuka & Server API**: Next.js 16 (App Router, TypeScript, *API Routes*, `src/proxy.ts`), React 19, Tailwind CSS v4, `lucide-react`, `recharts`.
* **Pemrosesan Data & Machine Learning**: Python 3.10+ (`pdfplumber`, `numpy`, `pandas`, `scikit-learn`, `psycopg2-binary`, `SQLAlchemy`, `python-dotenv`).
* **Basis Data & Data Warehouse**: PostgreSQL 14+ (*Galaxy Schema*).
* **Lingkungan Pengembangan & VCS**: Antigravity IDE, Git & GitHub (alur *Pull Request* ke cabang `main`).

---

## Struktur Direktori Proyek

```text
ksu-sidi-mart/
├── docs/                                   # Dokumentasi rekayasa perangkat lunak (selaras Bab III)
│   ├── prd.md                              # Product Requirements Document (KF-01..08, KNF-01..04, BBT-01..21)
│   ├── tech_spec.md                        # Technical Specification (Galaxy Schema, ETL, OLAP, K-Means, API)
│   └── design.md                           # System & UI/UX Design (Alur Umum, UML, 5 Halaman UI)
│
├── database/                               # Skrip DDL, indeks, view, dan seeder PostgreSQL
│   ├── init_galaxy_schema.sql              # Dim_Waktu, Dim_Produk (SCD2), Dim_Transaksi_Stok, Fact_Penjualan, Fact_Stok
│   ├── init_segmentation_table.sql         # segmentasi_stok (5 fitur), evaluasi_klaster, log_unggah_dokumen
│   ├── indexes_and_views.sql               # Indeks OLAP, vw_ringkasan_penjualan_kategori, vw_stok_negatif_terkini, vw_riwayat_mutasi_stok
│   ├── seed_admin_user.sql                 # Tabel users & seeder akun Staff internal
│   └── src/                                # Dataset historis KSU SIDI Mart 2024 (PDF/CSV/XLSX)
│
├── services/                               # Mesin Pemrosesan Data & Machine Learning (Python)
│   ├── requirements.txt                    # Dependensi Python (pdfplumber, pandas, scikit-learn, dll.)
│   ├── main_pipeline.py                    # CLI entry point (preview, commit, cluster) untuk subprocess Next.js
│   ├── config/
│   │   └── db_connection.py                # Koneksi PostgreSQL (SQLAlchemy & psycopg2)
│   ├── extractor/
│   │   ├── pdf_parser.py                   # Ekstraksi PDF multi-halaman berbasis bounding-box (pdfplumber)
│   │   └── schema_validator.py             # Validasi header 7 kolom wajib
│   ├── etl/
│   │   ├── void_detector.py                # Deteksi pola transaksi batal (void)
│   │   ├── data_enrichment.py              # Normalisasi 13 kategori, last cost, rekonsiliasi SALDO, flag StatusDihapus
│   │   └── warehouse_loader.py             # Deduplikasi, SCD Tipe 2, dan bulk insert atomik (execute_values)
│   └── clustering/
│       ├── cross_fact_aggregator.py        # Cross-fact query 5 fitur tahunan lintas Fact_Stok & Fact_Penjualan
│       ├── preprocessing.py                # Data cleaning, winsorizing P1-P99 & Min-Max manual NumPy
│       ├── kmeans_model.py                 # Multi-Run K-Means (k=3, n_init=10) manual NumPy & persistensi DB
│       └── cluster_evaluator.py            # Evaluasi Silhouette & DBI tervectorisasi (manual NumPy)
│
├── src/                                    # Aplikasi Web Next.js 16 (App Router)
│   ├── proxy.ts                            # Route guard autentikasi & kedaluwarsa sesi 30 menit
│   ├── app/
│   │   ├── (auth)/login/page.tsx           # Halaman 1: Login (/login)
│   │   ├── (dashboard)/
│   │   │   ├── layout.tsx                  # Shell layout dengan Global Sidebar & SessionTimeoutWatcher
│   │   │   ├── page.tsx                    # Halaman 2: Beranda (/)
│   │   │   ├── penjualan/page.tsx          # Halaman 3: Analisis Penjualan OLAP (/penjualan)
│   │   │   ├── stok-barang/page.tsx        # Halaman 4: Segmentasi Stok K-Means (/stok-barang)
│   │   │   └── tambah-data/page.tsx        # Halaman 5: Unggah & Pratinjau PDF (/tambah-data)
│   │   └── api/                            # Server-Side API Routes (KNF-03)
│   │       ├── auth/{login,logout,me}/route.ts
│   │       ├── dashboard/summary/route.ts
│   │       ├── olap/sales/route.ts
│   │       ├── clustering/stock/route.ts
│   │       └── upload/{preview,commit,history}/route.ts
│   ├── components/                         # Komponen UI modular (layout, alerts, cards, charts, tables)
│   ├── lib/
│   │   ├── db.ts                           # Singleton PostgreSQL Pool (server-only)
│   │   ├── auth.ts                         # Signed session cookie (HMAC-SHA256) & sliding timeout 30 menit
│   │   ├── serviceRunner.ts                # Eksekutor child_process Python (services/.venv)
│   │   └── formatters.ts                   # Formatter Rupiah, tanggal, dan angka
│   └── types/                              # Definisi TypeScript (olap.ts, clustering.ts, etl.ts)
│
├── storage/                                # Direktori staging & log lokal (diabaikan Git)
├── public/                                 # Aset statis
├── .env.example                            # Template variabel lingkungan
├── next.config.ts                          # Konfigurasi Next.js 16
└── package.json                            # Dependensi Node.js
```

---

## Panduan Instalasi dan Eksekusi Lokal

### 1. Prasyarat
* **Node.js** $\ge 20.\text{x}$ & **npm**
* **Python** $\ge 3.10$ & **pip**
* **PostgreSQL** $\ge 14$
* **Git**

### 2. Konfigurasi Variabel Lingkungan
Salin `.env.example` menjadi `.env.local` dan sesuaikan kredensial PostgreSQL lokal:
```env
DATABASE_URL="postgresql://postgres:password_anda@localhost:5432/db_ksu_sidi_mart_dw"
DB_HOST="localhost"
DB_PORT="5432"
DB_NAME="db_ksu_sidi_mart_dw"
DB_USER="postgres"
DB_PASSWORD="password_anda"

SESSION_SECRET="rahasia_sesi_internal_ksu_sidi_mart_2026"
SESSION_MAX_AGE_SECONDS=1800

# Windows:
PYTHON_EXECUTABLE_PATH="./services/.venv/Scripts/python.exe"
# Linux / macOS:
# PYTHON_EXECUTABLE_PATH="./services/.venv/bin/python"
```

### 3. Inisialisasi Basis Data PostgreSQL
```bash
psql -U postgres -c "CREATE DATABASE db_ksu_sidi_mart_dw;"
psql -U postgres -d db_ksu_sidi_mart_dw -v ON_ERROR_STOP=1 -f database/init_galaxy_schema.sql
psql -U postgres -d db_ksu_sidi_mart_dw -v ON_ERROR_STOP=1 -f database/init_segmentation_table.sql
psql -U postgres -d db_ksu_sidi_mart_dw -v ON_ERROR_STOP=1 -f database/indexes_and_views.sql
psql -U postgres -d db_ksu_sidi_mart_dw -v ON_ERROR_STOP=1 -f database/seed_admin_user.sql
```

### 4. Instalasi Lingkungan Python (`services/.venv`)
```bash
cd services
python -m venv .venv
# Windows:
.venv\Scripts\activate
# Linux / macOS:
source .venv/bin/activate

pip install -r requirements.txt
cd ..
```

### 5. Menjalankan Aplikasi Web Next.js
```bash
npm install
npm run dev
```
Akses aplikasi pada `http://localhost:3000`.

---

## Dokumentasi Terkait
* [`docs/prd.md`](docs/prd.md) — *Product Requirements Document*
* [`docs/tech_spec.md`](docs/tech_spec.md) — *Technical Specification Document*
* [`docs/design.md`](docs/design.md) — *System & UI/UX Design Document*
