# SYSTEM DESIGN DOCUMENT (`design.md`)

**Sistem Business Intelligence dengan Metode OLAP dan K-Means Clustering untuk Analisis Penjualan dan Segmentasi Stok Barang pada KSU SIDI Mart**

---

## 1. Ikhtisar Perancangan Sistem (*Design Overview*)

Dokumen Perancangan Sistem (*System Design Document*) ini menjabarkan rancangan arsitektural, pemodelan *Data Warehouse* multidimensional, alur *pipeline* ETL, rancangan algoritma *K-Means Clustering*, pemodelan perilaku sistem berbasis *Unified Modeling Language* (UML), serta spesifikasi desain antarmuka pengguna (*User Interface & User Experience*) secara komprehensif berdasarkan **Bab 7.3 Perancangan Sistem** pada Proposal Tugas Akhir.

Secara garis besar, sistem yang dikembangkan memiliki dua tampilan visualisasi analitik utama—yaitu visualisasi *dashboard* analisis penjualan (OLAP) dan visualisasi *dashboard* segmentasi stok barang (*K-Means Clustering*)—yang dilengkapi dengan halaman autentikasi (*login*), halaman beranda (*landing page* pemantauan cepat), serta halaman tambah data (*batch PDF extraction & preview*).

---

## 2. Perancangan Alur Umum Sistem (Subbab 7.3.2)

Berdasarkan **Gambar 7.1 (Perancangan Alur Umum Sistem)** pada proposal, alur kerja sistem dimulai dari proses autentikasi kredensial pengguna hingga penyajian visualisasi analitik dan pemrosesan unggahan data baru:

```mermaid
flowchart TD
    Start(["Mulai"]) --> LoginInput[/"Pengguna Login\n(Input Username & Kata Sandi)"/]
    LoginInput --> CheckAuth{"Kredensial\nSesuai?"}
    CheckAuth -- "Tidak" --> LoginInput
    CheckAuth -- "Ya" --> Beranda["Pindah ke Halaman Beranda\n(Ringkasan Penjualan, Stok & Peringatan Stok Negatif)"]

    Beranda --> MenuPenjualan{"Memilih Menu\nPenjualan?"}
    MenuPenjualan -- "Ya" --> PagePenjualan["Pindah ke Halaman Penjualan"]
    PagePenjualan --> DashPenjualan["Tampilkan Dashboard Analisis Penjualan\n(5 Terlaris, 5 Tidak Laku, 5 Teruntung, Grafik Tren)"]
    DashPenjualan --> HistPenjualan["Tampilkan Data Historis Penjualan\n(Filter Bulan, Tahun & Pencarian)"]
    HistPenjualan --> EndNode(["Selesai"])

    MenuPenjualan -- "Tidak" --> MenuStok{"Memilih Menu\nStok?"}
    MenuStok -- "Ya" --> PageStok["Pindah ke Halaman Stok Barang"]
    PageStok --> DashStok["Tampilkan Dashboard Segmentasi Stok\n(Silhouette, DBI, Fast/Slow/Non-Moving, Scatter & Sentroid)"]
    DashStok --> HistStok["Tampilkan Data Historis Stok\n(Filter Periode, Segmen & Pencarian)"]
    HistStok --> EndNode

    MenuStok -- "Tidak" --> MenuAdd{"Memilih Menu\nAdd Data?"}
    MenuAdd -- "Tidak" --> Beranda
    MenuAdd -- "Ya" --> UploadFile[/"Pengguna Unggah File PDF"/]
    UploadFile --> ValidFile{"Validasi Format &\nIntegritas File?"}
    ValidFile -- "Tidak" --> LogErr["Sistem Menolak dan Memberikan\nLog Error ke Pengguna"]
    LogErr --> MenuAdd

    ValidFile -- "Ya" --> ProcessETL["Proses ETL Dataset\n(Include Deteksi Kode Transaksi & Baris Void)"]
    ProcessETL --> CheckETL{"Proses ETL\nBerhasil?"}
    CheckETL -- "Tidak" --> LogErr
    CheckETL -- "Ya" --> ProcessOLAP["Data Diolah dengan Metode OLAP\n(Memperbarui Fakta & Dimensi)"]
    ProcessOLAP --> PrepKMeans["Data Melalui Pemilihan Atribut\ndan Preprocessing"]
    PrepKMeans --> CheckCount{"Jumlah Data\nTidak Cukup?"}
    CheckCount -- "Ya" --> NotifyLess["Tampilkan Notifikasi Bahwa Data\nTerlalu Sedikit untuk Diklasterisasi"]
    CheckCount -- "Tidak" --> RunKMeans["Data Stok Diproses\ndengan K-Means"]
    RunKMeans --> SaveData["Data Disimpan ke Data Warehouse"]
    NotifyLess --> SaveData
    SaveData --> EndNode
```

---

## 3. Perancangan Data Warehouse dan Pipeline ETL (Subbab 7.3.3)

### 3.1. Penerapan *Nine Step Kimball Methodology*
Perancangan *Data Warehouse* disusun menggunakan metode sembilan langkah dari Ralph Kimball:
1. **Choose the Process**: Mencakup dua proses bisnis internal KSU SIDI Mart, yaitu (1) Proses Penjualan Ritel (`SALE`) dan (2) Proses Pergerakan/Mutasi Stok Gudang (`OPN`, `TRF+`, `TRF-`, `ADJ+`, `ADJ-`, serta rekonsiliasi `SALDO`).
2. **Choose the Grain**:
   * Pada proses penjualan (`Fact_Penjualan`), *grain* ditetapkan sebesar **satu baris per transaksi penjualan barang (`SALE`) per item** yang memiliki nilai `REF#` unik.
   * Pada proses stok (`Fact_Stok`), *grain* ditetapkan sebesar **satu baris per pergerakan stok per item** dari kode transaksi manapun kecuali `SALDO` (karena `SALDO` hanya berfungsi sebagai baris rekonsiliasi verifikasi keselarasan `QTY` akhir).
3. **Identify and Conform the Dimensions**: Menetapkan *conformed dimensions* yang digunakan bersama oleh kedua tabel fakta, yaitu `Dim_Waktu` dan `Dim_Produk`, ditambah dimensi khusus `Dim_Transaksi_Stok` untuk merinci jenis pergerakan stok.
4. **Choose the Facts**: Menentukan metrik kuantitatif terukur, meliputi `QtyTerjual`, `HargaJualSatuan`, `HargaBeliSatuan`, `TotalHargaJual`, dan `LabaKotor` pada tabel fakta penjualan, serta `Jumlah` dan `QtyBerjalan` pada tabel fakta stok.
5. **Store Pre-Calculations in the Fact Table**: Menyimpan nilai kalkulasi awal secara langsung pada tabel fakta (`TotalHargaJual` dan `LabaKotor`) guna mempercepat waktu respons kueri OLAP agar berada di bawah $5$ detik (`KNF-01`).
6. **Round Out the Dimension Tables**: Melengkapi atribut deskriptif pada tabel dimensi (seperti nama bulan, kuartal, nama kategori produk, satuan, dan deskripsi jenis mutasi).
7. **Choose the Duration of the Database**: Memuat data historis selama $1$ tahun kalender penuh (Januari s.d. Desember 2024) yang mencakup $217.036$ baris transaksi dari $16.040$ item unik.
8. **Track Slowly Changing Dimensions (SCD)**: Mengimplementasikan atribut pelacakan perubahan historis produk pada `Dim_Produk` (`ValidDari`, `ValidHingga`, `Aktif`, serta penanda `StatusDihapus` untuk $4.813$ item yang telah dihapus dari *master data* sistem POS).
9. **Decide the Physical Design**: Mengimplementasikan skema fisik di atas DBMS PostgreSQL menggunakan *surrogate key* bertipe integer dan pengindeksan pada *foreign key* dimensi.

### 3.2. Skema Konstelasi Fakta (*Galaxy Schema* — Gambar 7.2)

```mermaid
erDiagram
    Dim_Waktu ||--o{ Fact_Penjualan : "IDWaktu"
    Dim_Waktu ||--o{ Fact_Stok : "IDWaktu"
    Dim_Produk ||--o{ Fact_Penjualan : "IDProduk"
    Dim_Produk ||--o{ Fact_Stok : "IDProduk"
    Dim_Transaksi_Stok ||--o{ Fact_Stok : "IDJenisTransaksi"
    Dim_Produk ||--o| segmentasi_stok : "IDProduk"

    Dim_Waktu {
        INT IDWaktu PK
        DATE Tanggal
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
        DATE ValidDari
        DATE ValidHingga
        BOOLEAN Aktif
        BOOLEAN StatusDihapus
    }

    Dim_Transaksi_Stok {
        INT IDJenisTransaksi PK
        VARCHAR KodeTransaksi
        VARCHAR JenisPergerakan
        VARCHAR Deskripsi
    }

    Fact_Penjualan {
        BIGINT IDPenjualan PK
        INT IDWaktu FK
        INT IDProduk FK
        VARCHAR NoReferensi
        INT QtyTerjual
        NUMERIC HargaJualSatuan
        NUMERIC HargaBeliSatuan
        NUMERIC TotalHargaJual
        NUMERIC LabaKotor
        BOOLEAN Void
    }

    Fact_Stok {
        BIGINT IDStok PK
        INT IDWaktu FK
        INT IDProduk FK
        INT IDJenisTransaksi FK
        VARCHAR NoReferensi
        INT Jumlah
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
        INT StokPenyesuaian
        INT StokTutup
        INT StockoutDays
        VARCHAR Klaster
    }
```

### 3.3. Arsitektur *Pipeline* ETL (Gambar 7.3)
Alur *Extract, Transform, Load* (ETL) dirancang dalam $6$ tahapan berurutan:
1. **Ekstraksi Data (`pdfplumber`)**: Membaca berkas PDF *stock control* multi-halaman secara *batch*, mengabaikan baris *header* yang berulang di setiap halaman, dan mengekstrak teks tabel mentah.
2. **Validasi Format dan Skema**: Memeriksa ekstensi berkas (`.pdf`) dan memvalidasi keberadaan $7$ kolom wajib (`TANGGAL`, `REF#`, `KODE`, `MASUK`, `KELUAR`, `HARGA`, `QTY`). Jika tidak sesuai, proses dihentikan dan sistem mengembalikan *error* deskriptif (`KF-03`, `BBT-05`).
3. **Proses Staging**: Memuat baris terekstrak ke dalam struktur memori `pandas.DataFrame` sementara untuk ditampilkan pada tabel *Pratinjau Data Terekstrak* sebelum di-*commit* ke basis data.
4. **Deduplikasi & Deteksi *Void***:
   * Mencegah unggahan dokumen ganda (*file-level deduplication* — `BBT-07`).
   * Mendeteksi pola transaksi batal (*void*), yaitu **tiga ($3$) baris berurutan dengan nomor `REF#` yang sama**, kemudian memberikan flag `Void = True` (`BBT-06`).
5. **Transformasi & Enrichment**:
   * Memisahkan aliran transaksi ke `Fact_Penjualan` (`SALE`) dan `Fact_Stok` (`OPN`, `TRF+`, `TRF-`, `ADJ+`, `ADJ-`), serta memisahkan `SALDO` sebagai verifikasi rekonsiliasi (`KF-04`, `BBT-18`).
   * Melakukan *lookup* harga beli/modal satuan untuk perhitungan `LabaKotor`.
   * Menormalisasi nama $13$ kategori barang dan menandai $4.813$ item tanpa *master data* dengan `StatusDihapus = True`.
6. **Load ke Fact & Dimension Tables**: Memuat dimensi dan fakta ke PostgreSQL menggunakan mekanisme *bulk insert* agar pemrosesan $\sim 217.000$ baris selesai dalam waktu $\le 15$ menit (`KF-02`, `BBT-19`).

---

## 4. Perancangan Metode OLAP dan K-Means Clustering (Subbab 7.3.4)

### 4.1. Rancangan Operasi OLAP
Kueri analitik OLAP dijalankan di atas skema *Galaxy* untuk mendukung interaksi pengguna pada Halaman Beranda, Halaman Penjualan, dan Halaman Stok Barang:
* **Slice**: Memfilter laporan pada satu dimensi tunggal (misalnya `Tahun = 2024`).
* **Dice**: Memfilter kombinasi beberapa dimensi secara simultan (misalnya `Bulan = 'Agustus'` $\land$ `Tahun = 2024` $\land$ `Kategori = 'Minyak Goreng'`).
* **Drill-Down & Roll-Up**: Menelusuri agregasi penjualan dari tingkat tahunan $\rightarrow$ bulanan $\rightarrow$ detail nota transaksi harian, atau dari tingkat kategori produk $\rightarrow$ SKU produk spesifik.

### 4.2. Alur *Cross-Fact Query* dan Agregasi Tabel `segmentasi_stok` (Gambar 7.5)
Untuk mengelompokkan pola pergerakan stok tahunan setiap produk, sistem mengeksekusi *cross-fact query* yang menggabungkan `Fact_Stok` dan `Fact_Penjualan` melalui *conformed dimensions* `Dim_Waktu` dan `Dim_Produk` dengan rincian formula agregasi per item per tahun sebagai berikut:
1. **`StokBuka`**: $\sum(\texttt{Fact\_Stok.Jumlah})$ di mana `JenisPergerakan = 'Buka'` (`OPN`).
2. **`StokMasuk`**: $\sum(\texttt{Fact\_Stok.Jumlah})$ di mana `JenisPergerakan = 'Masuk'` (`TRF+`).
3. **`StokKeluar`**: $\sum(\texttt{Fact\_Stok.Jumlah Keluar Non-Penjualan}) + \sum(\texttt{Fact\_Penjualan.QtyTerjual Non-Void})$.
4. **`StokPenyesuaian`**: Akumulasi mutasi penyesuaian manual (`ADJ+` dan `ADJ-`).
5. **`StokTutup`**: Nilai `QtyBerjalan` pada transaksi valid paling akhir di periode tahun tersebut.
6. **`StockoutDays`**: $\text{COUNT}(\text{hari dalam setahun di mana } \texttt{QtyBerjalan} \le 0)$.

### 4.3. Alur Pra-Pemrosesan dan Pemodelan *K-Means Clustering* (Gambar 7.4, 7.6, 7.7)
1. **Data Cleaning**:
   * Menghapus duplikasi item, menangani *missing values*, mengecualikan $4.813$ item yang telah dihapus dari *master data* (`StatusDihapus = True`), serta mengecualikan item pasif yang memiliki seluruh nilai pergerakan sama dengan $0$.
2. **Feature Selection & Outlier Handling**:
   * Memilih atribut fitur utama pergerakan stok dan menangani nilai ekstrem (*outlier*) menggunakan metode *Interquartile Range* (IQR) agar sentroid klaster tidak terdistorsi.
3. **Normalisasi *Min-Max***:
   * Menyetarakan skala seluruh fitur ke dalam rentang $[0, 1]$ menggunakan persamaan:
     $$x'_{ij} = \frac{x_{ij} - \min(\mathbf{x}_j)}{\max(\mathbf{x}_j) - \min(\mathbf{x}_j)}$$
4. **Eksekusi *Multi-Run K-Means* ($k = 3, \text{n\_init} = 10$)**:
   * Mengelompokkan produk ke dalam $k = 3$ klaster sesuai kerangka **FSN** (*Fast-Moving*, *Slow-Moving*, dan *Non-Moving*) menggunakan jarak *Euclidean*:
     $$d(\mathbf{x}'_i, \mathbf{c}_k) = \sqrt{\sum_{j=1}^{m} (x'_{ij} - c_{kj})^2}$$
5. **Evaluasi Validitas Internal Klaster**:
   * Menghitung nilai **Silhouette Score** ($S \in [-1, 1]$) untuk mengukur kohesi struktur klaster dan **Davies-Bouldin Index** ($\text{DBI} \ge 0$) untuk mengukur separasi antar-klaster, lalu menampilkannya secara langsung di bagian atas *dashboard* Stok Barang (`BBT-13`, `BBT-21`).

---

## 5. Perancangan UML (*Use Case* dan *Activity Diagram* — Subbab 7.3.5)

### 5.1. *Use Case Diagram*
Aktor tunggal (**Pengguna Internal / Admin / Staf KSU SIDI Mart**) memiliki akses terhadap empat *use case* utama setelah melewati verifikasi autentikasi (`<<include>> Login`):
1. **Melihat Ringkasan Operasional (Beranda)**: Memantau peringatan stok negatif, KPI bulanan, grafik penjualan per kategori, dan proporsi segmentasi stok.
2. **Mengelola Analisis Penjualan (OLAP)**: Melihat daftar 5 barang terlaris/tidak laku/teruntung, tren penjualan bulanan, perbandingan kategori 3 bulan terakhir, serta melakukan *slice & dice* (filter bulan, tahun, dan pencarian) pada tabel transaksi penjualan.
3. **Mengelola Segmentasi Stok Barang (*K-Means*)**: Memantau skor evaluasi *Silhouette* dan DBI, melihat daftar 5 barang *Fast-Moving*, *Slow-Moving*, dan *Non-Moving*, menganalisis *scatter plot* sebaran klaster dan grafik perbandingan sentroid, serta memfilter tabel riwayat transaksi stok.
4. **Menambah Data Transaksi (Unggah PDF)**: Mengunggah dokumen PDF secara *batch*, memverifikasi tabel pratinjau data terekstrak (deteksi stok negatif dan baris *void*), menyimpan data ke *Data Warehouse*, serta memantau riwayat berkas yang diunggah.

### 5.2. *Activity Diagram* per Modul (Gambar 7.12, 7.13, 7.14)

#### A. *Activity Diagram* Menu Analisis Penjualan (Gambar 7.12) & Segmentasi Stok (Gambar 7.13)
```mermaid
flowchart TD
    subgraph Sistem["Swimlane: Sistem"]
        S1(["Mulai"]) --> S2["Menampilkan Halaman Beranda"]
        S3["Mencoba Memuat Data Pengguna\ndari Data Warehouse"] --> S4{"Data\nDitemukan?"}
        S4 -- "Ya" --> S5["Menampilkan Menu Analisis Penjualan /\nMenu Segmentasi Stok Barang"]
        S5 --> S6["Memberikan Opsi Filter Waktu\n(Bulan, Tahun) dan Kategori / Segmen"]
        S7["Menampilkan Visualisasi & Tabel Data\nyang Sudah Difilter"] --> S8(["Selesai"])
    end

    subgraph Pengguna["Swimlane: Pengguna"]
        U1["Memilih Menu Penjualan /\nMenu Stok Barang"] --> U2{"Sudah Upload\nData?"}
        U3["Diarahkan ke Menu Tambah Data"]
        U4["Memilih Opsi Filter Waktu,\nKategori, atau Kata Kunci Pencarian"]
    end

    S2 --> U1
    U2 --> S3
    S4 -- "Tidak" --> U3
    U3 --> S8
    S6 --> U4
    U4 --> S7
```

#### B. *Activity Diagram* Menu Tambah Data (Gambar 7.14)
```mermaid
flowchart TD
    subgraph Sistem["Swimlane: Sistem"]
        ST1(["Mulai"]) --> ST2["Menampilkan Halaman Beranda"]
        ST2 --> ST3["Menyediakan 3 Pilihan Menu Utama:\nPenjualan, Stok Barang, Tambah Data"]
        ST4["Menampilkan Menu Tambah Data"] --> ST5["Menyediakan Form Unggah Data (.pdf)"]
        ST6{"Data Valid?\n(Format & 7 Kolom)"}
        ST6 -- "Tidak" --> ST7["Menampilkan Notifikasi Gagal\n& Deskripsi Error"]
        ST6 -- "Ya" --> ST8["Menampilkan Pratinjau Data Terekstrak\n& Menjalankan Alur Pemrosesan Latar Belakang\n(ETL -> OLAP -> Preprocessing -> K-Means)"]
        ST8 --> ST9["Data Disimpan ke Data Warehouse\ndan Menampilkan Notifikasi Berhasil"]
        ST9 --> ST10(["Selesai"])
    end

    subgraph Pengguna["Swimlane: Pengguna"]
        UT1{"Memilih Menu\nTambah Data?"}
        UT2["Mengunggah File PDF Sesuai Format\n& Memeriksa Pratinjau Ekstraksi"]
    end

    ST3 --> UT1
    UT1 -- "Tidak" --> ST2
    UT1 -- "Ya" --> ST4
    ST5 --> UT2
    UT2 --> ST6
    ST7 --> UT2
```

---

## 6. Spesifikasi Desain Antarmuka (*UI/UX Design Specification* — Subbab 7.3.6)

Bagian ini merinci spesifikasi visual, tata letak (*layout*), komponen antarmuka, kode warna semantik (*design tokens*), serta perilaku interaktif dari kelima halaman utama sistem berdasarkan **Gambar 7.15 hingga Gambar 7.19** pada dokumen proposal.

### 6.1. Sistem Desain Global (*Global Design Tokens & Layout Shell*)

#### A. Palet Warna Semantik (*Color Tokens*)
| Token Warna | Kode Hex | Penggunaan Komponen pada Antarmuka |
| :--- | :---: | :--- |
| **Primary Blue** | `#1D4ED8` / `#2563EB` | Tombol utama (`Masuk`, `+ Tambah`, `Simpan ke Database`), *active state* menu *sidebar*, batang grafik utama, nilai KPI produk terlaris, dan skor metrik klaster. |
| **Canvas Background** | `#F8FAFC` / `#F3F4F6` | Latar belakang utama aplikasi di luar kartu (*off-white* / abu-abu sangat muda) untuk menjaga kontras kartu putih. |
| **Surface / Card White** | `#FFFFFF` | Latar belakang seluruh kartu KPI, kontainer grafik, *sidebar*, kartu *login*, dan kontainer tabel dengan *border* `#E2E8F0` (`1px solid`) dan sudut membulat (`border-radius: 12px`). |
| **Danger / Negative Red** | `#DC2626` | *Banner* penuh peringatan `Produk Stok Negatif`, nilai `STOK KELUAR PER BULAN`, indikator klaster `Non-Moving`, teks `5 Barang Tidak Laku`, serta nilai `SISA STOK` / `QTY` negatif. |
| **Soft Red Highlight** | `#FEF2F2` / `#FEE2E2` | Sorotan latar baris tabel pada *Pratinjau Data Terekstrak* dan *Data Transaksi Stok* untuk baris yang mengalami kondisi stok negatif ($\texttt{QTY} < 0$), serta *badge* `SALE Keluar`. |
| **Warning / Void Yellow** | `#FEF9C3` / `#EAB308` | Sorotan latar baris tabel pada *Pratinjau Data Terekstrak* untuk transaksi batal (`Void`) yang dikombinasikan dengan teks tercoret (*strikethrough*), serta *badge* kategori `Minyak Goreng`. |
| **Slow-Moving Amber** | `#D97706` / `#F59E0B` | Indikator klaster `Slow-Moving` (titik legenda, irisan *donut chart*, titik *scatter plot*), serta batang kategori `Beras`. |
| **Success / Fast Green** | `#16A34A` | Nilai `STOK MASUK PER BULAN`, indikator klaster `Fast-Moving`, teks nominal keuntungan (`5 Barang Teruntung` & kolom `KEUNTUNGAN`), *badge* evaluasi klaster (`Baik`), dan *badge* `TRF+ Stok Masuk`. |
| **Secondary Accent Purple** | `#7C3AED` / `#9333EA` | Batang kedua (`Rata-rata Stok Harian`) pada grafik perbandingan sentroid serta *badge* kategori `Telur`. |
| **Secondary Accent Pink** | `#DB2777` / `#EC4899` | Batang dan *badge* untuk kategori produk `Gula Pasir`. |

#### B. Tipografi dan Format Angka
* **Jenis Huruf (*Font Family*)**: *Sans-serif* modern (`Inter`, `Plus Jakarta Sans`, atau `System UI`) untuk teks antarmuka; *Monospace* (`JetBrains Mono` / `Courier New`) khusus untuk kolom kode nota/referensi (`NOTA`, `REF#`) dan nama berkas di kotak input unggahan.
* **Format Mata Uang & Kuantitas**:
  * Nominal uang ditampilkan menggunakan prefiks `Rp` dengan pemisah ribuan titik tanpa desimal (contoh: `Rp2.160.000`, `Rp28.000`).
  * Nilai jutaan pada sumbu-Y grafik disingkat menggunakan sufiks `jt` (contoh: `0.0jt`, `1.5jt`, `3.0jt`, `4.5jt`, `6.0jt`).
  * Kolom mutasi kosong pada tabel pratinjau ditampilkan dengan tanda pisah em-dash (`—`).

#### C. Komponen Navigasi Samping (*Global Left Sidebar*)
Seluruh halaman setelah *login* (`Beranda`, `Penjualan`, `Stok Barang`, dan `Tambah Data`) menggunakan tata letak dua kolom yang terdiri atas **Sidebar Kiri Tetap (`width: 260px`)** dan **Area Konten Utama (`flex-1`)**:
1. **Header Identitas Sistem (Bagian Atas Sidebar)**:
   * Ikon logo KSU SIDI Mart di dalam kotak biru membulat (`40x40px`).
   * Teks judul **KSU SIDI MART** (huruf kapital tebal, `#0F172A`) dan subjudul **BUSINESS INTELLIGENCE** (huruf kapital kecil, `#64748B`).
   * Tombol ikon ciutkan *sidebar* (*collapse sidebar icon* `[<]`) di sisi kanan *header*.
2. **Daftar Menu Navigasi Utama**:
   * `[Ikon Rumah] Beranda` (Rute: `/`)
   * `[Ikon Keranjang Belanja] Penjualan` (Rute: `/penjualan`)
   * `[Ikon Kubus/Kotak] Stok Barang` (Rute: `/stok-barang`)
   * `[Ikon Tanda Plus +] Tambah Data` (Rute: `/tambah-data`)
   * *Aturan Visual*: Menu yang sedang aktif memiliki latar biru penuh (`#1D4ED8`), teks putih tebal, dan sudut membulat (`8px`). Menu tidak aktif memiliki latar transparan dan teks abu-abu tua (`#475569`).
3. **Footer Profil Pengguna & Logout (Bagian Bawah Sidebar)**:
   * Lingkaran avatar berlatar biru muda (`#DBEAFE`) dengan inisial pengguna `A` berwarna biru tua.
   * Nama pengguna **Admin** (tebal) dan peran **Staff** (abu-abu muda) di sebelah kanan avatar.
   * Tombol ikon keluar (*logout* `[->`) di ujung kanan bawah untuk mengakhiri sesi aktif (termasuk ketika sesi otomatis kedaluwarsa setelah $30$ menit tidak aktif sesuai `KNF-02`).

---

### 6.2. Spesifikasi Halaman 1: Halaman Login (Gambar 7.15)

Halaman *Login* berfungsi sebagai gerbang autentikasi bagi pengguna internal KSU SIDI Mart sebelum mengakses fitur sistem.

#### A. Struktur Tata Letak Visual (*Wireframe Blueprint*)
```
+-----------------------------------------------------------------------------------+
|                                                                                   |
|                        +---------------------------------+                        |
|                        |             [LOGO]              |                        |
|                        |                                 |                        |
|                        |  Selamat datang di KSU SIDI Mart|                        |
|                        |  Business Intelligence Software |                        |
|                        |      dengan OLAP dan K-Means    |                        |
|                        |                                 |                        |
|                        |  Username                       |                        |
|                        |  +---------------------------+  |                        |
|                        |  | Masukkan Username Anda    |  |                        |
|                        |  +---------------------------+  |                        |
|                        |                                 |                        |
|                        |  Kata Sandi                     |                        |
|                        |  +---------------------------+  |                        |
|                        |  | Masukkan Kata Sandi   (o) |  |                        |
|                        |  +---------------------------+  |                        |
|                        |                                 |                        |
|                        |  +---------------------------+  |                        |
|                        |  |           Masuk           |  |                        |
|                        |  +---------------------------+  |                        |
|                        +---------------------------------+                        |
|                                                                                   |
+-----------------------------------------------------------------------------------+
```

#### B. Rincian Komponen dan Perilaku Interaktif
| Komponen | Spesifikasi Visual & Atribut | Aturan Validasi & Perilaku (`BBT-01`, `BBT-02`) |
| :--- | :--- | :--- |
| **Kartu Login Terpusat** | Kartu putih (`max-width: 420px`, `padding: 40px 32px`), bayangan lembut (`box-shadow`), berada tepat di tengah layar (*vertical & horizontal center*) di atas latar `#F8FAFC`. | Responsif di tengah layar tanpa menampilkan *sidebar* navigasi. |
| **Identitas & Judul** | Logo KSU SIDI Mart dalam kotak biru membulat (`56x56px`), judul **Selamat datang di KSU SIDI Mart** (`20px`, *bold*), dan subjudul **Business Intelligence Software dengan OLAP dan K-Means** (`13px`, `#94A3B8`). | Statis sebagai penanda identitas aplikasi. |
| **Input `Username`** | Label **Username** (`13px`, *semi-bold* di atas *input*), kotak teks dengan *placeholder* `"Masukkan Username Anda"`, latar `#F8FAFC`, *border* `#E2E8F0`. | Wajib diisi (*required*). |
| **Input `Kata Sandi`** | Label **Kata Sandi** (`13px`, *semi-bold*), kotak input bertipe `password` dengan *placeholder* `"Masukkan Kata Sandi Anda"` serta ikon mata (*toggle visibility*) di sisi kanan dalam kotak input. | Klik ikon mata mengubah tipe atribut input antara `password` (tersembunyi) dan `text` (terlihat). |
| **Tombol `Masuk`** | Tombol biru penuh (`width: 100%`, latar `#1D4ED8`, teks putih tebal `"Masuk"`, `height: 44px`, `border-radius: 8px`). | Saat diklik, mengirim `POST /api/auth/login`. Jika valid (`BBT-01`), arahkan ke `/beranda`. Jika salah (`BBT-02`), tampilkan pesan *error* `"Kredensial tidak valid"` dan tetap di halaman *login*. |

---

### 6.3. Spesifikasi Halaman 2: Halaman Beranda / *Landing Page* (Gambar 7.16)

Halaman Beranda dirancang sebagai pusat pemantauan (*monitoring*) cepat setelah pengguna berhasil *login*, menyajikan peringatan anomali stok negatif serta ringkasan eksekutif penjualan dan segmentasi stok.

#### A. Struktur Tata Letak Visual (*Wireframe Blueprint*)
```
+------------------+----------------------------------------------------------------+
| [LOGO] KSU SIDI  | Beranda                                                        |
|        MART      | Beranda                                                        |
|                  | Selamat datang di halaman beranda                              |
| [x] Beranda      |                                                                |
| [ ] Penjualan    | +------------------------------------------------------------+ |
| [ ] Stok Barang  | | /!\ Produk Stok Negatif                                    | |
| [ ] Tambah Data  | | 2 produk saat ini memiliki stok di bawah nol: GULAKU...    | |
|                  | +------------------------------------------------------------+ |
|                  |                                                                |
|                  | +-------------+ +-------------+ +-------------+ +------------+ |
|                  | | PENJUALAN   | | STOK MASUK  | | STOK KELUAR | | PRODUK     | |
|                  | | PER BULAN   | | PER BULAN   | | PER BULAN   | | TERLARIS   | |
|                  | | 30          | | 45 (Hijau)  | | 50 (Merah)  | | SUNCO REF  | |
|                  | +-------------+ +-------------+ +-------------+ +------------+ |
|                  |                                                                |
|                  | +-----------------------------+ +----------------------------+ |
|                  | | Penjualan per Kategori      | | Segmentasi Stok            | |
|                  | |   160 |  [=]                | | Total: 25 produk           | |
|                  | |   120 |  [=]        [=]     | |   (Donut)  * Fast   8 (32%)| |
|                  | |    80 |  [=]  [=]   [=]     | |   Chart    * Slow  12 (48%)| |
|                  | |    40 |  [=]  [=] [=] [=]   | |            * Non    5 (20%)| |
|                  | +-----------------------------+ +----------------------------+ |
| (A) Admin  Staff |                                                                |
+------------------+----------------------------------------------------------------+
```

#### B. Rincian Komponen dan Perilaku Interaktif
1. **Header Halaman & Breadcrumb**:
   * Teks *breadcrumb* `Beranda` (`12px`, `#64748B`), diikuti judul halaman **Beranda** (`24px`, *bold*, `#0F172A`) dan subjudul **Selamat datang di halaman beranda** (`14px`, `#64748B`).
2. **Banner Peringatan Produk Stok Negatif (`KF-05`, `BBT-14`)**:
   * **Gaya Visual**: Kontainer lebar penuh (`width: 100%`) dengan latar merah menyala (`#DC2626`), sudut membulat (`10px`), dan teks putih.
   * **Konten Baris Pertama**: Ikon segitiga tanda seru putih di sisi kiri diikuti ikon peringatan kuning dan teks judul tebal **`Produk Stok Negatif`**.
   * **Konten Baris Kedua**: Menyajikan jumlah dan daftar eksplisit nama produk yang memiliki saldo stok di bawah nol ($\texttt{QTY} < 0$), contoh pada desain:
     `2 produk saat ini memiliki stok di bawah nol: GULAKU PREMIUM 500G, SUNCO REF 1L`.
   * **Perilaku Kondisional**: Tampil secara otomatis di bagian paling atas apabila terdapat minimal $1$ produk dengan $\texttt{QTY} < 0$ tanpa menghentikan proses analitik.
3. **Empat Kartu Statistik Utama (Grid 4 Kolom Setara)**:
   * **Kartu 1 (`PENJUALAN PER BULAN`)**: Label huruf kapital abu-abu di atas; angka utama **`30`** (`28px`, *bold*, hitam `#0F172A`); subteks di bawah `"30 penjualan per bulan hingga kini"`.
   * **Kartu 2 (`STOK MASUK PER BULAN`)**: Label huruf kapital abu-abu; angka utama **`45`** (`28px`, *bold*, hijau `#16A34A`); subteks `"45 transaksi stok masuk per bulan"`.
   * **Kartu 3 (`STOK KELUAR PER BULAN`)**: Label huruf kapital abu-abu; angka utama **`50`** (`28px`, *bold*, merah `#DC2626`); subteks `"50 transaksi stok keluar per bulan"`.
   * **Kartu 4 (`PRODUK TERLARIS BULAN INI`)**: Label huruf kapital abu-abu; teks utama nama produk **`SUNCO REF 1L`** (`22px`, *bold*, biru `#2563EB`); subteks `"50 produk terjual bulan ini"`.
4. **Panel Visualisasi Bawah (Grid 2 Kolom Setara)**:
   * **Kartu Kiri — Grafik Batang `Penjualan per Kategori`**:
     * Menampilkan judul **Penjualan per Kategori** (`16px`, *bold*).
     * Grafik batang vertikal (*vertical bar chart*) dengan batang berwarna biru (`#2563EB`) dan sudut atas membulat.
     * Sumbu-Y menampilkan skala kuantitas (`0`, `40`, `80`, `120`, `160`) dengan garis bantu horizontal putus-putus halus; Sumbu-X menampilkan nama kategori barang (contoh: `Beras`, `Minyak Goreng`, `Gula Pasir`, `Telur`, dst.).
   * **Kartu Kanan — Grafik Donut Interaktif `Segmentasi Stok`**:
     * Menampilkan judul **Segmentasi Stok** (`16px`, *bold*) dan subjudul jumlah item aktif, contoh: `Total: 25 produk` (`13px`, `#94A3B8`).
     * Sisi kiri kartu memuat **Donut Chart** tiga warna yang mencantumkan angka jumlah produk secara langsung di tengah masing-masing busur irisan (`8`, `12`, `5`).
     * Sisi kanan kartu memuat daftar legenda terstruktur lengkap dengan **indikator titik bulat**, **nama klaster**, **jumlah produk**, **persentase**, dan **progress bar horizontal**:
       * $\bullet$ Hijau (`#16A34A`) **Fast-Moving**: `8 produk` (kanan atas, hijau tebal) | `32%` (kanan bawah, abu-abu) + *progress bar* hijau sepanjang $32\%$.
       * $\bullet$ Oranye (`#D97706`) **Slow-Moving**: `12 produk` (kanan atas, oranye tebal) | `48%` (kanan bawah, abu-abu) + *progress bar* oranye sepanjang $48\%$.
       * $\bullet$ Merah (`#DC2626`) **Non-Moving**: `5 produk` (kanan atas, merah tebal) | `20%` (kanan bawah, abu-abu) + *progress bar* merah sepanjang $20\%$.

---

### 6.4. Spesifikasi Halaman 3: Halaman Menu Penjualan (Gambar 7.17)

Halaman Penjualan menyajikan eksplorasi historis dan analitik penjualan mendalam berbasis metode OLAP (*slice, dice, drill-down*).

#### A. Struktur Tata Letak Visual (*Wireframe Blueprint*)
```
+------------------+----------------------------------------------------------------+
| [LOGO] KSU SIDI  | Beranda > Penjualan                                            |
|        MART      | Penjualan                                [Agustus v] [2025 v]  |
|                  | Data dan analisis transaksi penjualan barang                   |
| [ ] Beranda      |                                                                |
| [x] Penjualan    | +------------------+ +------------------+ +------------------+ |
| [ ] Stok Barang  | | 5 Barang Terlaris| | 5 Barang Tdk Laku| | 5 Brg Teruntung  | |
| [ ] Tambah Data  | | 1 SUNCO.. 100 Itm| | 1 BERAS..  10 Itm| | 1 BERAS Rp2.16jt | |
|                  | | 2 BERAS..  87 Itm| | 2 MINYAK..  8 Itm| | 2 SUNCO Rp1.44jt | |
|                  | | ...              | | ...              | | ...              | |
|                  | +------------------+ +------------------+ +------------------+ |
|                  |                                                                |
|                  | +----------------------------+ +-----------------------------+ |
|                  | | Tren Penjualan per Bulan   | | Perbandingan Penjualan/Kat. | |
|                  | | 6.0jt |         o---o      | | 3 bulan terakhir            | |
|                  | | 3.0jt |   o---o            | |   |||.     |||.     |||.    | |
|                  | | 0.0jt +-----------------   | |   Jun      Jul      Agu     | |
|                  | |       Jan Feb Mar .. Des   | | [Beras][Minyak][Gula][Telur]| |
|                  | +----------------------------+ +-----------------------------+ |
|                  |                                                                |
|                  | +------------------------------------------------------------+ |
|                  | | Data Transaksi Penjualan             [Q Cari transaksi...] | |
|                  | | NOTA | TANGGAL | PRODUK | KATEGORI | HARGA | QTY | TOTAL...| |
|                  | | S-01 | 01/08/25| SUNCO  | [Minyak] | 28.000|  3  | 84.000..| |
|                  | +------------------------------------------------------------+ |
| (A) Admin  Staff |                                                                |
+------------------+----------------------------------------------------------------+
```

#### B. Rincian Komponen dan Perilaku Interaktif
1. **Header Halaman & Kontrol Filter Waktu OLAP (`BBT-09`, `BBT-15`)**:
   * Sisi Kiri: *Breadcrumb* `Beranda > Penjualan`, judul **Penjualan** (`24px`, *bold*), dan subjudul `Data dan analisis transaksi penjualan barang`.
   * Sisi Kanan Atas: Dua komponen *dropdown select* berdampingan untuk memfilter dimensi waktu, yaitu **Filter Bulan** (contoh: `Agustus v`) dan **Filter Tahun** (contoh: `2025 v` / `2024 v`). Perubahan nilai *dropdown* memicu pembaruan data OLAP dalam waktu $< 5$ detik (`KNF-01`).
2. **Baris Atas — Tiga Kartu Peringkat Produk (Grid 3 Kolom Setara)**:
   * **Kartu 1: `5 Barang Terlaris`**:
     * Menampilkan daftar bernomor urut `1` sampai `5`.
     * Sisi kiri menampilkan nama produk (contoh: `1 SUNCO REF 1L`, `2 BERAS MEDIUM 5KG`, `3 TELUR ISI 4`, `4 GULAKU 1KG`, `5 BIMOLI REF 2L`).
     * Sisi kanan menampilkan kuantitas terjual dengan teks **biru tebal** (`#2563EB`), contoh: `100 Item`, `87 Item`, `75 Item`, `62 Item`, `48 Item`.
   * **Kartu 2: `5 Barang Tidak Laku`**:
     * Menampilkan daftar bernomor urut `1` sampai `5` untuk produk dengan penjualan terendah (contoh: `1 BERAS SUPER 25KG`, `2 MINYAK TROPICAL 5L`, `3 SUNCO 5L`, `4 TAWON BIRU 5KG`, `5 KECAP SEDAP 600ML`).
     * Sisi kanan menampilkan kuantitas terjual dengan teks **merah tebal** (`#DC2626`), contoh: `10 Item`, `8 Item`, `6 Item`, `4 Item`, `2 Item`.
   * **Kartu 3: `5 Barang Teruntung`**:
     * Menampilkan daftar bernomor urut `1` sampai `5` untuk produk penyumbang laba kotor tertinggi (contoh: `1 BERAS MEDIUM 5KG`, `2 SUNCO REF 1L`, `3 TELUR ISI 4`, `4 RATU 10KG`, `5 GULAKU 1KG`).
     * Sisi kanan menampilkan nominal keuntungan dengan teks **hijau tebal** (`#16A34A`), contoh: `Rp2.160.000`, `Rp1.440.000`, `Rp1.125.000`, `Rp984.000`, `Rp562.500`.
3. **Baris Tengah — Dua Kartu Grafik Analitik OLAP (Grid 2 Kolom Setara)**:
   * **Kartu Kiri: Grafik Garis `Tren Penjualan per Bulan`**:
     * Menampilkan grafik garis (*line chart*) berwarna biru (`#2563EB`) dengan titik penanda lingkaran (*circle marker*) pada setiap bulan.
     * Sumbu-Y menampilkan nilai penjualan dalam jutaan rupiah (`0.0jt`, `1.5jt`, `3.0jt`, `4.5jt`, `6.0jt`); Sumbu-X menampilkan $12$ bulan kalender (`Jan`, `Feb`, `Mar`, `Apr`, `Mei`, `Jun`, `Jul`, `Agu`, `Sep`, `Okt`, `Nov`, `Des`).
   * **Kartu Kanan: Grafik Batang Berkelompok `Perbandingan Penjualan per Kategori`**:
     * Memiliki subjudul `3 bulan terakhir` (`13px`, `#94A3B8`).
     * Menampilkan *grouped vertical bar chart* yang membandingkan kuantitas penjualan antar-kategori selama $3$ bulan terakhir (contoh pada Sumbu-X: `Jun`, `Jul`, `Agu`; Sumbu-Y: `0`, `10`, `20`, `30`, `40`).
     * Legenda warna di bagian bawah grafik: Oranye (`#F59E0B`) untuk `Beras`, Biru (`#2563EB`) untuk `Minyak Goreng`, Merah Muda (`#EC4899`) untuk `Gula Pasir`, dan Ungu (`#9333EA`) untuk `Telur`.
4. **Baris Bawah — Kartu Tabel `Data Transaksi Penjualan`**:
   * **Header Tabel**: Judul **Data Transaksi Penjualan** di sisi kiri dan kotak input pencarian **`Q Cari transaksi...`** (`width: 240px`, *border* membulat) di sisi kanan atas.
   * **Struktur $8$ Kolom Tabel Detail Penjualan**:
     1. `NOTA`: Kode referensi transaksi berformat *monospace* abu-abu (contoh: `S-2025080001`).
     2. `TANGGAL`: Tanggal transaksi berformat `DD/MM/YYYY` (contoh: `01/08/2025`).
     3. `NAMA PRODUK`: Nama produk dicetak tebal warna gelap (contoh: `SUNCO REF 1L`, `BERAS MEDIUM 5KG`).
     4. `KATEGORI`: *Badge* kapsul berwarna sesuai kategori (`Minyak Goreng` berlatar kuning muda `#FEF9C3`, `Beras` berlatar oranye muda `#FFEDD5`, `Gula Pasir` berlatar merah muda `#FCE7F3`, `Telur` berlatar ungu muda `#F3E8FF`).
     5. `HARGA SATUAN`: Harga jual per unit (contoh: `Rp28.000`).
     6. `QTY`: Kuantitas barang terjual dalam bilangan bulat (contoh: `3`).
     7. `HARGA TOTAL`: Hasil kali harga satuan dan kuantitas, dicetak **tebal hitam** (contoh: `Rp84.000`).
     8. `KEUNTUNGAN`: Laba kotor transaksi, dicetak **tebal hijau** `#16A34A` (contoh: `Rp12.000`).
   * **Footer Tabel**: Kontrol navigasi halaman (*pagination*) di pojok kanan bawah.

---

### 6.5. Spesifikasi Halaman 4: Halaman Menu Stok Barang (Gambar 7.18)

Halaman Stok Barang menyajikan hasil pemrosesan algoritma *K-Means Clustering* beserta evaluasi kualitas klaster dan riwayat pergerakan stok operasional.

#### A. Struktur Tata Letak Visual (*Wireframe Blueprint*)
```
+------------------+----------------------------------------------------------------+
| [LOGO] KSU SIDI  | Beranda > Stok Barang                                          |
|        MART      | Stok Barang                              [Agustus v] [2025 v]  |
|                  | Data dan analisis segmentasi stok barang                       |
| [ ] Beranda      |                                                                |
| [ ] Penjualan    | +----------------------------+ +-----------------------------+ |
| [x] Stok Barang  | | Silhouette Score: 0.72 (?) | | Davies-Bouldin: 0.45 (?)    | |
| [ ] Tambah Data  | |     [Struktur Klaster:Baik]| |      [Separasi Klaster:Baik]| |
|                  | +----------------------------+ +-----------------------------+ |
|                  |                                                                |
|                  | +------------------+ +------------------+ +------------------+ |
|                  | | * 5 Fast-Moving  | | * 5 Slow-Moving  | | * 5 Non-Moving   | |
|                  | | 1 SUNCO 42 un/bln| | 1 RATU  15 un/bln| | 1 MINYAK 2 un/bln| |
|                  | | 2 TELUR 38 un/bln| | 2 GULA  12 un/bln| | 2 BERAS  1 un/bln| |
|                  | +------------------+ +------------------+ +------------------+ |
|                  |                                                                |
|                  | +----------------------------+ +-----------------------------+ |
|                  | | Sebaran Klaster K-Means    | | Perbandingan Nilai Sentroid | |
|                  | |           Detail Klaster ->| | Fast  [==========]          | |
|                  | | 120| * (Red)               | |       [===]                 | |
|                  | |  60|     * (Orange)        | | Slow  [====]                | |
|                  | |   0|           * (Green)   | |       [=]                   | |
|                  | +----------------------------+ +-----------------------------+ |
|                  |                                                                |
|                  | +------------------------------------------------------------+ |
|                  | | Data Transaksi Stok                [Q Cari stok barang...] | |
|                  | | NOTA   | TANGGAL | PRODUK | KATEGORI    | KUANTITAS | SISA | |
|                  | | TRF-001| 01/08/25| SUNCO  | [TRF+ Masuk]| 24        |  24  | |
|                  | | S-005  | 02/08/25| GULAKU | [SALE Kluar]| -15       |  -3  | |
|                  | +------------------------------------------------------------+ |
| (A) Admin  Staff |                                                                |
+------------------+----------------------------------------------------------------+
```

#### B. Rincian Komponen dan Perilaku Interaktif
1. **Header Halaman & Kontrol Filter Periode (`BBT-15`)**:
   * Sisi Kiri: *Breadcrumb* `Beranda > Stok Barang`, judul **Stok Barang** (`24px`, *bold*), dan subjudul `Data dan analisis segmentasi stok barang`.
   * Sisi Kanan Atas: *Dropdown* filter **Bulan** (`Agustus v`) dan **Tahun** (`2025 v` / `2024 v`).
2. **Baris 1 — Dua Kartu Evaluasi Validitas Model Klaster (Grid 2 Kolom Setara — `BBT-13`, `BBT-21`)**:
   * **Kartu Kiri (`Silhouette Score`)**:
     * Sisi kiri menampilkan label tebal **`Silhouette Score:`** diikuti nilai numerik berwarna biru **`0.72`** dan ikon tanda tanya kecil `(?)` sebagai *tooltip* penjelasan metrik.
     * Sisi kanan menampilkan *badge* kapsul berlatar hijau muda (`#DCFCE7`) dengan teks hijau tua tebal (`#16A34A`): **`Struktur Klaster: Baik`**.
   * **Kartu Kanan (`Davies-Bouldin Index`)**:
     * Sisi kiri menampilkan label tebal **`Davies-Bouldin Index:`** diikuti nilai numerik berwarna biru **`0.45`** dan ikon *tooltip* `(?)`.
     * Sisi kanan menampilkan *badge* kapsul hijau: **`Separasi Klaster: Baik`**.
3. **Baris 2 — Tiga Kartu Kategorisasi Klaster Produk (Grid 3 Kolom Setara — `BBT-13`)**:
   * **Kartu 1 (`5 Barang Fast-Moving`)**: Diawali titik bulat hijau ($\bullet$), menampilkan daftar bernomor `1` s.d. `5` beserta tingkat perputaran unit per bulan di sisi kanan (contoh: `1 SUNCO REF 1L — 42 unit/bln`, `2 TELUR ISI 4 — 38 unit/bln`, `3 BIMOLI REF 2L — 35 unit/bln`, `4 SUNCO REF 2L — 45 unit/bln`, `5 GULAKU 1KG — 33 unit/bln`).
   * **Kartu 2 (`5 Barang Slow-Moving`)**: Diawali titik bulat oranye ($\bullet$), menampilkan daftar bernomor `1` s.d. `5` (contoh: `1 RATU 10KG — 15 unit/bln`, `2 GULAKU 500G — 12 unit/bln`, `3 BIMOLI SPESIAL 5L — 10 unit/bln`, `4 SANIA 5L — 8 unit/bln`, `5 BERAS PANDAN 10KG — 14 unit/bln`).
   * **Kartu 3 (`5 Barang Non-Moving`)**: Diawali titik bulat merah ($\bullet$), menampilkan daftar bernomor `1` s.d. `5` dengan pergerakan sangat rendah/mendekati nol (contoh: `1 MINYAK TROPICAL 5L — 2 unit/bln`, `2 BERAS SUPER 25KG — 1 unit/bln`, `3 KECAP SEDAP 600ML — 3 unit/bln`, `4 SUNCO 5L — 0 unit/bln`, `5 TAWON BIRU 5KG — 2 unit/bln`).
4. **Baris 3 — Dua Kartu Visualisasi Klaster K-Means (Grid 2 Kolom Setara — `BBT-13`)**:
   * **Kartu Kiri: *Scatter Plot* `Sebaran Klaster K-Means`**:
     * Header Kartu: Judul **Sebaran Klaster K-Means** di sisi kiri dan tautan aksi **`Detail Klaster ->`** (biru `#2563EB`) di pojok kanan atas.
     * Sumbu-Y merepresentasikan `Rata-rata Sisa Stok` (`0`, `30`, `60`, `90`, `120`); Sumbu-X merepresentasikan `Frekuensi Transaksi SALE` (`0`, `15`, `30`, `45`, `60`).
     * Titik data (*scatter points*) diwarnai sesuai segmennya: Hijau (`Fast-Moving` di area kanan bawah dengan frekuensi transaksi tinggi), Oranye (`Slow-Moving` di area tengah), dan Merah (`Non-Moving` di area kiri atas dengan sisa stok mengendap tinggi dan frekuensi transaksi rendah). Titik pusat klaster (*centroid*) ditandai dengan lingkaran berukuran lebih besar dan cincin luar putih.
   * **Kartu Kanan: Grafik Batang Horizontal `Perbandingan Nilai Sentroid per Klaster`**:
     * Sumbu-Y menampilkan ketiga segmen (`Fast-Moving`, `Slow-Moving`, `Non-Moving`); Sumbu-X menampilkan skala nilai sentroid (`0`, `15`, `30`, `45`, `60`).
     * Setiap klaster memiliki sepasang batang horizontal: Batang Biru (`#2563EB`) untuk **`Total Stok Keluar`** dan Batang Ungu (`#7C3AED`) untuk **`Rata-rata Stok Harian`**.
5. **Baris 4 — Kartu Tabel `Data Transaksi Stok` (`BBT-15`, `BBT-16`, `BBT-17`)**:
   * **Header Tabel**: Judul **Data Transaksi Stok** di sisi kiri dan input pencarian **`Q Cari stok barang...`** di sisi kanan atas.
   * **Struktur $6$ Kolom Tabel Riwayat Transaksi Stok**:
     1. `NOTA`: Nomor referensi berformat *monospace* (contoh: `TRF-001`, `S-001`, `TRF-002`, `S-005`, `ADJ-001`).
     2. `TANGGAL`: Tanggal mutasi (`01/08/2025`, `02/08/2025`, `03/08/2025`).
     3. `NAMA PRODUK`: Nama produk dicetak tebal (`SUNCO REF 1L`, `GULAKU PREMIUM 500G`, `BIMOLI REF 2L`).
     4. `KATEGORI TRANSAKSI`: *Badge* kapsul semantik sesuai jenis kode mutasi:
        * **`TRF+ Stok Masuk`**: Latar hijau muda (`#DCFCE7`), teks hijau tua (`#16A34A`).
        * **`SALE Keluar`**: Latar merah muda (`#FEE2E2`), teks merah tua (`#DC2626`).
        * **`ADJ+ Penyesuaian`**: Latar abu-abu muda (`#F1F5F9`), teks abu-abu tua (`#475569`).
     5. `KUANTITAS`: Nilai perubahan stok positif atau negatif (contoh: `24`, `-3`, `12`, `-15`, `5`).
     6. `SISA STOK`: Saldo kuantitas berjalan setelah transaksi (`QtyBerjalan`).
        * *Aturan Penanda Anomali Baris*: Jika `SISA STOK` bernilai negatif (contoh pada baris `S-005` `GULAKU PREMIUM 500G` dengan sisa stok **`-3`**), seluruh baris tabel diberi latar merah muda lembut (`#FEF2F2`) dan angka **`-3`** dicetak **tebal merah** (`#DC2626`).

---

### 6.6. Spesifikasi Halaman 5: Halaman Menu Tambah Data (Gambar 7.19)

Halaman Tambah Data mengakomodasi proses penarikan data (*Extract*) secara *batch* dari dokumen laporan PDF POS KSU SIDI Mart, menampilkan pratinjau deteksi anomali otomatis, dan mencatat rekam jejak dokumen yang telah diunggah.

#### A. Struktur Tata Letak Visual (*Wireframe Blueprint*)
```
+------------------+----------------------------------------------------------------+
| [LOGO] KSU SIDI  | Beranda > Tambah Data                                          |
|        MART      | Tambah Data                                                    |
|                  | Tambah data penjualan dan stok sesuai format                   |
| [ ] Beranda      |                                                                |
| [ ] Penjualan    | +------------------------------------------------------------+ |
| [ ] Stok Barang  | | [ BIMOLI REF 1L.pdf, SUNCO REF 1L.pdf         ] [+ Tambah] | |
| [x] Tambah Data  | +------------------------------------------------------------+ |
|                  |                                                                |
|                  | +------------------------------------------------------------+ |
|                  | | Pratinjau Data Terekstrak                                  | |
|                  | | Periksa hasil ekstraksi sebelum menyimpan ke database      | |
|                  | | TANGGAL | REF#    | KODE    | MASUK | KELUAR| HARGA  | QTY | |
|                  | | 01/08/25| S-001   | SUNCO1L | —     | 3     |Rp28.000|  21 | |
|                  | | ~02/08~ |~VOID-03~|~GULAKU1~| —     | ~5~   |~16.500~| ~0~ | | <- Kuning + Coret
|                  | | 02/08/25| S-004   | SUNCO1L | —     | 20    |Rp28.000|  -5 | | <- Merah Muda
|                  | |                                                            | |
|                  | | Keterangan: [ ] Stok negatif  [ ] Void (dicoret) [ ] Normal| |
|                  | |                               [Batal] [Simpan ke Database] | |
|                  | +------------------------------------------------------------+ |
|                  |                                                                |
|                  | +------------------------------------------------------------+ |
|                  | | Riwayat File Diunggah                                      | |
|                  | | NO | NAMA FILE          | TANGGAL UPLOAD | KATEGORI | AKSI | |
|                  | | 1  | [pdf] BIMOLI..pdf  | 01/08/2025     | [Minyak] |  :   | |
|                  | +------------------------------------------------------------+ |
| (A) Admin  Staff |                                                                |
+------------------+----------------------------------------------------------------+
```

#### B. Rincian Komponen dan Perilaku Interaktif
1. **Header Halaman**:
   * Menampilkan *breadcrumb* `Beranda > Tambah Data`, judul **Tambah Data** (`24px`, *bold*), dan subjudul `Tambah data penjualan dan stok sesuai format`.
2. **Kartu 1 — Form Input Unggah Dokumen PDF Secara *Batch* (`BBT-04`, `BBT-08`)**:
   * Kontainer kartu putih yang memuat kotak teks berlatar `#F8FAFC` di sisi kiri untuk menampilkan daftar nama berkas `.pdf` yang dipilih dalam huruf *monospace* (contoh: `BIMOLI REF 1L.pdf, SUNCO REF 1L.pdf`).
   * Tombol aksi biru **`+ Tambah`** di sisi kanan untuk memilih satu atau beberapa berkas PDF sekaligus (*multiple file upload*). Jika pengguna memilih berkas selain `.pdf`, sistem menolak dan menampilkan pesan `"Format file tidak didukung. Gunakan file PDF"` (`BBT-08`).
3. **Kartu 2 — Tabel `Pratinjau Data Terekstrak` (`KF-03`, `KF-05`, `BBT-04`, `BBT-06`)**:
   * **Header Kartu**: Judul **Pratinjau Data Terekstrak** (`16px`, *bold*) dan subjudul instruksional `Periksa hasil ekstraksi sebelum menyimpan ke database` (`13px`, `#94A3B8`).
   * **Struktur $7$ Kolom Wajib Hasil Ekstraksi (`KF-03`)**:
     1. `TANGGAL` (contoh: `01/08/25`, `02/08/25`, `03/08/25`)
     2. `REF#` (contoh: `S-001`, `S-002`, `VOID-003`, `S-004`, `S-005`, `S-006`)
     3. `KODE` (contoh: `SUNCO1L`, `BIMOLI2L`, `GULAKU1K`, `RATU10KG`, `GULPREM` / kode transaksi)
     4. `MASUK` (nilai barang masuk atau tanda `—` jika kosong)
     5. `KELUAR` (nilai barang keluar atau tanda `—` jika kosong)
     6. `HARGA` (format `Rp28.000`, `Rp42.000`, `Rp16.500`, `Rp135.000`, `Rp9.500`)
     7. `QTY` (saldo stok akhir dicetak tebal: `21`, `24`, `0`, `-5`, `12`, `-3`)
   * **Aturan Penanda Visual Anomali Otomatis pada Tabel Pratinjau**:
     * **Kondisi Normal**: Latar belakang baris putih bersih, teks hitam/abu-abu standar.
     * **Kondisi Transaksi Batal / *Void* (`BBT-06`)**: Seluruh baris diberi latar kuning lembut (`#FEFCE8` / `#FEF9C3`) dan teks pada kolom-kolomnya diberi garis coretan tengah (*strikethrough* / `text-decoration: line-through`), contoh pada baris `02/08/25 | VOID-003 | GULAKU1K | — | 5 | Rp16.500 | 0`.
     * **Kondisi Stok Negatif (`QTY < 0`)**: Seluruh baris diberi latar merah muda lembut (`#FEF2F2` / `#FEE2E2`) dan angka pada kolom `QTY` dicetak **tebal merah** (`#DC2626`), contoh pada baris `S-004` (`QTY: -5`) dan `S-006` (`QTY: -3`).
   * **Legenda Tabel & Tombol Konfirmasi Penyimpanan**:
     * Di bawah tabel sisi kiri terdapat keterangan warna (**`Keterangan:`**):
       * Kotak merah muda (`#FEE2E2`) = `Stok negatif`
       * Kotak kuning (`#FEF9C3`) = `Void (dicoret)`
       * Kotak putih bergaris tepi = `Normal`
     * Di bagian kanan bawah kartu terdapat dua tombol aksi:
       * Tombol sekunder **`Batal`** (latar putih, *border* `#CBD5E1`, teks hitam) untuk membatalkan pratinjau.
       * Tombol primer **`[Ikon Database] Simpan ke Database`** (latar biru `#1D4ED8`, teks putih tebal) untuk mengeksekusi *pipeline* ETL penuh, memuat data ke *Data Warehouse* PostgreSQL, serta memperbarui analitik OLAP dan *K-Means Clustering*.
4. **Kartu 3 — Tabel `Riwayat File Diunggah` (`BBT-07`)**:
   * **Header Kartu**: Judul **Riwayat File Diunggah** (`16px`, *bold*).
   * **Struktur $5$ Kolom Tabel Riwayat**:
     1. `NO`: Nomor urut (`1`, `2`, `3`, `4`, `5`).
     2. `NAMA FILE`: Ikon dokumen PDF berwarna merah diikuti nama berkas dicetak tebal (contoh: `BIMOLI REF 1L.pdf`, `SUNCO REF 1L.pdf`, `BERAS MEDIUM 5KG.pdf`, `GULAKU 1KG.pdf`, `TELUR ISI 4.pdf`).
     3. `TANGGAL UPLOAD`: Tanggal berkas disimpan ke sistem (`01/08/2025`, `02/08/2025`, `03/08/2025`).
     4. `KATEGORI PRODUK`: *Badge* kapsul berwarna sesuai kategori (`Minyak Goreng`, `Beras`, `Gula Pasir`, `Telur`).
     5. `AKSI`: Tombol ikon menu tiga titik vertikal (`⋮`) untuk opsi manajemen dokumen.
   * **Footer Tabel**: Kontrol navigasi halaman (*pagination*) di pojok kanan bawah.

---

## 7. Matriks Ketertelusuran Desain Antarmuka terhadap Pengujian (BBT & UAT)

| Halaman Antarmuka | Komponen Kunci yang Dirancang | Keterkaitan Kebutuhan & Pengujian |
| :--- | :--- | :--- |
| **Halaman Login** | Form `Username`, `Kata Sandi` (*toggle visibility*), Tombol `Masuk`, Notifikasi *error* kredensial | `KF-01`, `KNF-02`, `BBT-01`, `BBT-02`, `UAT-01` |
| **Halaman Beranda** | *Banner* Merah `Produk Stok Negatif`, 4 Kartu KPI Bulanan, *Bar Chart* Kategori, *Donut Chart* Segmentasi Stok | `KF-05`, `KNF-01`, `BBT-14`, `UAT-04`, `UAT-05`, `UAT-06` |
| **Halaman Penjualan** | Filter Bulan & Tahun, 3 Kartu *Top 5* (Terlaris, Tidak Laku, Teruntung), *Line Chart* Tren Bulanan, *Grouped Bar Chart* 3 Bulan Terakhir, Tabel Transaksi + *Search* | `KF-05`, `KNF-01`, `BBT-09`, `BBT-20`, `UAT-04`, `UAT-07`, `UAT-09` |
| **Halaman Stok Barang** | Kartu *Silhouette Score* & DBI, 3 Kartu *Top 5* FSN (*Fast*, *Slow*, *Non-Moving*), *Scatter Plot* Klaster, *Horizontal Bar Chart* Sentroid, Tabel Riwayat Stok + Penanda Baris Merah | `KF-05`, `KF-06`, `BBT-13` s.d. `BBT-17`, `BBT-21`, `UAT-05`, `UAT-08`, `UAT-10`, `UAT-11` |
| **Halaman Tambah Data** | Input Unggah *Batch* PDF, Tabel Pratinjau 7 Kolom (Sorotan Kuning *Strikethrough* `Void` & Merah Muda `Stok Negatif`), Legenda, Tombol `Simpan ke Database`, Tabel Riwayat File | `KF-02`, `KF-03`, `KF-04`, `BBT-04` s.d. `BBT-08`, `BBT-18`, `BBT-19`, `UAT-02`, `UAT-03`, `UAT-06` |