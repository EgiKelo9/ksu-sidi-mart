# TECHNICAL SPECIFICATION DOCUMENT (TECH SPEC)
**Implementasi *Business Intelligence* dengan Metode OLAP dan *K-Means Clustering* untuk Analisis Penjualan dan Segmentasi Stok Barang pada KSU SIDI Mart**

---

## 1. Pendahuluan dan Metodologi Rekayasa

### 1.1. Tujuan Dokumen
Dokumen ini menerjemahkan kebutuhan fungsional (`KF-01` s.d. `KF-08`) dan kebutuhan non-fungsional (`KNF-01` s.d. `KNF-04`) dari [prd.md](./prd.md) serta rancangan Bab III Skripsi menjadi spesifikasi arsitektur 4 lapis, skema fisik *Data Warehouse* (*Galaxy Schema*), spesifikasi *pipeline* ETL (`pdfplumber` & `pandas`), formulasi matematis *Multi-Run K-Means Clustering* (`scikit-learn`), standar keamanan autentikasi sesi, dan kontrak *API Routes* Next.js 16.

### 1.2. Metodologi Pengembangan
* **SDLC**: *Waterfall* (Analisis Kebutuhan -> Desain Sistem -> Implementasi -> Pengujian -> Pemeliharaan).
* **Data Warehouse**: *Nine Step Kimball Methodology* (Kimball & Ross, 2010) dengan arsitektur **Galaxy Schema (*Fact Constellation*)**.

---

## 2. Arsitektur Sistem 4 Lapis & Tumpukan Teknologi (Subbab 3.2.3, Tabel 3.5)

### 2.1. Spesifikasi Perangkat Lunak dan Lingkungan

| Komponen | Spesifikasi | Fungsi Teknis |
| :--- | :--- | :--- |
| **Bahasa Pemrograman** | Python 3.10+, TypeScript / JavaScript (Node.js 20+) | Python untuk ekstraksi PDF, *pipeline* ETL, dan *K-Means Clustering*; TypeScript/Node.js untuk antarmuka web dan *API Routes*. |
| **Framework Web & UI** | Next.js 16 (App Router), React 19, Tailwind CSS v4, `lucide-react`, `recharts` | Rendering 5 halaman antarmuka responsif, kontrol filter multidimensi, 6 jenis grafik analitik, dan *server-side API Routes*. |
| **Pustaka Python** | `pdfplumber`, `numpy`, `pandas`, `psycopg2-binary`, `SQLAlchemy`, `python-dotenv` (referensi algoritma: `scikit-learn`) | Ekstraksi tabel PDF multi-halaman, transformasi ETL, serta implementasi manual berbasis `numpy` merujuk desain `scikit-learn` untuk normalisasi *Min-Max*, *K-Means Clustering*, *Silhouette*, dan DBI, serta pemuatan *bulk* PostgreSQL. |
| **DBMS & Data Warehouse** | PostgreSQL 14+ (`db_ksu_sidi_mart_dw`) | Penyimpanan *Galaxy Schema*, tabel segmentasi & evaluasi klaster, tabel operasional (akun & riwayat unggah), serta eksekusi kueri agregasi OLAP. |
| **Text Editor & VCS** | Antigravity IDE, Git & GitHub | Pengembangan kode sumber dengan alur percabangan fitur dan penggabungan via *Pull Request* ke `main`. |
| **Lingkungan Eksekusi** | Komputer pengembangan lokal | Eksekusi prototipe, pengujian *Black Box* (`BBT-01` s.d. `BBT-21`, termasuk benchmark `KF-02` & `KNF-01`), dan demonstrasi UAT. |

### 2.2. Diagram Arsitektur 4 Lapis (Gambar 3.2)

```mermaid
flowchart TB
    subgraph ClientLayer["1. Lapisan Presentasi (Next.js Client)"]
        P_Login["Halaman Login (/login)"]
        P_Dash["Beranda (/), Penjualan (/penjualan), Stok Barang (/stok-barang)"]
        P_Upload["Halaman Tambah Data (/tambah-data)"]
    end

    subgraph ServerLayer["2. Lapisan Logika Aplikasi (Next.js 16 Proxy & API Routes)"]
        M_Proxy["src/proxy.ts (Route Guard)"]
        API_Auth["/api/auth/* (HMAC-SHA256 & Timeout 30 Menit)"]
        API_OLAP["/api/dashboard/summary & /api/olap/sales"]
        API_Stock["/api/clustering/stock"]
        API_Upload["/api/upload/preview, /commit, /history"]
    end

    subgraph PythonLayer["3. Mesin Pemrosesan Data (Python Engine)"]
        Py_Extract["Ekstraksi PDF (pdfplumber)\nValidasi 7 Kolom & Strip Header"]
        Py_ETL["Pipeline ETL (pandas)\nVoid, Normalisasi 13 Kategori, Last Cost, SCD2"]
        Py_ML["Klasterisasi & Evaluasi (scikit-learn)\nCross-Fact 5 Fitur, Min-Max, K-Means k=3, Silhouette & DBI"]
    end

    subgraph StorageLayer["4. Lapisan Penyimpanan Data (PostgreSQL)"]
        DB_DW[("Data Warehouse (Galaxy Schema)\nDim_Waktu, Dim_Produk, Dim_Transaksi_Stok\nFact_Penjualan, Fact_Stok")]
        DB_ML[("Tabel Segmentasi & Evaluasi\nsegmentasi_stok, evaluasi_klaster")]
        DB_Ops[("Tabel Operasional\nusers, log_unggah_dokumen")]
    end

    P_Login <--> API_Auth
    P_Dash <--> API_OLAP
    P_Dash <--> API_Stock
    P_Upload <--> API_Upload
    M_Proxy -.-> P_Dash
    M_Proxy -.-> P_Upload

    API_Auth <--> DB_Ops
    API_OLAP <--> DB_DW
    API_Stock <--> DB_ML
    API_Stock <--> DB_DW
    API_Upload <--> DB_Ops

    API_Upload -->|"Spawn Subprocess (preview)"| Py_Extract
    API_Upload -->|"Spawn Subprocess (commit)"| Py_ETL
    Py_Extract -->|"Data Pratinjau + Anomali"| Py_ETL
    Py_ETL -->|"Bulk Insert Atomik"| DB_DW
    Py_ETL -->|"Auto-Trigger"| Py_ML
    DB_DW -->|"Cross-Fact Query"| Py_ML
    Py_ML -->|"Simpan Klaster & Skor"| DB_ML
```

---

## 3. Perancangan Data Warehouse — *Galaxy Schema* (Subbab 3.2.4, Gambar 3.3)

### 3.1. Diagram Hubungan Entitas (*Galaxy Schema ERD*)

```mermaid
erDiagram
    Dim_Waktu ||--o{ Fact_Penjualan : "IDWaktu"
    Dim_Waktu ||--o{ Fact_Stok : "IDWaktu"
    Dim_Produk ||--o{ Fact_Penjualan : "IDProduk"
    Dim_Produk ||--o{ Fact_Stok : "IDProduk"
    Dim_Transaksi_Stok ||--o{ Fact_Stok : "IDJenisTransaksi"
    Dim_Produk ||--o{ segmentasi_stok : "IDProduk"

    Dim_Waktu {
        INT IDWaktu PK
        DATE Tanggal UK
        INT Hari
        INT Bulan
        VARCHAR NamaBulan
        INT Kuartal
        INT Tahun
    }

    Dim_Produk {
        INT IDProduk PK
        VARCHAR KodeProduk
        VARCHAR NamaProduk
        VARCHAR Kategori
        VARCHAR Satuan
        BOOLEAN StatusDihapus
        DATE ValidDari "SCD2"
        DATE ValidHingga "SCD2"
        BOOLEAN Aktif "SCD2"
    }

    Dim_Transaksi_Stok {
        INT IDJenisTransaksi PK
        VARCHAR KodeTransaksi UK
        VARCHAR JenisPergerakan
        TEXT DeskripsiTransaksi
    }

    Fact_Penjualan {
        BIGINT IDPenjualan PK
        INT IDWaktu FK
        INT IDProduk FK
        VARCHAR NoReferensi
        INT NoUrut
        INT JumlahTerjual
        NUMERIC HargaJualSatuan
        NUMERIC HargaBeliSatuan
        NUMERIC TotalHargaJual "prakalkulasi"
        NUMERIC LabaKotor "prakalkulasi"
        INT SaldoAkhir "audit QTY berjalan"
        BOOLEAN Void
    }

    Fact_Stok {
        BIGINT IDStok PK
        INT IDWaktu FK
        INT IDProduk FK
        INT IDJenisTransaksi FK
        VARCHAR NoReferensi
        INT NoUrut
        INT Jumlah
        NUMERIC HargaModalSatuan
        INT QtyBerjalan
        BOOLEAN Void
    }

    segmentasi_stok {
        INT IDSegmentasi PK
        INT IDProduk FK
        INT Tahun
        INT StokBuka
        INT StokMasuk
        INT StokKeluar
        INT StokTutup
        INT StockoutDays
        VARCHAR Klaster
        TIMESTAMP UpdatedAt
    }

    evaluasi_klaster {
        INT IDEvaluasi PK
        INT Tahun UK
        INT TotalItemAktif
        INT JumlahFastMoving
        INT JumlahSlowMoving
        INT JumlahNonMoving
        NUMERIC SilhouetteScore
        NUMERIC DaviesBouldinIndex
        NUMERIC Wcss
        INT NInit
        BOOLEAN IsValid
        JSONB SentroidNormalized
        JSONB SentroidOriginal
        TIMESTAMP EvaluatedAt
    }

    log_unggah_dokumen {
        INT IDLog PK
        VARCHAR NamaFile
        VARCHAR FileHash UK
        BIGINT UkuranBytes
        INT JumlahBaris
        VARCHAR CakupanKategori
        TIMESTAMP TanggalUnggah
        VARCHAR Status
        TEXT Pesan
    }

    users {
        INT IDUser PK
        VARCHAR Username UK
        VARCHAR PasswordHash
        VARCHAR NamaLengkap
        VARCHAR Role
        TIMESTAMP CreatedAt
    }
```

### 3.2. Catatan Keputusan Skema Fisik
1. **Conformed Dimensions**: `Dim_Waktu` dan `Dim_Produk` digunakan bersama oleh `Fact_Penjualan` dan `Fact_Stok` untuk mendukung *cross-fact query*. `NamaBulan` dan `Kuartal` disimpan pada `Dim_Waktu` untuk mempercepat agregasi OLAP tanpa komputasi ulang string.
2. **SCD Tipe 2 pada `Dim_Produk`**: Menggunakan *partial unique index* `UNIQUE ("KodeProduk") WHERE "Aktif" = TRUE`. Saat atribut deskriptif (`NamaProduk`, `Kategori`, `Satuan`, `StatusDihapus`) berubah, baris lama ditutup (`ValidHingga = tanggal_perubahan - 1`, `Aktif = FALSE`) dan versi baru disisipkan (`ValidDari = tanggal_perubahan`, `Aktif = TRUE`). Untuk `StatusDihapus = TRUE`, kolom `NamaProduk`, `Kategori`, dan `Satuan` diisi `"Tidak Diketahui"`.
3. **`Dim_Transaksi_Stok`**: Memetakan `OPN` -> `'Buka'`, `TRF+` -> `'Masuk'`, `TRF-` -> `'Keluar'`, `ADJ+` & `ADJ-` -> `'Penyesuaian'`, `SALE` -> `'Keluar'`, `SALDO` -> `'Rekonsiliasi'` sesuai Subbab 3.2.4.d.
4. **Kolom `SaldoAkhir` pada `Fact_Penjualan`**: Meskipun pada diagram konseptual Gambar 3.3 tidak digambarkan eksplisit, audit dataset aktual `217.036` baris menunjukkan **8.052 dari 8.468 baris `QTY < 0` (95,1%) terjadi pada baris `SALE`**. Penyimpanan `SaldoAkhir` dan `NoUrut` pada `Fact_Penjualan` diperlukan agar *view* `vw_stok_negatif_terkini`, tabel riwayat stok gabungan (`vw_riwayat_mutasi_stok`), dan kalkulasi `StockoutDays` akurat lintas kedua tabel fakta.
5. **Tabel `evaluasi_klaster`**: Menyimpan skor `SilhouetteScore`, `DaviesBouldinIndex`, `Wcss`, status validitas (`SilhouetteScore >= 0.5`), jumlah anggota per segmen FSN, serta koordinat sentroid 5 fitur ternormalisasi (`0–1`) dan skala asli dalam format `JSONB` untuk Halaman Beranda dan Stok Barang.

### 3.3. View Analitik & Indeks Performa (`KNF-01 < 5 detik`)
* **Indeks Utama**: `Dim_Produk("KodeProduk")`, `Dim_Produk("Aktif", "StatusDihapus", "Kategori")`, `Dim_Waktu("Tahun", "Bulan", "Tanggal")`, *partial index* `Fact_Penjualan("IDWaktu", "IDProduk") WHERE "Void" = FALSE`, `Fact_Penjualan("NoReferensi")`, `Fact_Stok("IDProduk", "IDWaktu") WHERE "Void" = FALSE`, *partial index* `Fact_Stok("QtyBerjalan") WHERE "QtyBerjalan" < 0`, serta indeks `segmentasi_stok("Tahun", "Klaster")`.
* **`vw_ringkasan_penjualan_kategori`**: Agregasi bulanan `Fact_Penjualan` per kategori (`Void = FALSE`, `StatusDihapus = FALSE`).
* **`vw_stok_negatif_terkini`**: Menggabungkan (`UNION ALL`) posisi stok terakhir non-void dari `Fact_Stok` (`QtyBerjalan`) dan `Fact_Penjualan` (`SaldoAkhir`), mengambil baris transaksi terakhir per `IDProduk` aktif (`StatusDihapus = FALSE`) dengan saldo `< 0`.
* **`vw_riwayat_mutasi_stok`**: Menyatukan `Fact_Stok` (`OPN`, `TRF+`, `TRF-`, `ADJ+`, `ADJ-`) dan `Fact_Penjualan` (`SALE`) dalam satu aliran riwayat mutasi stok dengan tanda kuantitas positif (`OPN`, `TRF+`, `ADJ+`) dan negatif (`SALE`, `TRF-`, `ADJ-`).

---

## 4. Spesifikasi Pipeline Ekstraksi PDF dan ETL (Subbab 3.2.5, Gambar 3.4)

Target kinerja: pemrosesan `217.036` hingga `300.000` baris selesai dalam waktu **$\le 15$ menit** (`KF-02`, `BBT-19`).

### 4.1. Tahap 1–2: Ekstraksi (`pdfplumber`) & Validasi Format/Skema
1. **Validasi Ekstensi & Magic Bytes (`BBT-08`)**: Memeriksa ekstensi `.pdf` dan header biner `%PDF-`. Jika tidak valid, tolak dengan pesan `"Format file tidak didukung. Gunakan file PDF"`.
2. **Validasi Header 7 Kolom Wajib (`KF-01`, `KF-03`, `BBT-05`)**: Memindai teks header tabel pada halaman awal PDF untuk memverifikasi keberadaan token kolom:
   $$\mathcal{C}_{\text{wajib}} = \{\texttt{TANGGAL}, \texttt{REF\#}, \texttt{KODE}, \texttt{MASUK}, \texttt{KELUAR}, \texttt{HARGA}, \texttt{QTY}\}$$
   Jika ada kolom yang hilang, hentikan proses dan kembalikan daftar eksplisit nama kolom yang tidak sesuai.
3. **Ekstraksi Multi-Halaman Berbasis *Word Bounding Box***: Mengabaikan baris header berulang (`KOPMEN`, `STOCK KONTROL`, `TANGGAL :`, `Tgl cetak`, `Hal :`, `NO. TANGGAL`), mengekstrak header item (barcode 10–15 digit, nama, kategori, satuan), dan memetakan baris transaksi dengan 7 kode valid.

### 4.2. Tahap 3–4: Staging, Deduplikasi, dan Deteksi *Void*
1. **Deduplikasi Berkas (`KF-01`, `BBT-07`)**: Menghitung `SHA-256` berkas PDF dan mencocokkannya dengan `log_unggah_dokumen."FileHash"`. Jika sudah ada, tahap *preview* menandai `is_duplicate = true` (menonaktifkan tombol simpan) dan tahap *commit* menolak penyimpanan sebelum menulis baris fakta apa pun.
2. **Deteksi Transaksi *Void* (`BBT-06`)**:
   * Pola utama: **3 baris berurutan** pada kombinasi `(KODE_ITEM, REF#)` yang sama ditandai `Void = True`.
   * Penanganan *edge case* pembatalan ganda pada dataset riil (grup `(KODE_ITEM, REF#)` berurutan dengan ukuran $> 3$ yang mengandung baris pembalik `KELUAR < 0`): setiap pasangan baris pembalik (`+q`, `-q`, `NaN`) ditandai `Void = True` sehingga tidak pernah ada baris `SALE` non-void dengan `JumlahTerjual < 0`.

### 4.3. Tahap 5–6: Transformasi, *Enrichment*, dan *Bulk Load* Atomik
1. **Normalisasi 13 Kategori Barang**: Memetakan kode varian (`PAN2 -> Pangan`, `RUP2 -> Rupa-rupa`, `SAN2 -> Sandang`, `LIS2 -> Alat Listrik`, `TUL2 -> Alat Tulis`, beserta 13 kode induk lainnya).
2. **Penanganan Item Dihapus**: Item dengan `StatusDihapus = True` (`4.813` item) diisi label `"Tidak Diketahui"` pada `NamaProduk`, `Kategori`, dan `Satuan`.
3. **Rekonsiliasi `SALDO` (`KF-04`, `BBT-18`)**: Baris berkode `SALDO` dipisahkan (tidak dimuat ke `Fact_Stok`), lalu dibandingkan terhadap `QTY` transaksi terakhir masing-masing item untuk menghasilkan laporan rekonsiliasi.
4. **Lookup Harga Beli (*Last Cost*), Normalisasi Harga Bundel, & Prakalkulasi (Vectorized `pandas`)**:
   * Data diurutkan per `(KODE_ITEM, Tanggal, NO_URUT)`.
   * `real_cost` (modal riil) diambil dari `HARGA` transaksi `TRF+` terakhir sebelum tanggal `SALE` (dengan *fallback* `OPN`/`ADJ+` jika belum ada `TRF+` sebelumnya).
   * **Normalisasi Anomali Harga Bundel (`normalize_bundle_sale_prices`, 2-Tingkat)**: Mengevaluasi baris `SALE` non-void dengan `KELUAR >= 4` dan `HARGA > 0` menggunakan pembagi bulat eksak $d \ge 4$ dari `KELUAR` (`KELUAR % d == 0`) agar mencakup transaksi 1 bundel maupun multi-bundel (misalnya `KELUAR = 48/72` dengan $d = 24$, atau `KELUAR = 34/119` dengan $d = 17$):
     * **Tier 1 (Acuan Median `SALE`)**: Jika $\texttt{HARGA} \ge 3{,}5 \times \text{median}_{\text{SALE}}$, pilih $d$ dengan $|\text{HARGA}/d - \text{median}_{\text{SALE}}| / \text{median}_{\text{SALE}} \le 0{,}30$ (memprioritaskan harga satuan grosir $\le 1{,}05 \times \text{median}_{\text{SALE}}$, ukuran kemasan standar `{4, 5, 6, 8, 10, 12, 16, 20, 24, 30, 36, 40, 48, 50, 60, 72, 100}`, dan galat relatif terkecil).
     * **Tier 2 (Acuan Modal Riil untuk Item 100% Bundel)**: Jika Tier 1 tidak aktif, $\text{real\_cost} > 0$, $\texttt{HARGA} \ge 3{,}5 \times \text{real\_cost}$, dan $\text{median}_{\text{SALE}} \ge 3{,}5 \times \text{median}_{\text{cost}}$, pilih $d$ dengan $0{,}95 \le (\texttt{HARGA}/d)/\text{real\_cost} \le 1{,}80$ (memprioritaskan kemasan standar dan kedekatan rasio $1{,}15$).
     * Baris ternormalisasi mengisi `HargaJualSatuan = round(HARGA / d, 2)`, `AnomaliHargaBundel = True`, dan `FaktorBundel = d`, tanpa mengubah kolom `HARGA_NUM` mentah milik `Fact_Stok`. Ringkasan jumlah baris ternormalisasi dicatat ke `log_unggah_dokumen."Pesan"`.
   * **Fallback Prioritas 3 `HargaBeliSatuan`**: Dilakukan **setelah** normalisasi bundel memakai `HargaJualSatuan` ternormalisasi (`real_cost.fillna(HargaJualSatuan).fillna(0.0)`) dengan `LabaKotor = 0` agar tidak memicu laba negatif palsu.
   * Prakalkulasi pada `Fact_Penjualan`:
     $$\text{TotalHargaJual} = \begin{cases} (\text{JumlahTerjual} / d) \times \text{HARGA}_{\text{bundel}} & \text{jika } \texttt{AnomaliHargaBundel} = \text{True} \\ \text{JumlahTerjual} \times \text{HargaJualSatuan} & \text{selainnya} \end{cases}$$
     $$\text{LabaKotor} = \begin{cases} \text{TotalHargaJual} - (\text{JumlahTerjual} \times \text{HargaBeliSatuan}) & \text{jika } \text{real\_cost} \text{ tersedia} \\ 0 & \text{jika menggunakan fallback Prioritas 3} \end{cases}$$
5. **Pemuatan Atomik & Cepat**: Menggunakan `psycopg2.extras.execute_values` (`page_size=5000`) untuk `Dim_Waktu`, `Dim_Produk` (SCD Tipe 2), `Fact_Penjualan`, dan `Fact_Stok` dalam satu transaksi PostgreSQL dengan *rollback* otomatis jika gagal. Setelah ETL berhasil, *pipeline* otomatis memicu tahap segmentasi *K-Means* (Gambar 3.1).

---

## 5. Spesifikasi Mesin Analitik OLAP (Subbab 3.2.6, Tabel 3.7)

Kueri OLAP dijalankan di sisi *server* atas *conformed dimensions* **`Dim_Waktu`** (`Tahun -> Bulan -> Tanggal`, kuartal diturunkan dari `Bulan`) dan **`Dim_Produk`** (`Kategori -> NamaProduk`) terhadap `Fact_Penjualan`.

### 5.1. Tiga Aturan Logika Global
1. **Eksklusi *Void***: `WHERE f."Void" = FALSE`.
2. **Eksklusi Item Tanpa Master Data**: `WHERE p."StatusDihapus" = FALSE` pada pemeringkatan produk dan perbandingan antarkategori.
3. **Parameterisasi Dinamis**: Seluruh filter `tahun`, `bulan`, multi-`kategori` (13 kategori), dan `search` diteruskan sebagai parameterized SQL (`$1, $2, ...`) untuk mencegah SQL Injection dan mendukung seluruh operasi OLAP (*Roll-up*, *Drill-down*, *Slice*, *Dice*).

### 5.2. Pemetaan Operasi OLAP

| Operasi | Hierarki / Dimensi | Komponen Visualisasi | Measures |
| :--- | :--- | :--- | :--- |
| **Roll-up** | `Tanggal -> Bulan -> Tahun`; `NamaProduk -> Kategori` | Grafik garis `Tren Penjualan per Bulan` & grafik batang horizontal `Penjualan per Kategori` | `SUM(TotalHargaJual)`, `SUM(JumlahTerjual)`, `SUM(LabaKotor)` |
| **Drill-down** | `Kategori -> NamaProduk`; `Bulan -> Tanggal` | Kartu `5 Barang Terlaris`, `5 Barang Tidak Laku`, `5 Barang Teruntung`, dan tabel `Data Transaksi Penjualan` | `SUM(JumlahTerjual)`, `SUM(LabaKotor)`, rincian `HargaJualSatuan`, `TotalHargaJual` |
| **Slice** | Satu nilai dimensi (`Bulan`/`Tahun` atau 1 `Kategori`) | Kartu KPI bulanan Beranda & pembaruan seluruh visualisasi Penjualan | `SUM(JumlahTerjual)`, `SUM(TotalHargaJual)`, `SUM(LabaKotor)` |
| **Dice** | Kombinasi `Dim_Waktu` + multi-`Dim_Produk.Kategori` | Grafik batang berkelompok `Perbandingan Penjualan per Kategori` (3 bulan terakhir; default Top 5 kategori / sesuai filter) & tabel transaksi | `SUM(TotalHargaJual)`, `SUM(JumlahTerjual)`, `SUM(LabaKotor)` |

---

## 6. Spesifikasi Segmentasi Stok *K-Means Clustering* (Subbab 3.2.7 & 3.3.1)

### 6.1. Agregasi Lintas Fakta — 5 Fitur per Item per Tahun (Tabel 3.8)
Satu titik data = satu item aktif per tahun kalender (`Dim_Produk` dengan `Aktif = TRUE`).

| No | Fitur | Rumus Agregasi | Peran |
| :-: | :--- | :--- | :--- |
| 1 | **`StokBuka`** | $\sum \texttt{Fact\_Stok.Jumlah}$ untuk kode `OPN` | Posisi persediaan awal tahun |
| 2 | **`StokMasuk`** | $\sum \texttt{Fact\_Stok.Jumlah}$ untuk kode `TRF+`, `ADJ+` | Volume pengisian ulang persediaan |
| 3 | **`StokKeluar`** | $\sum \texttt{Fact\_Penjualan.JumlahTerjual (Void=FALSE)} + \sum \texttt{Fact\_Stok.Jumlah (TRF-, ADJ-)}$ | Intensitas perputaran & permintaan |
| 4 | **`StokTutup`** | Nilai `QtyBerjalan` / `SaldoAkhir` pada transaksi non-void paling akhir periode berjalan | Sisa persediaan mengendap akhir periode |
| 5 | **`StockoutDays`** | Jumlah hari kalender dalam periode tahun berjalan ketika posisi stok berjalan harian $\le 0$ (dihitung lintas `Fact_Stok` + `Fact_Penjualan` menggunakan *carry-forward* interval tanggal transaksi) | Menangkap bias kekosongan stok dan kesenjangan temporal $> 30$ hari |

### 6.2. Pra-pemrosesan, Normalisasi, *Multi-Run K-Means*, dan Evaluasi (Manual NumPy merujuk `scikit-learn`)
1. **Data Cleaning**: Hapus duplikasi per `(IDProduk, Tahun)`, imputasi nilai kosong menjadi `0`, kecualikan item `StatusDihapus = TRUE` (`4.813` item), dan kecualikan item pasif tanpa pergerakan (`StokBuka = 0`, `StokMasuk = 0`, `StokKeluar = 0`, `StokTutup = 0`).
2. **Guard Kecukupan Data (Gambar 3.1)**: Jika jumlah item aktif hasil *cleaning* $< 3$, hentikan klasterisasi dan kembalikan status `"insufficient_data"` (data DW tetap tersimpan).
3. **Outlier Detection & Handling (*Winsorizing* P1–P99)**: Tangani nilai ekstrem ritel yang *right-skewed* dengan membatasi nilai fitur pada rentang persentil ke-1 hingga ke-99 (`P1–P99`), terkalibrasi menghasilkan *Silhouette Coefficient* `0,5377` ($\ge 0{,}5$) dan DBI `0,7636` pada dataset aktual `217.036` baris (lebih optimal dibanding pemotongan IQR 1,5x yang menghasilkan `Silhouette = 0,3606`).
4. **Min-Max Normalization (`MinMaxScaler` manual NumPy merujuk `sklearn.preprocessing.MinMaxScaler`)**:
   $$x'_{ij} = \frac{x_{ij} - x_{j,\min}}{x_{j,\max} - x_{j,\min}} \in [0, 1]$$
5. **Multi-Run K-Means (`KMeans` manual NumPy merujuk `sklearn.cluster.KMeans`: `k-means++`, Lloyd vectorized, `n_clusters=3`, `n_init=10`, `tol=1e-4`, `random_state=42`)**: Pilih konfigurasi dengan nilai *Within-Cluster Sum of Squares* (WCSS / `inertia_`) terendah dari 10 inisialisasi independen.
6. **Pelabelan FSN Otomatis**: Urutkan 3 sentroid berdasarkan intensitas perputaran (`StokKeluar` naik): terendah = `Non-Moving`, menengah = `Slow-Moving`, tertinggi = `Fast-Moving`.
7. **Evaluasi Validitas Internal (manual NumPy tervectorisasi merujuk `sklearn.metrics`)**:
   * **Silhouette Coefficient** (`silhouette_score`, target global $\ge 0{,}5$; $> 0{,}7$ kuat).
   * **Davies-Bouldin Index** (`davies_bouldin_score`, semakin mendekati $0$ semakin baik).
8. **Persistensi**: Simpan hasil per item ke `segmentasi_stok` dan simpan metrik + sentroid 5 fitur (skala `0–1` & asli) ke `evaluasi_klaster` secara atomik.

---

## 7. Keamanan Sesi & Kontrak API Routes Next.js 16 (Subbab 3.2.3.b)

### 7.1. Mekanisme Autentikasi & Kedaluwarsa Sesi (`KF-06`, `KNF-02`, `KNF-03`, `BBT-03`)
* **Signed Cookie (`ksu_session_token`)**: Format `<base64url(payload)>.<hmac_sha256_hex>` ditandatangani menggunakan `SESSION_SECRET` dan diverifikasi dengan `crypto.timingSafeEqual`. Atribut cookie: `httpOnly: true`, `sameSite: 'lax'`, `path: '/'`, `secure` pada production.
* **Sliding Inactivity Timeout 30 Menit (`1800` detik)**: Payload menyimpan `lastActivity` (epoch ms). Setiap permintaan API/halaman yang valid memperbarui `lastActivity` dan cookie. Jika `Date.now() - lastActivity > 1800_000`, cookie dihapus dan API mengembalikan `401` `{ success: false, code: 'SESSION_EXPIRED', error: 'Sesi telah berakhir' }` sedangkan `src/proxy.ts` mengarahkan ke `/login?expired=1`.
* **Isolasi Server-Side (`KNF-03`)**: Seluruh koneksi PostgreSQL (`src/lib/db.ts` dengan global singleton `Pool`) dan eksekusi subprocess Python (`src/lib/serviceRunner.ts` menunjuk ke `services/.venv`) hanya berjalan di sisi server.

### 7.2. Daftar Endpoint API Routes

| Endpoint | Metode | Parameter / Payload | Respons Utama | Kebutuhan |
| :--- | :---: | :--- | :--- | :---: |
| `/api/auth/login` | `POST` | `{ username, password }` | Set signed cookie & `{ success, user }` atau `401` `"Kredensial tidak valid"` | `KF-06`, `BBT-01`, `BBT-02` |
| `/api/auth/logout` | `POST` | — | Hapus cookie sesi & `{ success: true }` | `KF-06` |
| `/api/auth/me` | `GET` | Cookie sesi | `{ success, user, expiresAt }` + refresh sliding timeout, atau `401` `"Sesi telah berakhir"` | `KNF-02`, `BBT-03` |
| `/api/dashboard/summary` | `GET` | `?bulan=&tahun=` | `hasData`, `negativeStock`, 4 KPI bulanan (termasuk `totalLabaKotor` & `satuan` dinamis), `mom` (persentase *month-over-month*), `insights` (*rule-based*), `penjualanPerKategori` (13 kategori), `segmentasiStok` (FSN), `availableYears` | `KF-05`, `KF-07`, `KF-08`, `BBT-14` |
| `/api/olap/sales` | `GET` | `?bulan=&tahun=&kategori=&search=&sortBy=&sortDir=&leastMode=&page=&pageSize=` | `hasData`, `marginSummary`, `insights`, `leastMode` (`sold` / `zero`), `top5Terlaris`, `top5TidakLaku`, `top5Teruntung` (dengan `satuan`), `trenPenjualan` (12 bln), `perbandinganKategori` (3 bln), `transaksi` berpaginasi & terurut server-side (termasuk `hargaBeliSatuan`), `categories` | `KF-07`, `KNF-01`, `BBT-09`–`BBT-12`, `BBT-20` |
| `/api/clustering/stock` | `GET` | `?bulan=&tahun=&kategori=&klaster=&search=&negativeOnly=&sortBy=&sortDir=&detailSortBy=&detailSortDir=&detailPreset=&detailSearch=&detailPage=&detailPageSize=&page=&pageSize=` | `hasData`, `evaluasi` (`Silhouette`, `DBI`, `WCSS`, `isValid`), `actionableCounts`, `fsnRecommendations`, `insights`, `top5PerCluster`, `scatterPoints`, `sentroidNormalized`, `sentroidOriginal`, `detailKlaster` berpaginasi/terurut/preset (`all`, `fast_stockout`, `non_overstock`), `riwayatMutasi` berpaginasi & terurut server-side (termasuk `stokSebelum` dengan `NULLS LAST` untuk `OPN`) | `KF-05`, `KF-08`, `BBT-13`–`BBT-17`, `BBT-21` |
| `/api/upload/preview` | `POST` | `multipart/form-data` (`files[]` tunggal / *batch*) | Validasi `.pdf`, cek deduplikasi, ekstraksi `pdfplumber`, return `batchId`, `files[]`, `missingColumns`, `voidCount`, `negativeQtyCount`, `previewRows` | `KF-01`, `KF-03`, `KF-05`, `BBT-04`–`BBT-08` |
| `/api/upload/commit` | `POST` | `{ batchId }` | Jalankan ETL penuh + rekonsiliasi `SALDO` + auto-trigger *K-Means*, return ringkasan muat DW & evaluasi klaster | `KF-02`, `KF-04`, `KF-08`, `BBT-18`, `BBT-19`, `BBT-21` |
| `/api/upload/history` | `GET` | `?sortBy=&sortDir=&page=&pageSize=` | Daftar `log_unggah_dokumen` (`namaFile`, `tanggalUnggah`, `cakupanKategori`, `status`, `jumlahBaris`) berpaginasi & terurut server-side | `KF-01`, `BBT-07` |

### 7.3. Modul Utilitas *Server-Side Sorting* & *Rule-Based Insights* (*Read-Only*)
* **`src/lib/sorting.ts`**: Menyediakan `resolveOrderBy()` berbasis *whitelist* statis per tabel agar parameter `sortBy`/`sortDir` dari pengguna tidak pernah masuk langsung ke klausa SQL `ORDER BY`, mendukung `NULLS LAST` (untuk `stokSebelum` pada kode `OPN`) serta *tie-breaker* deterministik demi stabilitas paginasi, plus helper *client-side* `getNextSort()` (klik kolom baru mulai `DESC`, klik ulang beralih ke `ASC`).
* **`src/lib/insights.ts`**: Menyediakan fungsi murni deterministik (`buildDashboardInsights`, `buildSalesInsights`, `buildStockInsights`, `getFsnRecommendations`) yang menghitung narasi *insight* di sisi *server* tanpa menambah beban migrasi skema maupun operasi tulis pada *Data Warehouse*.
