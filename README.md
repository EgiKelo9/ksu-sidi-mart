# Sistem Business Intelligence KSU SIDI Mart (OLAP & K-Means Clustering)

Aplikasi web *Decision Support System* / *Business Intelligence* (BI) yang mengintegrasikan metode **Online Analytical Processing (OLAP)** untuk analisis penjualan multidimensi dan algoritma **K-Means Clustering** untuk segmentasi pergerakan stok barang (*Fast-Moving*, *Slow-Moving*, dan *Non-Moving*) pada **KSU SIDI Mart**.

Proyek ini dikembangkan sebagai bagian dari Penelitian Tugas Akhir di Program Studi Informatika, Fakultas Matematika dan Ilmu Pengetahuan Alam, Universitas Udayana.

---

## Informasi Akademik

| Atribut | Keterangan |
| :--- | :--- |
| **Judul Tugas Akhir** | Implementasi *Business Intelligence* dengan Metode OLAP dan *K-Means Clustering* untuk Analisis Penjualan dan Segmentasi Stok Barang pada KSU SIDI Mart |
| **Penulis / Pengembang** | I Made Gede Aryadana Baraja Putra (NIM. 2308561070) |
| **Program Studi / Instansi** | Program Studi Informatika, FMIPA, Universitas Udayana |
| **Dosen Pembimbing** | Dr. Ir. I Ketut Gede Suhartana, S.Kom., M.Kom., IPM., ASEAN.Eng |
| **Metode Pengembangan** | *Waterfall* & *Nine Step Kimball Methodology* |

---

## Fitur Utama Sistem

1. **Ekstraksi PDF & Pipeline ETL Otomatis (`KF-01` – `KF-04`)**
   * Mengekstraksi laporan *stock control* multi-halaman berformat PDF dari sistem POS KSU SIDI Mart secara *batch* dan mengabaikan baris *header* yang berulang di setiap halaman.
   * Memvalidasi $7$ kolom wajib (`TANGGAL`, `REF#`, `KODE`, `MASUK`, `KELUAR`, `HARGA`, `QTY`) serta memproses $7$ kode transaksi (`OPN`, `SALDO`, `SALE`, `TRF+`, `TRF-`, `ADJ+`, `ADJ-`), di mana `SALDO` digunakan khusus sebagai acuan rekonsiliasi.
   * Mendeteksi transaksi batal (*void*) dari pola $3$ baris berurutan dengan nomor `REF#` yang sama dan menandainya dengan sorotan kuning disertai teks tercoret (*strikethrough*) pada tabel pratinjau.
   * Mengecualikan secara otomatis item yang telah dihapus dari *master data* ($4.813$ dari $16.040$ item unik) agar tidak mendistorsi proses segmentasi stok.

2. **Dashboard Analisis Penjualan Berbasis OLAP (`KF-05`)**
   * Mendukung operasi OLAP (*Slice*, *Dice*, *Drill-Down*, dan *Roll-Up*) pada dimensi **Waktu**, **Produk** ($13$ kategori barang), dan **Pembelian**.
   * Menyajikan metrik **5 Barang Terlaris**, **5 Barang Tidak Laku**, **5 Barang Teruntung**, grafik garis tren penjualan bulanan, grafik batang perbandingan penjualan kategori $3$ bulan terakhir, serta tabel detail transaksi penjualan.

3. **Dashboard Segmentasi Stok Barang dengan K-Means Clustering (`KF-06`)**
   * Mengagregasikan data lintas tabel fakta (*cross-fact query*) ke dalam tabel `segmentasi_stok` dengan granularitas satu produk per tahun.
   * Menjalankan normalisasi *Min-Max* dan algoritma *Multi-Run K-Means Clustering* ($k = 3, \text{n\_init} = 10$) berbasis kerangka **FSN** (*Fast-Moving*, *Slow-Moving*, *Non-Moving*).
   * Menampilkan metrik evaluasi validitas internal secara langsung berupa **Silhouette Coefficient** dan **Davies-Bouldin Index (DBI)**, *scatter plot* sebaran klaster, grafik perbandingan sentroid, serta tabel riwayat mutasi stok.

4. **Sistem Peringatan Dini Anomali Stok Negatif (`KF-07`)**
   * Menampilkan *banner* peringatan berwarna merah pada Halaman Beranda serta sorotan baris merah muda pada tabel apabila terdeteksi produk dengan saldo stok berjalan di bawah nol ($\texttt{QTY} < 0$) tanpa menghentikan jalannya analisis.

---

## Tumpukan Teknologi (*Tech Stack*)

* **Antarmuka & Server Middleware**: [Next.js](https://nextjs.org/) (Node.js, React, Next.js *API Routes*) & Tailwind CSS.
* **Pemrosesan Data & Machine Learning**: [Python](https://www.python.org/) (`pdfplumber`, `pandas`, `scikit-learn`, `numpy`, `psycopg2-binary` / `SQLAlchemy`).
* **Basis Data & Data Warehouse**: [PostgreSQL](https://www.postgresql.org/) (Arsitektur *Galaxy Schema* / *Fact Constellation*).
* **Lingkungan Pengembangan & VCS**: Visual Studio Code, Git, dan GitHub.

---

## Struktur Folder Proyek (*Project Directory Structure*)

Struktur direktori dirancang dengan memisahkan secara tegas antara antarmuka pengguna (*client-side*), *API Routes* di sisi server (*server-side*), mesin pemrosesan data Python (*ETL & ML worker*), skrip basis data *Data Warehouse*, serta dokumen spesifikasi rekayasa:

```text
ksu-sidi-mart-bi/
├── docs/                                   # Dokumentasi rekayasa perangkat lunak
│   ├── prd.md                              # Product Requirements Document (PRD)
│   ├── tech_spec.md                        # Technical Specification Document (Tech Spec)
│   └── design.md                           # System & UI/UX Design Document
│
├── database/                               # Skrip DDL, migrasi, dan inisialisasi PostgreSQL
│   ├── init_galaxy_schema.sql              # Pembuatan tabel Dimensi dan Fakta (Galaxy Schema)
│   ├── init_segmentation_table.sql         # Pembuatan tabel segmentasi_stok & log unggahan
│   ├── indexes_and_views.sql               # Indexing surrogate key & Materialized Views OLAP
│   └── seed_admin_user.sql                 # Seeder akun pengguna internal KSU SIDI Mart
│
├── services/                          # Lapisan Pemrosesan Data & Machine Learning (Python)
│   ├── requirements.txt                    # Daftar dependensi Python (pdfplumber, pandas, dll.)
│   ├── main_pipeline.py                    # Entry point eksekusi CLI/subprocess dari Next.js API
│   ├── config/
│   │   └── db_connection.py                # Konfigurasi koneksi PostgreSQL untuk worker Python
│   ├── extractor/
│   │   ├── pdf_parser.py                   # Ekstraksi tabel PDF multi-halaman (pdfplumber)
│   │   └── schema_validator.py             # Validasi 7 kolom wajib & stripping header berulang
│   ├── etl/
│   │   ├── void_detector.py                # Deteksi pola 3 baris berurutan dengan REF# sama
│   │   ├── transaction_mapper.py           # Logika pemetaan 7 kode transaksi & rekonsiliasi SALDO
│   │   ├── data_enrichment.py              # Lookup harga beli, normalisasi 13 kategori, flag item dihapus
│   │   └── warehouse_loader.py             # Bulk insert/upsert ke Dimensi & Fakta PostgreSQL
│   └── clustering/
│       ├── cross_fact_aggregator.py        # Cross-fact query pembentuk tabel segmentasi_stok
│       ├── preprocessing.py                # Data cleaning, eksklusi non-master, IQR outlier & Min-Max
│       ├── kmeans_model.py                 # Eksekusi Multi-Run K-Means (k=3, n_init=10) & pelabelan FSN
│       └── cluster_evaluator.py            # Kalkulasi metrik Silhouette Coefficient & DBI
│
├── src/                                    # Kode sumber aplikasi web Next.js (Node.js)
│   ├── app/                                # Next.js App Router (Halaman UI & API Routes)
│   │   ├── (auth)/
│   │   │   └── login/
│   │   │       └── page.tsx                # Halaman 1: Login Pengguna (/login)
│   │   ├── (dashboard)/
│   │   │   ├── layout.tsx                  # Shell layout dengan Global Left Sidebar
│   │   │   ├── page.tsx                    # Halaman 2: Beranda / Landing Page (/)
│   │   │   ├── penjualan/
│   │   │   │   └── page.tsx                # Halaman 3: Menu Analisis Penjualan OLAP (/penjualan)
│   │   │   ├── stok-barang/
│   │   │   │   └── page.tsx                # Halaman 4: Menu Segmentasi Stok K-Means (/stok-barang)
│   │   │   └── tambah-data/
│   │   │       └── page.tsx                # Halaman 5: Menu Unggah & Pratinjau PDF (/tambah-data)
│   │   └── api/                            # Server-Side API Routes (Isolasi Koneksi Database - KNF-02)
│   │       ├── auth/
│   │       │   ├── login/route.ts          # Endpoint autentikasi & pembuatan sesi
│   │       │   └── logout/route.ts         # Endpoint pengakhiran sesi pengguna
│   │       ├── dashboard/
│   │       │   └── summary/route.ts        # Endpoint KPI Beranda & peringatan stok negatif
│   │       ├── olap/
│   │       │   └── sales/route.ts          # Endpoint kueri OLAP (Slice, Dice, Drill-down)
│   │       ├── clustering/
│   │       │   └── stock/route.ts          # Endpoint hasil klaster FSN, Silhouette, DBI & riwayat stok
│   │       └── upload/
│   │           ├── preview/route.ts        # Endpoint ekstraksi pratinjau PDF & cek deduplikasi
│   │           └── commit/route.ts         # Endpoint pemicu ETL penuh & pembaruan K-Means
│   │
│   ├── components/                         # Komponen UI modular
│   │   ├── layout/
│   │   │   ├── Sidebar.tsx                 # Navigasi samping KSU SIDI Mart & profil pengguna
│   │   │   └── PageHeader.tsx              # Breadcrumb, judul halaman & dropdown filter periode
│   │   ├── alerts/
│   │   │   └── NegativeStockBanner.tsx     # Banner merah peringatan produk dengan QTY < 0
│   │   ├── cards/
│   │   │   ├── KpiStatCard.tsx             # Kartu ringkasan metrik bulanan di Beranda
│   │   │   ├── TopProductListCard.tsx      # Kartu peringkat 5 barang (Terlaris/Tidak Laku/Teruntung/FSN)
│   │   │   └── ClusterMetricCard.tsx       # Kartu skor Silhouette Coefficient & Davies-Bouldin Index
│   │   ├── charts/
│   │   │   ├── CategorySalesBarChart.tsx   # Bar chart penjualan per kategori
│   │   │   ├── StockSegmentDonutChart.tsx  # Donut chart proporsi Fast, Slow, Non-Moving
│   │   │   ├── SalesTrendLineChart.tsx     # Line chart tren penjualan bulanan
│   │   │   ├── CategoryComparisonChart.tsx # Grouped bar chart perbandingan 3 bulan terakhir
│   │   │   ├── KMeansScatterPlot.tsx       # Scatter plot sebaran klaster & titik sentroid
│   │   │   └── CentroidBarChart.tsx        # Horizontal bar chart perbandingan nilai sentroid
│   │   └── tables/
│   │       ├── PdfPreviewTable.tsx         # Tabel pratinjau 7 kolom (sorotan kuning void & merah QTY < 0)
│   │       ├── SalesTransactionTable.tsx   # Tabel transaksi penjualan + pencarian & paginasi
│   │       ├── StockHistoryTable.tsx       # Tabel riwayat mutasi stok + badge kode transaksi
│   │       └── UploadHistoryTable.tsx      # Tabel riwayat dokumen PDF yang telah diunggah
│   │
│   ├── lib/                                # Utilitas sisi server & klien
│   │   ├── db.ts                           # Pool koneksi PostgreSQL (hanya diakses oleh API Routes)
│   │   ├── auth.ts                         # Helper verifikasi sesi & manajemen timeout 30 menit
│   │   ├── pythonRunner.ts                 # Helper eksekusi child_process skrip Python dari Node.js
│   │   └── formatters.ts                   # Formatter mata uang Rupiah (Rp) & tanggal (DD/MM/YYYY)
│   │
│   └── types/                              # Definisi tipe data TypeScript
│       ├── olap.ts                         # Interface respons kueri penjualan & filter dimensi
│       ├── clustering.ts                   # Interface data klaster FSN, sentroid, dan metrik evaluasi
│       └── etl.ts                          # Interface baris pratinjau PDF & status validasi
│
├── storage/                                # Direktori penyimpanan lokal sementara (diabaikan oleh Git)
│   ├── temp_uploads/                       # Staging file PDF sebelum di-commit ke database
│   └── logs/                               # Log eksekusi ETL dan error ekstraksi PDF
│
├── public/                                 # Aset statis (Logo KSU SIDI Mart, ikon, dll.)
├── .env.example                            # Template variabel lingkungan (Environment Variables)
├── .gitignore                              # Daftar berkas yang dikecualikan dari repositori Git
├── next.config.js                          # Konfigurasi framework Next.js
├── package.json                            # Dependensi Node.js dan skrip eksekusi
├── tsconfig.json                           # Konfigurasi kompilator TypeScript
└── README.md                               # Dokumentasi utama repositori
```

---

## Ringkasan Arsitektur Data Warehouse (*Galaxy Schema*)

Basis data PostgreSQL dirancang menggunakan **Nine Step Kimball Methodology** dengan skema **Galaxy Schema** (*Fact Constellation*):

* **Tabel Dimensi Terkonformasi (*Conformed Dimensions*)**:
  * `Dim_Waktu`: Hierarki kalender (`IDWaktu`, `Tanggal`, `Hari`, `Bulan`, `NamaBulan`, `Kuartal`, `Tahun`).
  * `Dim_Produk`: Atribut produk dengan dukungan *Slowly Changing Dimension* (SCD) Tipe 2 (`IDProduk`, `KodeProduk`, `NamaProduk`, `Kategori`, `Satuan`, `ValidDari`, `ValidHingga`, `Aktif`, `StatusDihapus`).
  * `Dim_Transaksi_Stok`: Referensi $7$ kode transaksi stok (`IDJenisTransaksi`, `KodeTransaksi`, `JenisPergerakan`, `Deskripsi`).
* **Tabel Fakta (*Fact Tables*)**:
  * `Fact_Penjualan`: Menyimpan transaksi `SALE` beserta metrik *pre-calculated* (`QtyTerjual`, `HargaJualSatuan`, `HargaBeliSatuan`, `TotalHargaJual`, `LabaKotor`, `Void`).
  * `Fact_Stok`: Menyimpan mutasi persediaan fisik (`Jumlah`, `QtyBerjalan`, `Void`).
* **Tabel Analitik Segmentasi**:
  * `segmentasi_stok`: Hasil agregasi *cross-fact query* tahunan per item (`StokBuka`, `StokMasuk`, `StokKeluar`, `StokPenyesuaian`, `StokTutup`, `StockoutDays`, dan label `Klaster`).

---

## Panduan Instalasi dan Menjalankan Proyek Secara Lokal

### 1. Prasyarat Sistem (*Prerequisites*)
Pastikan komputer pengembang telah terinstal perangkat lunak berikut:
* **Node.js** (versi $\ge 18.\text{x}$) & **npm**
* **Python** (versi $\ge 3.10$) & **pip**
* **PostgreSQL** (versi $\ge 14$)
* **Git** & **Visual Studio Code**

### 2. Kloning Repositori
```bash
git clone https://github.com/username/ksu-sidi-mart-bi.git
cd ksu-sidi-mart-bi
```

### 3. Konfigurasi Variabel Lingkungan (*Environment Variables*)
Salin berkas `.env.example` menjadi `.env.local` dan sesuaikan kredensial PostgreSQL lokal Anda:
```bash
cp .env.example .env.local
```
Isi dari `.env.local`:
```env
# Konfigurasi Server-Side Database (Hanya diakses oleh Next.js API Routes & Python Worker)
DATABASE_URL="postgresql://postgres:password_anda@localhost:5432/db_ksu_sidi_mart_dw"
DB_HOST="localhost"
DB_PORT="5432"
DB_NAME="db_ksu_sidi_mart_dw"
DB_USER="postgres"
DB_PASSWORD="password_anda"

# Konfigurasi Sesi Autentikasi (Timeout 30 Menit sesuai KNF-02)
SESSION_SECRET="rahasia_sesi_internal_ksu_sidi_mart_2026"
SESSION_MAX_AGE_SECONDS=1800

# Path Interpreter Python Lokal
PYTHON_EXECUTABLE_PATH="./services/venv/bin/python"
```

### 4. Inisialisasi Basis Data & Data Warehouse PostgreSQL
Buat basis data baru di PostgreSQL dan jalankan skrip DDL secara berurutan:
```bash
psql -U postgres -c "CREATE DATABASE db_ksu_sidi_mart_dw;"
psql -U postgres -d db_ksu_sidi_mart_dw -f database/init_galaxy_schema.sql
psql -U postgres -d db_ksu_sidi_mart_dw -f database/init_segmentation_table.sql
psql -U postgres -d db_ksu_sidi_mart_dw -f database/indexes_and_views.sql
psql -U postgres -d db_ksu_sidi_mart_dw -f database/seed_admin_user.sql
```

### 5. Instalasi Lingkungan Python (*Data Processing & ML Layer*)
Buat *virtual environment* Python dan pasang pustaka `pdfplumber`, `pandas`, serta `scikit-learn`:
```bash
cd services
python -m venv .venv

# Aktivasi virtual environment (Windows)
.venv\Scripts\activate
# Aktivasi virtual environment (macOS / Linux)
source .venv/bin/activate

pip install -r requirements.txt
cd ..
```

### 6. Instalasi Dependensi Node.js & Menjalankan Server Next.js
```bash
npm install
npm run dev
```
Buka peramban dan akses aplikasi pada alamat `http://localhost:3000`.

---

## Alur Kerja Kolaborasi & Manajemen Kode (*Git Workflow*)

Sesuai dengan spesifikasi pada **Subbab 7.4 Proposal Tugas Akhir**, pengelolaan kode sumber menggunakan Git dan GitHub dengan aturan berikut:
1. Cabang utama (`main`) dilindungi dan hanya berisi kode yang telah stabil serta teruji.
2. Pengembangan fitur baru wajib dilakukan pada cabang terpisah (misalnya `feat/etl-pdfplumber`, `feat/olap-sales-api`, atau `feat/kmeans-clustering`).
3. Setiap penggabungan kode ke cabang `main` **wajib melalui mekanisme *Pull Request* (PR)** untuk ditinjau terlebih dahulu agar riwayat perubahan terdokumentasi secara rapi.

---

## Target Performa dan Pengujian Sistem

Pengujian dilakukan pada lingkungan pengembangan lokal melalui dua tahapan utama (Bab 7.5 Proposal):
1. **Black Box Testing (`BBT-01` s.d. `BBT-21`)**:
   * Verifikasi autentikasi, validasi $7$ kolom PDF, deteksi baris *void* ($3$ baris `REF#` berurutan), pencegahan duplikasi berkas, pemetaan $7$ kode transaksi, serta ketepatan pembentukan $3$ klaster FSN beserta metrik *Silhouette* dan DBI.
   * **Target Kinerja ETL (`KF-02` / `BBT-19`)**: Pemrosesan $\sim 217.036$ baris transaksi selesai dalam waktu $\le 15$ menit.
   * **Target Kinerja Kueri OLAP (`KNF-01` / `BBT-20`)**: Seluruh kueri analitik pada halaman *dashboard* merespons dalam waktu $< 5$ detik setelah data dimuat.
2. **User Acceptance Testing (UAT)**:
   * Evaluasi kelayakan sistem oleh responden pihak internal KSU SIDI Mart menggunakan kuesioner Skala Likert $5$ poin yang mencakup aspek *Kemudahan Penggunaan*, *Kualitas Visualisasi*, *Relevansi Informasi*, dan *Kesesuaian dengan Kebutuhan Bisnis*.

---

## Dokumentasi Terkait

Rincian spesifikasi lebih mendalam dapat dilihat pada direktori `docs/`:
* [`docs/prd.md`](docs/prd.md) — *Product Requirements Document* (PRD)
* [`docs/tech_spec.md`](docs/tech_spec.md) — *Technical Specification Document* (Tech Spec)
* [`docs/design.md`](docs/design.md) — *System & UI/UX Design Document*