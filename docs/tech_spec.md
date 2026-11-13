# TECHNICAL SPECIFICATION DOCUMENT (TECH SPEC)
**Sistem Business Intelligence dengan Metode OLAP dan K-Means Clustering untuk Analisis Penjualan dan Segmentasi Stok Barang pada KSU SIDI Mart**

---

## 1. Pendahuluan dan Ikhtisar Teknis

### 1.1. Tujuan Dokumen
Dokumen Spesifikasi Teknis (*Technical Specification*) ini menerjemahkan kebutuhan fungsional (`KF-01` s.d. `KF-07`) dan kebutuhan non-fungsional (`KNF-01` s.d. `KNF-03`) dari *Product Requirements Document* (PRD) menjadi rancangan rekayasa perangkat lunak, skema basis data, spesifikasi *pipeline* pemrosesan data, rumusan matematis algoritma pembelajaran mesin, serta kontrak antarmuka pemrograman aplikasi (*API Contract*).

### 1.2. Metodologi Rekayasa Sistem
Pengembangan sistem mengikuti siklus hidup pengembangan perangkat lunak **Waterfall** (Syarif & Pratama, 2021) dan metodologi perancangan *data warehouse* **Nine Step Kimball Methodology** (Kimball & Ross, 2010; Uddin dkk., 2024) yang dilaksanakan secara sekuensial:
1. **Analisis Kebutuhan Sistem**: Pemetaan kebutuhan fungsional, non-fungsional, dan aturan logika bisnis dari hasil audit $217.036$ baris data transaksi POS KSU SIDI Mart periode Januari–Desember 2024.
2. **Perancangan Sistem**: Perancangan arsitektur *Galaxy Schema Data Warehouse*, *pipeline* ETL, kueri multidimensional OLAP, alur *K-Means Clustering*, pemodelan UML (*Use Case* dan *Activity Diagram*), serta perancangan antarmuka (*wireframe* 5 halaman utama).
3. **Implementasi Sistem**: Pengodean terpisah antara layanan pemrosesan data berbasis Python (`pdfplumber`, `pandas`, `scikit-learn`), layanan web & *middleware* berbasis Node.js (`Next.js`), serta manajemen *data warehouse* berbasis `PostgreSQL`.
4. **Pengujian Sistem**: Verifikasi fungsionalitas dan performa melalui skenario *Black Box Testing* (`BBT-01` s.d. `BBT-21`) dan validasi pengguna melalui *User Acceptance Testing* (UAT).

---

## 2. Arsitektur Sistem dan Spesifikasi Lingkungan (*System Architecture*)

### 2.1. Spesifikasi Lingkungan Eksekusi dan Tumpukan Teknologi (*Tech Stack*)
Sesuai Subbab 7.4 pada dokumen proposal, sistem diimplementasikan dan diuji pada lingkungan pengembangan lokal (*local development environment*) dengan rincian komponen teknis sebagai berikut:

| Lapisan Sistem | Teknologi / Pustaka | Spesifikasi Peran Teknis |
| :--- | :--- | :--- |
| **IDE & Lingkungan Kerja** | Visual Studio Code | Editor kode sumber utama yang dijalankan pada mesin pengembang berspesifikasi standar. |
| **Client-Side (Presentation)** | Next.js (React / Node.js) | Merender $5$ halaman antarmuka pengguna (*Login*, *Beranda*, *Penjualan*, *Stok Barang*, *Tambah Data*), tabel interaktif, penanda visual anomali, dan komponen grafik (*chart*). |
| **Server-Side Middleware** | Next.js *API Routes* (Node.js) | Mengisolasi koneksi basis data agar kredensial dan kueri SQL tidak pernah terekspos ke *client-side* (`KNF-02`), mengelola autentikasi sesi, serta memicu eksekusi skrip Python di latar belakang (*background process*). |
| **Ekstraksi Dokumen** | Python (`pdfplumber`) | Mengekstraksi tabel teks terstruktur dari dokumen PDF multi-halaman laporan *stock control* POS KSU SIDI Mart serta membuang baris *header* berulang di setiap halaman. |
| **Mesin ETL & Preprocessing** | Python (`pandas`) | Menangani *data cleaning*, deduplikasi dokumen, deteksi transaksi *void*, pemetaan $7$ kode transaksi, eksklusi item tanpa *master data*, serta *feature selection* dan *outlier handling*. |
| **Mesin Machine Learning** | Python (`scikit-learn`) | Menjalankan normalisasi *Min-Max*, algoritma *Multi-Run K-Means Clustering* ($k = 3$, $\text{n\_init} = 10$), serta kalkulasi *Silhouette Coefficient* dan *Davies-Bouldin Index* (DBI). |
| **DBMS & Data Warehouse** | PostgreSQL | Menyimpan struktur *Galaxy Schema* (`Fact_Stok`, `Fact_Penjualan`, dan dimensi terkonformasi), tabel `segmentasi_stok`, serta mengeksekusi kueri agregasi OLAP. |

### 2.2. Diagram Arsitektur Komponen dan Aliran Data Teknis
```mermaid
flowchart TB
    subgraph ClientLayer["Client-Side Layer (Browser - Next.js UI)"]
        P1["Halaman Login"]
        P2["Halaman Beranda"]
        P3["Halaman Penjualan (OLAP)"]
        P4["Halaman Stok Barang (K-Means)"]
        P5["Halaman Tambah Data (PDF Upload & Preview)"]
    end

    subgraph ServerLayer["Server-Side Layer (Node.js - Next.js API Routes)"]
        API_Auth["/api/auth/*\nAutentikasi & Manajemen Sesi"]
        API_Upload["/api/upload & /api/etl\nValidasi File & Orkestrasi Pipeline"]
        API_OLAP["/api/olap/*\nEksekusi Kueri Slice, Dice, Drill-Down"]
        API_Stock["/api/clustering/*\nPengambilan Data Segmentasi & Riwayat Stok"]
    end

    subgraph PythonWorker["Data Processing & ML Layer (Python Runtime)"]
        Mod_Extract["Extractor Module (pdfplumber)\n- Validasi 7 Kolom Wajib\n- Stripping Header Berulang\n- Deteksi 3 Baris REF# Sama (Void)"]
        Mod_ETL["ETL Pipeline Module (pandas)\n- Pemetaan 7 Kode Transaksi\n- Rekonsiliasi SALDO\n- Eksklusi 4.813 Item Non-Master\n- Transformasi Surrogate Key"]
        Mod_KMeans["Clustering Module (scikit-learn)\n- Cross-Fact Aggregation\n- Cleaning, Feature Selection, Outlier Handling\n- Min-Max Normalization\n- K-Means (k=3, n_init=10)\n- Evaluasi Silhouette & DBI"]
    end

    subgraph StorageLayer["Data Storage & Data Warehouse Layer (PostgreSQL)"]
        DW_Dim[("Conformed Dimensions:\n- Dim_Waktu\n- Dim_Produk\n- Dim_JenisTransaksi")]
        DW_Fact[("Fact Tables (Galaxy Schema):\n- Fact_Penjualan\n- Fact_Stok")]
        DW_Seg[("Analytical & ML Table:\n- segmentasi_stok\n- log_unggah_dokumen")]
    end

    P1 <--> API_Auth
    P2 <--> API_OLAP
    P2 <--> API_Stock
    P3 <--> API_OLAP
    P4 <--> API_Stock
    P5 <--> API_Upload

    API_Upload -->|"Spawn Process / Trigger"| Mod_Extract
    Mod_Extract -->|"DataFrame Mentah + Flag Void"| Mod_ETL
    Mod_ETL -->|"Bulk Insert / Upsert"| DW_Dim
    Mod_ETL -->|"Bulk Insert Fact"| DW_Fact
    DW_Fact -->|"Cross-Fact SQL Query"| Mod_KMeans
    DW_Dim -->|"Join Conformed Dimensions"| Mod_KMeans
    Mod_KMeans -->|"Simpan Atribut, Label Klaster & Metrik"| DW_Seg

    API_Auth <--> StorageLayer
    API_OLAP <-->|"Kueri Analitis (< 5 detik)"| DW_Fact
    API_OLAP <--> DW_Dim
    API_Stock <--> DW_Seg
    API_Stock <--> DW_Fact
```

---

## 3. Perancangan Data Warehouse (*Galaxy Schema*)

Berdasarkan Subbab 6.1.3, 6.1.4, dan 7.3.3 pada proposal, *data warehouse* dirancang menggunakan metode **Nine Step Kimball Methodology** dengan arsitektur **Galaxy Schema** (*Fact Constellation*). Skema ini menggunakan dua tabel fakta yang berbagi tabel dimensi terkonformasi (*conformed dimensions*) dan dihubungkan menggunakan *surrogate key* bertipe integer (`INT`) untuk mengoptimalkan performa *join* pada kueri OLAP dan *cross-fact query*.

### 3.1. Diagram Skema Hubungan Entitas (*Galaxy Schema ERD*)
```mermaid
erDiagram
    Dim_Waktu ||--o{ Fact_Penjualan : "IDWaktu"
    Dim_Waktu ||--o{ Fact_Stok : "IDWaktu"
    Dim_Produk ||--o{ Fact_Penjualan : "IDProduk"
    Dim_Produk ||--o{ Fact_Stok : "IDProduk"
    Dim_JenisTransaksi ||--o{ Fact_Stok : "IDJenisTransaksi"
    Dim_Produk ||--o| segmentasi_stok : "IDProduk"

    Dim_Waktu {
        INT IDWaktu PK "Surrogate Key"
        DATE Tanggal "Tanggal Transaksi"
        INT Hari "1-31"
        INT Bulan "1-12"
        VARCHAR NamaBulan "Januari-Desember"
        INT Kuartal "1-4"
        INT Tahun "Tahun Kalender (2024)"
    }

    Dim_Produk {
        INT IDProduk PK "Surrogate Key"
        VARCHAR KodeItem "Natural Key dari POS"
        VARCHAR NamaProduk "Nama Produk (NULL jika dihapus)"
        VARCHAR Kategori "13 Kategori Barang"
        VARCHAR Satuan "Satuan Barang"
        BOOLEAN IsMasterDeleted "TRUE jika termasuk 4.813 item terhapus"
    }

    Dim_JenisTransaksi {
        INT IDJenisTransaksi PK "Surrogate Key"
        VARCHAR KodeTransaksi "OPN, SALDO, SALE, TRF+, TRF-, ADJ+, ADJ-"
        VARCHAR JenisPergerakan "Buka, Masuk, Keluar, Rekonsiliasi"
        TEXT Deskripsi "Keterangan Logika Bisnis"
    }

    Fact_Penjualan {
        BIGINT IDPenjualan PK "Surrogate Key"
        INT IDWaktu FK "Ref ke Dim_Waktu"
        INT IDProduk FK "Ref ke Dim_Produk"
        VARCHAR NoReferensi "REF# dari dokumen PDF"
        INT JumlahTerjual "Nilai kolom KELUAR pada kode SALE"
        NUMERIC HargaJualSatuan "Nilai kolom HARGA pada kode SALE"
        NUMERIC TotalPendapatan "JumlahTerjual * HargaJualSatuan"
        NUMERIC EstimasiKeuntungan " Pendapatan dikurangi modal"
        INT SaldoAkhir "Nilai kolom QTY setelah transaksi"
        BOOLEAN Void "TRUE jika terdeteksi pola 3 baris REF# sama"
    }

    Fact_Stok {
        BIGINT IDStok PK "Surrogate Key"
        INT IDWaktu FK "Ref ke Dim_Waktu"
        INT IDProduk FK "Ref ke Dim_Produk"
        INT IDJenisTransaksi FK "Ref ke Dim_JenisTransaksi"
        VARCHAR NoReferensi "REF# dari dokumen PDF"
        INT Jumlah "Nilai MASUK atau KELUAR sesuai kode"
        NUMERIC HargaModalSatuan "Nilai kolom HARGA (Modal/Beli)"
        INT SaldoAkhir "Nilai kolom QTY setelah transaksi"
        BOOLEAN Void "Status pembatalan transaksi"
    }

    segmentasi_stok {
        INT IDSegmentasi PK "Surrogate Key"
        INT IDProduk FK "Ref ke Dim_Produk (One Item per Year)"
        INT Tahun "Tahun Agregasi (2024)"
        INT StokBuka "SUM(Jumlah) WHERE JenisPergerakan = Buka"
        INT StokMasuk "SUM(Jumlah) WHERE JenisPergerakan = Masuk"
        INT StokKeluar "SUM(Stok.Jumlah Keluar) + SUM(Penjualan.JumlahTerjual)"
        INT StokPenyesuaian "Akumulasi Penyesuaian Manual"
        INT StokTutup "Saldo Penutup Akhir Periode"
        INT StockoutDays "COUNT(hari, QTY <= 0)"
        VARCHAR LabelKlaster "Fast-Moving, Slow-Moving, Non-Moving"
    }
```

### 3.2. Spesifikasi Kamus Data (*Data Dictionary*)

1. **Tabel Dimensi `Dim_Produk`**:
   * Menyimpan $16.040$ item unik hasil ekstraksi.
   * Mencakup $13$ kategori barang: air mineral, alat rumah tangga, es krim (*frozen*), alat listrik, minyak goreng, obat-obatan, pangan, beras, rokok, rupa-rupa, sandang, susu bubuk, dan alat tulis.
   * Atribut `IsMasterDeleted` bernilai `TRUE` untuk $4.813$ item ($\approx 30\%$) yang telah dihapus dari *master data* sistem sumber sehingga tidak memiliki atribut nama, kategori, dan satuan.
2. **Tabel Dimensi `Dim_Waktu`**:
   * Mendukung operasi *drill-down* dan *roll-up* OLAP pada hierarki waktu (`Tahun` $\rightarrow$ `Kuartal` $\rightarrow$ `Bulan` $\rightarrow$ `Tanggal`) selama periode Januari–Desember 2024.
3. **Tabel Dimensi `Dim_JenisTransaksi`**:
   * Memetakan kode transaksi ke dalam kelompok pergerakan (`JenisPergerakan`: `'Buka'`, `'Masuk'`, `'Keluar'`, `'Rekonsiliasi'`) sesuai Gambar 7.5 dan Tabel 7.7.
4. **Tabel Fakta `Fact_Penjualan` & `Fact_Stok`**:
   * Memisahkan metrik penjualan komersial (`Fact_Penjualan`) dan pergerakan fisik gudang (`Fact_Stok`) sesuai rancangan *Galaxy Schema* (Gambar 7.2 dan Gambar 7.5).
5. **Tabel Analitik `segmentasi_stok`**:
   * Menyimpan hasil *cross-fact query* (Gambar 7.5) dengan granularitas **satu baris per item per tahun** (*one data point = one item per year*) beserta label hasil klasterisasi *K-Means*.

---

## 4. Spesifikasi Pipeline Ekstraksi PDF dan ETL (`pdfplumber` & `pandas`)

Berdasarkan Subbab 7.2, 7.3.3 (Gambar 7.3), dan 7.4, *pipeline* ETL dirancang untuk memproses $\sim 217.036$ baris transaksi dengan target waktu eksekusi $\le 15$ menit (`KF-02`, `BBT-19`).

### 4.1. Tahap 1: Validasi File dan Ekstraksi PDF (`pdfplumber`)
1. **Validasi Ekstensi File (`BBT-08`)**:
   * Memeriksa ekstensi dan *MIME type* (`application/pdf`). Jika tidak sesuai, kembalikan pesan: `"Format file tidak didukung. Gunakan file PDF"`.
2. **Deduplikasi File Unggahan (`BBT-07`)**:
   * Menghitung nilai *hash* `SHA-256` dari biner dokumen PDF dan mencocokkannya dengan tabel riwayat unggahan (`log_unggah_dokumen`). Jika *hash* sudah terdaftar, tolak penyimpanan dan tampilkan peringatan duplikasi data.
3. **Penanganan *Header* Berulang Multi-Halaman**:
   * Membaca setiap halaman PDF menggunakan `pdfplumber.open()`.
   * Mengidentifikasi baris *header* tabel pada halaman pertama dan mengabaikan (*strip*) baris *header* identik yang berulang pada halaman ke-$2$ hingga halaman terakhir.
4. **Validasi Struktur 7 Kolom Wajib (`KF-03`, `BBT-04`, `BBT-05`)**:
   * Memastikan eksistensi himpunan kolom wajib:
     $$\mathcal{C}_{\text{wajib}} = \{\texttt{TANGGAL}, \texttt{REF\#}, \texttt{KODE}, \texttt{MASUK}, \texttt{KELUAR}, \texttt{HARGA}, \texttt{QTY}\}$$
   * Apabila terdapat kolom dalam $\mathcal{C}_{\text{wajib}}$ yang hilang, proses dihentikan dan sistem mengembalikan daftar spesifik nama kolom yang tidak sesuai kepada pengguna.

### 4.2. Tahap 2: Transformasi, Deteksi Anomali, dan Logika 7 Kode Transaksi (`pandas`)

#### A. Algoritma Deteksi Baris *Void* (`BBT-06`)
Transaksi batal (*void*) diidentifikasi dari pola **tiga ($3$) baris berurutan yang memiliki nilai `REF#` sama** pada satu item:
* Dalam `pandas.DataFrame`, dilakukan pengelompokan atau pengecekan *rolling window* berdasarkan `KodeItem` dan `REF#`.
* Jika suatu `REF#` muncul tepat $3$ kali secara berurutan pada item yang sama:
  $$\text{Count}(\texttt{REF\#}_i) = 3 \implies \texttt{Void} = \texttt{True}$$
* Pada tahap pratinjau antarmuka (`Halaman Tambah Data`), baris dengan `Void == True` dirender menggunakan latar belakang kuning dan teks tercoret (*strikethrough*).
* Pada tahap agregasi OLAP dan *K-Means*, baris dengan `Void == True` dikecualikan (`WHERE Void = False`).

#### B. Aturan Pemetaan dan Kalkulasi 7 Kode Transaksi (`KF-04`, `BBT-18`)
Setiap baris transaksi dipetakan ke tabel fakta target dan jenis pergerakan berdasarkan nilai kolom `KODE`:

| Kode Transaksi | Makna Operasional | Jenis Pergerakan (`Gambar 7.5`) | Tabel Target & Aturan Kalkulasi Teknis |
| :---: | :--- | :---: | :--- |
| **`OPN`** | Stok pembuka awal periode | `'Buka'` | Masuk ke `Fact_Stok`. Nilai diambil dari saldo awal/masuk; berkontribusi pada atribut `StokBuka`. |
| **`SALDO`** | Baris saldo rekonsiliasi | `'Rekonsiliasi'` | **Hanya digunakan sebagai acuan rekonsiliasi** validasi kesesuaian `QTY` berjalan (`KF-04`, `BBT-18`); tidak dijumlahkan sebagai mutasi masuk maupun keluar. |
| **`SALE`** | Penjualan ritel kasir | `'Keluar'` | Masuk ke `Fact_Penjualan`. Kolom `KELUAR` mengurangi `QTY` dan dicatat sebagai `JumlahTerjual`; kolom `HARGA` adalah harga jual satuan. |
| **`TRF+`** | Transfer stok masuk | `'Masuk'` | Masuk ke `Fact_Stok`. Kolom `MASUK` menambah `QTY`; kolom `HARGA` adalah harga beli/modal saat itu. |
| **`TRF-`** | Transfer stok keluar ke gudang lain | `'Keluar'` | Masuk ke `Fact_Stok`. Kolom `KELUAR` mengurangi `QTY`; kolom `HARGA` adalah harga beli/modal saat itu. |
| **`ADJ+`** | Penyesuaian stok positif manual | `'Masuk'` | Masuk ke `Fact_Stok`. Kolom `MASUK` menambah `QTY`; kolom `HARGA` adalah harga beli/modal saat itu. |
| **`ADJ-`** | Penyesuaian stok negatif manual | `'Keluar'` | Masuk ke `Fact_Stok`. Kolom `KELUAR` mengurangi `QTY`; dicatat pada komponen keluar/penyesuaian. |

#### C. Aturan Penanganan Stok Negatif (`QTY < 0`) dan Item Non-Master
1. **Stok Negatif (`KF-07`)**: Baris transaksi dengan $\texttt{QTY} < 0$ **tidak** dibuang dan tidak menghentikan proses ETL. Nilai tersebut tetap dimuat ke basis data untuk memicu peringatan *banner* merah pada antarmuka serta dihitung dalam metrik `StockoutDays` ($\texttt{QTY} \le 0$).
2. **Item Terhapus dari *Master Data* (Subbab 7.2)**: Item yang tidak memiliki atribut nama dan kategori ($4.813$ item) ditandai dengan `IsMasterDeleted = TRUE`. Item ini tidak diperkaya secara otomatis dan **dikecualikan dari proses segmentasi stok** pada tahap *Data Cleaning* *K-Means*.

---

## 5. Spesifikasi Mesin Analitik OLAP (*Online Analytical Processing*)

Berdasarkan Subbab 6.1.6 dan Batasan Masalah poin (b), analisis OLAP mencakup tiga dimensi utama (**Waktu**, **Produk**, dan **Pembelian / Jenis Transaksi**) yang dieksekusi di atas PostgreSQL dengan waktu respons $< 5$ detik (`KNF-01`, `BBT-20`).

### 5.1. Operasi Multidimensional OLAP
1. **Operasi *Slice***:
   * Memilih satu nilai tetap pada satu dimensi untuk memotong kubus data, misalnya memilih satu `Tahun = 2024` atau satu `Kategori = 'Beras'`.
2. **Operasi *Dice***:
   * Memilih sub-kubus dengan menerapkan filter pada dua atau lebih dimensi secara bersamaan, misalnya:
     $$\text{Filter: } (\texttt{Dim\_Waktu.Bulan} \in [1, 6]) \land (\texttt{Dim\_Waktu.Tahun} = 2024) \land (\texttt{Dim\_Produk.Kategori} \in \{\text{'Beras'}, \text{'Minyak Goreng'}\})$$
3. **Operasi *Drill-Down* dan *Roll-Up***:
   * Navigasi agregasi dari tingkat tahunan $\leftrightarrow$ bulanan $\leftrightarrow$ harian, serta dari tingkat kategori barang ($13$ kategori) $\leftrightarrow$ item produk individual.

### 5.2. Spesifikasi Kueri Analitik Utama pada Dashboard Penjualan
* **5 Barang Terlaris (*Top 5 Best-Selling Items*)**:
  Mengurutkan produk aktif (`Void = FALSE`, `IsMasterDeleted = FALSE`) berdasarkan $\sum \texttt{JumlahTerjual}$ secara *descending* (`ORDER BY SUM(JumlahTerjual) DESC LIMIT 5`).
* **5 Barang Tidak Laku (*Bottom 5 Least-Selling Items*)**:
  Mengurutkan produk aktif berdasarkan $\sum \texttt{JumlahTerjual}$ terendah (`ORDER BY SUM(JumlahTerjual) ASC LIMIT 5`).
* **5 Barang Teruntung (*Top 5 Most Profitable Items*)**:
  Mengurutkan produk berdasarkan akumulasi margin keuntungan ($\sum (\texttt{HargaJualSatuan} - \texttt{HargaModalRataRata}) \times \texttt{JumlahTerjual}$) tertinggi (`DESC LIMIT 5`).

---

## 6. Spesifikasi Algoritma Segmentasi Stok (*K-Means Clustering*)

Berdasarkan Subbab 6.1.7 dan 7.3.4 (Gambar 7.4, 7.5, 7.6, dan 7.7), berikut adalah spesifikasi teknis dari *pipeline* segmentasi stok barang.

### 6.1. Alur *Cross-Fact Query* dan Agregasi per Item per Tahun (Gambar 7.5)
Satu *data point* didefinisikan sebagai **satu item (produk) per tahun**. Data diambil dari `Fact_Stok` dan `Fact_Penjualan` yang di-*join* melalui *conformed dimensions* `Dim_Waktu` dan `Dim_Produk` untuk membentuk tabel `segmentasi_stok` dengan formula agregasi berikut:
1. **`StokBuka`**:
   $$\text{StokBuka}_i = \sum (\texttt{Fact\_Stok.Jumlah}) \quad \text{di mana } \texttt{JenisPergerakan} = \text{'Buka'} \text{ (kode } \texttt{OPN}\text{)}$$
2. **`StokMasuk`**:
   $$\text{StokMasuk}_i = \sum (\texttt{Fact\_Stok.Jumlah}) \quad \text{di mana } \texttt{JenisPergerakan} = \text{'Masuk'} \text{ (kode } \texttt{TRF+}, \texttt{ADJ+}\text{)}$$
3. **`StokKeluar`**:
   $$\text{StokKeluar}_i = \sum_{\substack{\texttt{JenisPergerakan}=\text{'Keluar'} \\ (\texttt{TRF-}, \texttt{ADJ-})}} (\texttt{Fact\_Stok.Jumlah}) + \sum_{\substack{\texttt{Void}=\texttt{False} \\ (\texttt{SALE})}} (\texttt{Fact\_Penjualan.JumlahTerjual})$$
4. **`StokTutup`**:
   Nilai saldo penutup akhir tahun dari transaksi valid terakhir item $i$ pada periode tahun berjalan.
5. **`StockoutDays`** (*Lama Hari Stok Kosong*):
   $$\text{StockoutDays}_i = \text{COUNT}(\text{hari dalam setahun di mana } \texttt{QTY}_{i, \text{hari}} \le 0)$$

### 6.2. Tahap Pra-Pemrosesan Data Klasterisasi (Gambar 7.6)
Sebelum masuk ke tahap normalisasi, data dari tabel `segmentasi_stok` wajib melewati tiga sub-tahap pra-pemrosesan:
1. **Data Cleaning**:
   * Menghapus duplikasi baris `IDProduk` pada tahun yang sama.
   * Menangani nilai kosong (*handle missing values* / imputasi `0` pada komponen mutasi yang tidak memiliki transaksi).
   * **Eksklusi Item Dihapus**: Memfilter keluar seluruh item dengan `IsMasterDeleted == TRUE` ($4.813$ item).
   * **Eksklusi Item `QTY = 0`**: Memfilter keluar item tidak aktif yang memiliki seluruh pergerakan dan saldo bernilai $0$ sepanjang tahun.
2. **Feature Selection**:
   * Menetapkan vektor fitur berdimensi $m = 5$ untuk setiap item $x_i$:
     $$\mathbf{x}_i = [\text{StokBuka}_i, \text{StokMasuk}_i, \text{StokKeluar}_i, \text{StokTutup}_i, \text{StockoutDays}_i]$$
3. **Outlier Detection & Handling**:
   * Mengidentifikasi nilai ekstrem (*outlier*) pada kelima fitur menggunakan pendekatan distribusi kuartil (*Interquartile Range* / IQR) dan melakukan *handling* (*capping*/*winsorizing*) agar nilai pencilan ekstrem tidak menarik posisi sentroid secara menyimpang.

### 6.3. Normalisasi *Min-Max* (*Min-Max Normalization*)
Karena *K-Means* menghitung jarak menggunakan *Euclidean Distance*, perbedaan rentang nilai antar-fitur (misalnya volume `StokKeluar` dalam ribuan unit dibanding `StockoutDays` dalam rentang $0\text{--}365$ hari) wajib dinormalisasi ke dalam rentang $[0, 1]$ menggunakan rumus *Min-Max Normalization*:

$$x'_{ij} = \frac{x_{ij} - \min(\mathbf{x}_j)}{\max(\mathbf{x}_j) - \min(\mathbf{x}_j)}$$

Di mana $x_{ij}$ adalah nilai asli item ke-$i$ pada atribut ke-$j$, dan $x'_{ij} \in [0, 1]$ adalah nilai ternormalisasi.

### 6.4. Komputasi *Multi-Run K-Means Clustering* ($k = 3, \text{n\_init} = 10$)
1. **Penetapan Jumlah Klaster ($k = 3$)**:
   Berdasarkan landasan pengetahuan domain (*domain knowledge*) kerangka **FSN** (*Fast-Moving*, *Slow-Moving*, *Non-Moving*) (Sari dkk., 2026), jumlah klaster ditetapkan sebesar $k = 3$.
2. **Skema *Multi-Run* (`n_init = 10`)**:
   Algoritma *K-Means* dijalankan berulang sebanyak minimal $10$ kali (`n_init = 10` pada `sklearn.cluster.KMeans`) dengan inisialisasi pusat klaster (sentroid) awal yang berbeda untuk menguji kestabilan dan menghindari jebakan *local optima*.
3. **Iterasi Pengelompokan dan Pembaruan Sentroid**:
   * Hitung jarak *Euclidean* antara setiap vektor item ternormalisasi $\mathbf{x}'_i$ dengan masing-masing sentroid $\mathbf{c}_k$:
     $$d(\mathbf{x}'_i, \mathbf{c}_k) = \sqrt{\sum_{j=1}^{5} (x'_{ij} - c_{kj})^2}$$
   * Tempatkan setiap item ke klaster dengan jarak *Euclidean* terdekat.
   * Perbarui posisi sentroid $\mathbf{c}_k$ dengan menghitung rata-rata (*mean*) seluruh anggota klaster $C_k$:
     $$\mathbf{c}_k = \frac{1}{|C_k|} \sum_{\mathbf{x}'_i \in C_k} \mathbf{x}'_i$$
   * Ulangi iterasi hingga tidak ada perubahan anggota klaster atau penurunan nilai objektif *Within-Cluster Sum of Squares* ($\text{WCSS}$) mencapai batas konvergensi:
     $$\text{WCSS} = \sum_{k=1}^{3} \sum_{\mathbf{x}'_i \in C_k} \|\mathbf{x}'_i - \mathbf{c}_k\|^2$$
4. **Pemetaan Label Klaster FSN (`BBT-21`)**:
   Ketiga klaster yang terbentuk dipetakan secara otomatis ke label bisnis berdasarkan karakteristik nilai sentroidnya (khususnya `StokKeluar` dan perputaran stok):
   * **Fast-Moving**: Klaster dengan nilai sentroid `StokKeluar` dan `StokMasuk` tertinggi.
   * **Slow-Moving**: Klaster dengan tingkat pergerakan `StokKeluar` moderat/menengah.
   * **Non-Moving**: Klaster dengan nilai sentroid `StokKeluar` terendah/mendekati nol dan rasio pengendapan stok tinggi.

### 6.5. Metrik Evaluasi Validitas Internal Klaster
Kualitas hasil pengelompokan dievaluasi menggunakan dua metrik validitas internal sesuai Batasan Masalah poin (e):
1. **Silhouette Coefficient ($S$)**:
   Mengukur seberapa dekat suatu item dengan klasterya sendiri ($a(i)$) dibandingkan dengan klaster tetangga terdekat ($b(i)$):
   $$s(i) = \frac{b(i) - a(i)}{\max\{a(i), b(i)\}}, \quad S = \frac{1}{N} \sum_{i=1}^{N} s(i)$$
   Nilai $S \in [-1, 1]$, di mana nilai mendekati $+1$ menunjukkan kohesi internal dan separasi antar-klaster yang semakin baik.
2. **Davies-Bouldin Index ($\text{DBI}$)**:
   Mengukur rasio rata-rata kemiripan antara setiap klaster $i$ dengan klaster yang paling mirip dengannya $j$ berdasarkan dispersi intra-klaster ($\sigma_i, \sigma_j$) dan jarak antar-sentroid ($d(\mathbf{c}_i, \mathbf{c}_j)$):
   $$\text{DBI} = \frac{1}{k} \sum_{i=1}^{k} \max_{j \neq i} \left( \frac{\sigma_i + \sigma_j}{d(\mathbf{c}_i, \mathbf{c}_j)} \right)$$
   Nilai $\text{DBI} \ge 0$, di mana nilai yang semakin kecil (mendekati $0$) menunjukkan kualitas klasterisasi yang semakin optimal.

---

## 7. Spesifikasi API Routes Next.js (*Server-Side Endpoints*)

Seluruh komunikasi antara antarmuka pengguna (*client-side*) dan PostgreSQL wajib melewati *endpoint* *API Routes* berikut (`KNF-02`):

| Endpoint | Metode | Deskripsi Fungsional & Parameter | Kebutuhan Terkait |
| :--- | :---: | :--- | :---: |
| `/api/auth/login` | `POST` | Menerima payload `{ username, password }`, memvalidasi kredensial pengguna di PostgreSQL, dan mengembalikan token sesi *HTTP-only cookie* atau pesan `"Kredensial tidak valid"`. | `KF-01`, `BBT-01`, `BBT-02` |
| `/api/auth/logout` | `POST` | Menghapus sesi aktif pengguna dan mengarahkan kembali ke halaman *Login*. | `KF-01` |
| `/api/upload/preview` | `POST` | Menerima `multipart/form-data` berkas `.pdf`, memanggil modul `pdfplumber` untuk memvalidasi $7$ kolom wajib, mendeteksi baris *void*, dan mengembalikan JSON pratinjau data beserta status duplikasi dokumen. | `KF-03`, `BBT-04` s.d. `BBT-08` |
| `/api/upload/commit` | `POST` | Menjalankan *pipeline* ETL `pandas` penuh ke dalam tabel *Galaxy Schema* PostgreSQL serta memicu pembaruan agregasi `segmentasi_stok` dan *K-Means Clustering*. | `KF-02`, `KF-04`, `BBT-18`, `BBT-19` |
| `/api/dashboard/summary` | `GET` | Mengambil ringkasan metrik Halaman Beranda: daftar produk dengan stok negatif ($\texttt{QTY} < 0$), total penjualan bulanan, stok masuk/keluar bulanan, produk terlaris bulan ini, penjualan per kategori, dan distribusi proporsi $3$ klaster stok. | `KF-05`, `KF-06`, `KF-07` |
| `/api/olap/sales` | `GET` | Menerima *query params* `?bulan=&tahun=&kategori=` untuk operasi *slice*, *dice*, dan *drill-down* pada `Fact_Penjualan`. Mengembalikan 5 Barang Terlaris, 5 Barang Tidak Laku, 5 Barang Teruntung, grafik tren penjualan, dan tabel transaksi penjualan. | `KF-05`, `KNF-01`, `BBT-20` |
| `/api/clustering/stock` | `GET` | Menerima *query params* `?bulan=&tahun=&search=&klaster=` untuk mengambil hasil segmentasi *K-Means* (`Fast-Moving`, `Slow-Moving`, `Non-Moving`), koordinat sentroid, nilai *Silhouette Coefficient*, nilai DBI, dan tabel riwayat transaksi stok. | `KF-06`, `BBT-15`, `BBT-16`, `BBT-21` |

---

## 8. Spesifikasi Komponen Antarmuka dan Aturan Render Visual

Berdasarkan Subbab 7.3.6 (Gambar 7.15 dan halaman terkait), setiap halaman antarmuka memiliki spesifikasi teknis komponen sebagai berikut:

1. **Halaman Login (`/login`)**:
   * Komponen input teks `Username`, input `Kata Sandi` dengan fitur *toggle visibility* (ikon mata), tombol `Masuk`, dan komponen *alert* merah untuk menampilkan pesan `"Kredensial tidak valid"` (`BBT-02`).
2. **Halaman Beranda (`/`)**:
   * **Komponen *Alert Banner* Stok Negatif (`KF-07`)**: Dirender dengan latar warna merah (`#DC2626`) apabila kueri menemukan item dengan saldo terakhir $\texttt{QTY} < 0$, menampilkan jumlah dan nama produk secara eksplisit (contoh pada desain: *"2 produk saat ini memiliki stok di bawah nol: GULAKU PREMIUM 500G, SUNCO REF 1L"*).
   * **4 Kartu KPI Utama**: `PENJUALAN PER BULAN`, `STOK MASUK PER BULAN`, `STOK KELUAR PER BULAN`, dan `PRODUK TERLARIS BULAN INI`.
   * **Grafik Batang (*Bar Chart*)**: Visualisasi perbandingan `Penjualan per Kategori`.
   * **Grafik Donat (*Donut Chart*)**: Visualisasi `Segmentasi Stok` yang memuat jumlah item dan persentase untuk masing-masing klaster: *Fast-Moving* (Hijau), *Slow-Moving* (Oranye), dan *Non-Moving* (Merah).
3. **Halaman Penjualan (`/penjualan`)**:
   * Komponen *dropdown filter* multidimensi (`Bulan`, `Tahun`, `Kategori`), visualisasi *chart* 5 Barang Terlaris, 5 Barang Tidak Laku, 5 Barang Teruntung, grafik tren penjualan bulanan, dan tabel rincian penjualan dengan *server-side pagination*.
4. **Halaman Stok Barang (`/stok-barang`)**:
   * Kartu metrik kualitas klaster (*Silhouette Coefficient* & *Davies-Bouldin Index*), visualisasi sebaran klaster & perbandingan nilai sentroid, serta tabel riwayat transaksi stok dengan fitur filter periode (`BBT-15`) dan *search bar* kata kunci nama produk (`BBT-16`).
5. **Halaman Tambah Data (`/tambah-data`)**:
   * Komponen *dropzone* unggah berkas `.pdf`, tabel pratinjau hasil ekstraksi yang memberi kelas CSS `bg-yellow-100 line-through` pada baris berstatus `Void == True` (`BBT-06`), tombol `Simpan ke Database` yang hanya aktif jika validasi 7 kolom lulus (`BBT-04`), dan tabel riwayat unggahan dokumen.

---

## 9. Matriks Ketertelusuran Teknis dan Parameter Pengujian (*Testability Matrix*)

Tabel berikut memetakan setiap spesifikasi teknis terhadap skenario pengujian *Black Box* (Tabel 7.7) serta target performa sistem:

| ID Pengujian | Parameter Teknis yang Diverifikasi | Ambang Batas / Kriteria Lulus (*Pass Criteria*) |
| :---: | :--- | :--- |
| **BBT-01 & BBT-02** | Validasi autentikasi pengguna pada `/api/auth/login` | Kredensial valid mengaktifkan sesi dan membuka `/`; kredensial salah menampilkan `"Kredensial tidak valid"`. |
| **BBT-04 & BBT-05** | Parser `pdfplumber` pada pengecekan 7 kolom wajib | File dengan 7 kolom lengkap mengaktifkan tombol simpan; file dengan kolom kurang menampilkan nama kolom yang tidak sesuai (`KF-03`). |
| **BBT-06** | Deteksi pola 3 baris `REF#` berurutan yang sama | Baris transaksi *void* ditandai `Void = True` dan dirender dengan warna kuning + *strikethrough* pada pratinjau. |
| **BBT-07** | Pengecekan *hash* / identitas dokumen pada database | Sistem menolak unggahan ulang dokumen yang sama dan mencegah duplikasi baris di `Fact_Stok` & `Fact_Penjualan`. |
| **BBT-08** | Validasi ekstensi dokumen pada `/api/upload/preview` | File selain `.pdf` ditolak dengan pesan `"Format file tidak didukung. Gunakan file PDF"`. |
| **BBT-15 & BBT-16** | Parameter filter SQL `WHERE Bulan = ? AND Tahun = ? AND NamaProduk ILIKE ?` | Tabel riwayat stok menyaring baris secara akurat sesuai kombinasi bulan, tahun, dan kata kunci produk. |
| **BBT-18** | Pemetaan ketujuh kode transaksi (`OPN`, `SALDO`, `SALE`, `TRF+`, `TRF-`, `ADJ+`, `ADJ-`) | Seluruh kode diproses sesuai rumus mutasinya; `SALDO` hanya dipakai sebagai acuan rekonsiliasi (`KF-04`). |
| **BBT-19** | *Throughput* *pipeline* ekstraksi & ETL (`pdfplumber` + `pandas` + *bulk insert* PostgreSQL) | Pemrosesan $\sim 217.000$ baris transaksi selesai dalam waktu $\le 15$ menit pada lingkungan pengembang lokal (`KF-02`). |
| **BBT-20** | Waktu eksekusi kueri agregasi OLAP pada *Galaxy Schema* | Seluruh *endpoint* `/api/olap/*` dan *dashboard* merespons dalam waktu $< 5$ detik setelah data dimuat (`KNF-01`). |
| **BBT-21** | Eksekusi `sklearn.cluster.KMeans(n_clusters=3, n_init=10)` pada tabel `segmentasi_stok` | Menghasilkan tepat $3$ klaster (*Fast-Moving*, *Slow-Moving*, *Non-Moving*) beserta nilai *Silhouette Coefficient* dan DBI. |