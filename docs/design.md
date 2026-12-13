# SYSTEM & UI/UX DESIGN DOCUMENT (`design.md`)
**Implementasi *Business Intelligence* dengan Metode OLAP dan *K-Means Clustering* untuk Analisis Penjualan dan Segmentasi Stok Barang pada KSU SIDI Mart**

---

## 1. Ikhtisar Perancangan Sistem

Dokumen ini menjabarkan rancangan alur umum sistem (Subbab 3.2.2), pemodelan perilaku UML (*Use Case* & *Activity Diagram*, Subbab 3.2.8), serta spesifikasi desain antarmuka (*UI/UX Design Specification*, Subbab 3.2.9 — Gambar 3.15 hingga Gambar 3.19) berdasarkan **Bab III Skripsi**.

Sistem memiliki dua *dashboard* analitik utama (**Penjualan — OLAP** dan **Stok Barang — *K-Means Clustering***) yang didukung oleh halaman **Login**, halaman **Beranda**, dan halaman **Tambah Data** (*batch PDF upload & preview*), seluruhnya dirancang untuk cakupan **13 kategori barang** KSU SIDI Mart periode 2024.

---

## 2. Perancangan Alur Umum Sistem (Subbab 3.2.2, Gambar 3.1)

```mermaid
flowchart TD
    Start(["Mulai"]) --> Login["Input kredensial login"]
    Login --> ValidCred{"Kredensial valid?"}
    ValidCred -- "Tidak" --> ErrCred["Tampilkan pesan: Kredensial tidak valid"]
    ErrCred --> Login
    ValidCred -- "Ya" --> Beranda["Halaman Beranda & ringkasan KPI"]

    Beranda --> Menu{"Pilih menu?"}

    Menu -- "Penjualan" --> PageSales["Halaman Penjualan"]
    PageSales --> HasSales{"Data tersedia?"}
    HasSales -- "Tidak" --> EmptySales["Pesan data kosong, arahkan ke Tambah Data"]
    EmptySales --> PageUpload
    HasSales -- "Ya" --> ExecOLAP["Eksekusi kueri OLAP"]
    ExecOLAP --> DashSales["Dashboard penjualan & tabel transaksi"]
    DashSales --> EndNode(["Selesai"])

    Menu -- "Stok Barang" --> PageStock["Halaman Stok Barang"]
    PageStock --> HasStock{"Data stok tersedia?"}
    HasStock -- "Tidak" --> EmptyStock["Pesan data kosong, arahkan ke Tambah Data"]
    EmptyStock --> PageUpload
    HasStock -- "Ya" --> DashStock["Dashboard segmentasi & riwayat stok"]
    DashStock --> EndNode

    Menu -- "Tambah Data" --> PageUpload["Halaman Tambah Data"]
    PageUpload --> UploadPdf["Unggah berkas PDF stock control (tunggal/batch)"]
    UploadPdf --> ValidPdf{"Format, 7 kolom & deduplikasi valid?"}
    ValidPdf -- "Tidak" --> RejectPdf["Tolak berkas & tampilkan notifikasi galat deskriptif"]
    RejectPdf --> PageUpload
    ValidPdf -- "Ya" --> ExtractPdf["Ekstraksi PDF, deteksi void & stok negatif"]
    ExtractPdf --> Preview["Tampilkan pratinjau data terekstrak"]
    Preview --> ConfirmSave{"Simpan ke database?"}
    ConfirmSave -- "Batal" --> PageUpload
    ConfirmSave -- "Ya" --> RunETL["Jalankan ETL & muat ke Data Warehouse"]
    RunETL --> CheckETL{"ETL berhasil?"}
    CheckETL -- "Tidak" --> ErrETL["Rollback & tampilkan log error ETL"]
    ErrETL --> PageUpload
    CheckETL -- "Ya" --> Agg5["Agregasi 5 fitur & normalisasi Min-Max"]
    Agg5 --> MinItems{"Item aktif minimal 3?"}
    MinItems -- "Tidak" --> NotifyMin["Notifikasi data belum cukup untuk klaster (DW tetap tersimpan)"]
    NotifyMin --> EndNode
    MinItems -- "Ya" --> RunKM["Multi-run K-Means (k=3, n_init=10), Silhouette & DBI"]
    RunKM --> SaveKM["Simpan hasil klaster, skor evaluasi & riwayat unggah"]
    SaveKM --> NotifyOK["Tampilkan notifikasi proses berhasil"]
    NotifyOK --> EndNode

    Menu -- "Logout / Idle > 30 mnt" --> DoLogout["Akhiri sesi pengguna & kembali ke Login"]
```

---

## 3. Pemodelan Perilaku Sistem dengan UML (Subbab 3.2.8)

### 3.1. *Use Case Diagram* (Gambar 3.10 & Tabel 3.9)
Aktor tunggal **`Staff`** (staf admin / manajer KSU SIDI Mart) berinteraksi dengan 6 *use case* berikut:

| *Use Case* | Relasi | Deskripsi Fungsional |
| :--- | :--- | :--- |
| **Login Sistem** | Disertakan (`<<include>>`) oleh seluruh menu utama | Memverifikasi kredensial *username* dan kata sandi aktor sebelum membuka akses modul sistem. |
| **Akses Beranda** | `<<include>>` Login Sistem | Menampilkan ringkasan KPI operasional bulanan, peringatan produk stok negatif, grafik penjualan 13 kategori, dan proporsi segmentasi FSN. |
| **Akses Menu Penjualan** | `<<include>>` Login Sistem & `Visualisasi Analitik Dashboard` | Menyajikan analisis penjualan multidimensi berbasis OLAP (peringkat produk, tren bulanan, perbandingan kategori, dan tabel transaksi lintas 13 kategori). |
| **Akses Menu Stok Barang** | `<<include>>` Login Sistem & `Visualisasi Segmentasi Stok Barang` | Menyajikan hasil klasterisasi *K-Means* (metrik evaluasi, kartu produk per klaster FSN, *scatter plot*, grafik sentroid 5 fitur, dan tabel riwayat mutasi stok). |
| **Menambahkan Data** | `<<include>>` Login Sistem | Memfasilitasi unggah berkas PDF *stock control* (tunggal/batch), pratinjau anomali data, eksekusi *pipeline* ETL ke DW, serta pembaruan hasil *K-Means*. |
| **Logout Sistem** | `<<include>>` Login Sistem | Mengakhiri sesi pengguna secara manual dan mengarahkan kembali ke `/login`. |

### 3.2. Ringkasan 4 *Activity Diagram* (Gambar 3.11–3.14)
1. **Autentikasi Pengguna (Gambar 3.11)**: Sistem tampilkan halaman login -> `Staff` isi kredensial & klik Masuk -> Sistem validasi ke PostgreSQL -> jika tidak valid tampilkan `"Kredensial tidak valid"`, jika valid aktifkan sesi (timeout 30 menit tidak aktif) & tampilkan Beranda.
2. **Menu Analisis Penjualan (Gambar 3.12)**: `Staff` pilih Penjualan -> Sistem cek ketersediaan data di `Fact_Penjualan` -> jika kosong tampilkan pesan & arahkan ke Tambah Data; jika ada jalankan kueri OLAP -> `Staff` ubah filter waktu/kategori/pencarian -> Sistem perbarui grafik & tabel.
3. **Menu Segmentasi Stok Barang (Gambar 3.13)**: `Staff` pilih Stok Barang -> Sistem cek `segmentasi_stok` & `Fact_Stok` -> jika kosong arahkan ke Tambah Data; jika ada tampilkan skor evaluasi, peringatan stok negatif, grafik, & tabel -> `Staff` ubah filter waktu/kategori/segmen FSN/pencarian -> Sistem perbarui visualisasi & tabel.
4. **Menu Tambah Data (Gambar 3.14)**: `Staff` pilih Tambah Data -> Sistem tampilkan form unggah & tabel riwayat -> `Staff` unggah berkas PDF -> Sistem validasi ekstensi, 7 kolom, & deduplikasi -> jika gagal tampilkan galat deskriptif; jika valid tampilkan pratinjau (*void* & stok negatif) -> `Staff` konfirmasi Batal (kembali ke form) atau Simpan -> Sistem jalankan ETL + *K-Means*, simpan ke PostgreSQL, perbarui riwayat, tampilkan notifikasi berhasil.

---

## 4. Sistem Desain Global (*Design Tokens & Layout Shell*)

### 4.1. Palet Warna Semantik

| Token Warna | Kode Hex | Penggunaan Komponen |
| :--- | :---: | :--- |
| **Primary Blue** | `#1D4ED8` / `#2563EB` | Tombol aksi utama (`Masuk`, `+ Pilih File PDF`, `Simpan ke Database`), menu aktif *sidebar*, batang grafik utama, nilai produk terlaris & metrik evaluasi. |
| **Canvas Background** | `#F8FAFC` | Latar belakang utama halaman di luar kartu untuk kontras bersih (*light mode*). |
| **Surface / Card** | `#FFFFFF` | Kartu KPI, kontainer grafik, *sidebar*, kartu *login*, tabel (`border: 1px solid #E2E8F0`, `rounded-xl`). |
| **Danger / Negative Red** | `#DC2626` | *Banner* `Peringatan Produk Stok Negatif`, nilai `STOK KELUAR BULAN INI`, segmen `Non-Moving`, teks `5 Barang Tidak Laku`, nilai `SISA STOK` / `QTY < 0`. |
| **Soft Red Row** | `#FEF2F2` / `#FEE2E2` | Sorotan baris `QTY < 0` pada tabel Pratinjau & Riwayat Stok, serta *badge* `SALE Keluar` / `TRF- Stok Keluar`. |
| **Warning / Void Yellow** | `#FEF9C3` / `#FEFCE8` | Sorotan baris transaksi batal (`Void`) disertai `line-through` pada tabel Pratinjau. |
| **Slow-Moving Amber** | `#D97706` / `#F59E0B` | Indikator klaster `Slow-Moving` (donut, scatter plot, legenda, kartu sampel). |
| **Success / Fast Green** | `#16A34A` / `#DCFCE7` | Nilai `STOK MASUK BULAN INI`, segmen `Fast-Moving`, nominal `5 Barang Teruntung` & kolom `KEUNTUNGAN`, *badge* kualitas klaster (`Kuat`/`Baik`), *badge* `TRF+ Stok Masuk` & status `Tersimpan`. |

### 4.2. Tipografi & Format Data
* **Font**: `Inter` (*sans-serif*) untuk UI; `JetBrains Mono` (*monospace*) untuk kolom `NOTA`, `REF#`, dan nama berkas PDF.
* **Format Nominal**: `Rp28.000`, `Rp2.450.000`; sumbu grafik ringkas menggunakan satuan juta (`Rp juta`).
* **Format Tanggal**: `DD/MM/YYYY` (contoh: `01/08/2024` pada tabel transaksi, `01-08-2024` pada tabel pratinjau sesuai format PDF sumber).
* **Nilai Kosong pada Pratinjau**: Ditampilkan dengan em-dash (`—`).

### 4.3. *Global Left Sidebar* (`260px`, dapat diciutkan)
1. **Header**: Logo KSU SIDI Mart, judul **KSU SIDI MART**, subjudul **BUSINESS INTELLIGENCE**, dan tombol ciutkan *sidebar*.
2. **Menu Navigasi**:
   * `Beranda` (`/`)
   * `Penjualan` (`/penjualan`)
   * `Stok Barang` (`/stok-barang`)
   * `Tambah Data` (`/tambah-data`)
3. **Footer**: Avatar inisial `S`, nama **`Staff KSU SIDI Mart`**, peran **`Staff`**, serta tombol ikon **`Logout`** (`POST /api/auth/logout`).

---

## 5. Spesifikasi 5 Halaman Antarmuka (Subbab 3.2.9, Gambar 3.15–3.19)

### 5.1. Halaman 1 — Login (`/login`, Gambar 3.15)
* Kartu putih terpusat (`max-width: 420px`) tanpa *sidebar*.
* Identitas atas: ikon logo KSU SIDI Mart, judul **`Selamat datang di KSU SIDI Mart`**, subjudul **`Sistem Business Intelligence: Analisis Penjualan (OLAP) & Segmentasi Stok (K-Means)`**.
* Form masukan:
  * **`Username`** (*placeholder*: `"Masukkan username Staff"`).
  * **`Kata Sandi`** (*placeholder*: `"Masukkan kata sandi Anda"`, disertai ikon mata *toggle show/hide*).
  * Tombol biru penuh **`Masuk`**.
* Catatan kaki: `"Akses khusus Staff internal KSU SIDI Mart (sesi otomatis berakhir setelah 30 menit tidak aktif)."`.
* Umpan balik kesalahan:
  * Alert merah `"Kredensial tidak valid"` saat autentikasi gagal (`BBT-02`).
  * Alert kuning/merah `"Sesi telah berakhir"` saat diarahkan dari `?expired=1` (`BBT-03`).

### 5.2. Halaman 2 — Beranda (`/`, Gambar 3.16)
* **Header**: Breadcrumb `Beranda`, judul **Beranda**, subjudul `"Ringkasan kinerja penjualan dan status persediaan KSU SIDI Mart (Periode 2024)"`, dan pemilih periode (`Bulan` & `Tahun`, mis. `Desember 2024`) di kanan atas.
* **Banner Peringatan Stok Negatif (`KF-05`, `BBT-14`)**: Kontainer merah penuh (`#DC2626`) muncul kondisional apabila ada produk dengan `QTY < 0`. Memuat judul **`Peringatan Produk Stok Negatif`**, jumlah & contoh nama produk, serta tombol **`Lihat Detail`** yang mengarahkan ke `/stok-barang?negativeOnly=true`.
* **4 Kartu KPI (Grid 4 Kolom)**:
  1. `PENJUALAN BULAN INI` (jumlah transaksi `SALE` non-void, lencana persentase *MoM*, ringkasan omzet & margin laba kotor, serta subteks).
  2. `STOK MASUK BULAN INI` (angka hijau, lencana *MoM*, mutasi `TRF+` & `ADJ+`).
  3. `STOK KELUAR BULAN INI` (angka merah, lencana *MoM*, mutasi `SALE`, `TRF-`, & `ADJ-`).
  4. `PRODUK TERLARIS BULAN INI` (nama produk biru + kuantitas terjual beserta `satuan` dinamis).
* **Panel `Ringkasan Insight Utama` (`InsightPanel`, Grid 2×2)**: Kartu *insight* otomatis berbasis aturan (pertumbuhan pendapatan *MoM*, konsentrasi Pareto 3 kategori teratas, risiko produk `Fast-Moving` stok negatif, dan potensi *overstock* `Non-Moving`) lengkap dengan tautan aksi langsung ke halaman terkait.
* **Panel Visualisasi Bawah (Grid 2 Kolom)**:
  * **Kiri — Grafik Batang Horizontal `Penjualan per Kategori (13 Kategori)`**: Total nilai penjualan tahun berjalan (Rp juta) lintas 13 kategori diurutkan dari nilai tertinggi, dilengkapi *tooltip* rincian agar seluruh label kategori terbaca jelas.
  * **Kanan — Grafik Donat `Segmentasi Stok (K-Means)`**: Total item aktif (*non-deleted*) di tengah donat, irisan tiga warna (*Fast-Moving* hijau, *Slow-Moving* oranye, *Non-Moving* merah) beserta legenda jumlah item dan persentase.
* **Kondisi Kosong (`BBT-10`)**: Jika *data warehouse* masih kosong, tampilkan *empty state* informatif dengan tombol langsung ke `/tambah-data`.

### 5.3. Halaman 3 — Penjualan (`/penjualan`, Gambar 3.17)
* **Header & Kontrol Filter OLAP (`BBT-11`)**: Breadcrumb `Beranda > Penjualan`, judul **Penjualan**, subjudul `"Analisis transaksi penjualan multidimensi berbasis OLAP"`. Kanan atas: multi-select **`Semua Kategori (13)`**, dropdown **`Bulan`**, dan dropdown **`Tahun`**.
* **Baris 1 — 3 Kartu Peringkat Produk (*Drill-down*, `BBT-09`)**:
  1. `5 Barang Terlaris` (kuantitas terjual tertinggi, teks biru dengan `satuan` dinamis).
  2. `5 Barang Tidak Laku` (dilengkapi subjudul penjelas & *toggle* `Terendah` | `0 Terjual`, teks merah dengan `satuan` dinamis).
  3. `5 Barang Teruntung` (total `LabaKotor` tertinggi, teks hijau `Rp...`).
* **Baris 2 — Panel `Ringkasan Insight Penjualan` (`InsightPanel`, Grid 3 Kolom)**: Sorotan bulan puncak/terendah, pertumbuhan kategori 3 bulan terakhir, serta audit margin laba kotor & transaksi *fallback last cost*.
* **Baris 3 — 2 Grafik Analitik OLAP**:
  * **Kiri — Line Chart `Tren Penjualan per Bulan`** (*Roll-up* 12 bulan `Jan–Des`, satuan Rp juta).
  * **Kanan — Grouped Bar Chart `Perbandingan Penjualan per Kategori`** (*Dice* 3 bulan terakhir; *default* menampilkan **5 kategori dengan penjualan tertinggi** saat opsi "Semua Kategori" aktif, dan menyesuaikan secara dinamis ketika pengguna memilih kategori tertentu).
* **Baris 4 — Tabel `Data Transaksi Penjualan`**:
  * Header dengan kotak pencarian **`Cari nama produk atau nota...`** (`BBT-12`).
  * 9 kolom dengan *server-side sorting* klik tajuk (default `TANGGAL DESC`): `NOTA`, `TANGGAL`, `NAMA PRODUK`, `KATEGORI` (*badge* warna), `HARGA JUAL`, `HARGA BELI`, `QTY`, `HARGA TOTAL`, `KEUNTUNGAN` (hijau tebal; abu-abu dengan ikon info/tooltip untuk indikasi *fallback last cost* `Rp0`, merah jika negatif) + paginasi server.

### 5.4. Halaman 4 — Stok Barang (`/stok-barang`, Gambar 3.18)
* **Header & Kontrol Filter (`BBT-15`, `BBT-17`)**: Breadcrumb `Beranda > Stok Barang`, judul **Stok Barang**, subjudul `"Hasil segmentasi stok K-Means Clustering (kerangka FSN) dan riwayat mutasi"`. Kanan atas: dropdown **`Semua Segmen`** (`Fast-Moving`, `Slow-Moving`, `Non-Moving`), dropdown **`Semua Kategori (13)`**, **`Bulan`**, dan **`Tahun`**.
* **Baris 1 — 2 Kartu Metrik Evaluasi Klaster (`BBT-13`, `BBT-21`)**:
  * **`Silhouette Coefficient`**: Nilai numerik + ikon *tooltip* + *badge* kualitas (`Struktur Klaster: Kuat (> 0.70)` / `Memadai (>= 0.50)` / `Perlu Evaluasi (< 0.50)`).
  * **`Davies-Bouldin Index (DBI)`**: Nilai numerik + ikon *tooltip* + *badge* (`Separasi Klaster: Baik (mendekati 0)`).
* **Baris 2 — Panel `Ringkasan Insight Stok` (`InsightPanel`, Grid 3 Kolom)**: Deteksi `Fast-Moving` dengan `StockoutDays > 30`, `Non-Moving` dengan `StokTutup > 0` (keduanya dilengkapi tombol aksi pembuka modal dengan *preset* terkait), serta rasio *gap* perputaran antar sentroid klaster.
* **Baris 3 — 3 Kartu Sampel Segmen FSN & Rekomendasi Aksi**:
  * `5 Barang Fast-Moving` (titik hijau, `satuan/thn`), `5 Barang Slow-Moving` (titik oranye, `satuan/thn`), `5 Barang Non-Moving` (titik merah, `satuan/thn`), masing-masing disertai blok catatan rekomendasi aksi FSN ringkas.
* **Baris 4 — 2 Grafik Karakterisasi Klaster**:
  * **Kiri — *Scatter Plot* `Sebaran Klaster K-Means`**: Sumbu-X `Total Stok Keluar (StokKeluar)`, Sumbu-Y `Stok Penutup (StokTutup)`, titik berwarna per segmen FSN, dilengkapi tombol **`Detail Klaster →`** untuk membuka modal tabel lengkap seluruh item per klaster dengan pencarian, *chip preset* filter cepat (`Semua Item`, `Fast-Moving Stockout > 30 hr`, `Non-Moving Stok > 0`), *server-side sorting* pada seluruh 9 kolom (default `KELUAR DESC`), dan paginasi.
  * **Kanan — *Horizontal Bar Chart* `Perbandingan Nilai Sentroid per Klaster`**: Menampilkan profil rata-rata **5 fitur ternormalisasi (skala `0–1`)** (`StokBuka`, `StokMasuk`, `StokKeluar`, `StokTutup`, `StockoutDays`) pada masing-masing klaster `Fast-Moving`, `Slow-Moving`, dan `Non-Moving`.
* **Baris 5 — Tabel `Data Transaksi Stok`**:
  * Header dengan kotak pencarian **`Cari produk atau nota...`** (`BBT-16`).
  * 7 kolom dengan *server-side sorting* klik tajuk (default `TANGGAL DESC`): `NOTA`, `TANGGAL`, `NAMA PRODUK`, `KATEGORI TRANSAKSI` (*badge* semantik untuk `OPN`, `TRF+`, `TRF-`, `SALE`, `ADJ+`, `ADJ-`), `STOK SEBELUM` (aritmetika per baris Opsi A: `—` untuk `OPN` dengan `NULLS LAST`, selainnya `SISA STOK - KUANTITAS`), `KUANTITAS` (tanda `+` eksplisit untuk masuk positif non-`OPN`), `SISA STOK`.
  * Sorotan baris merah muda (`#FEF2F2`) dan angka `SISA STOK` merah tebal jika `SISA STOK < 0` (`KF-05`, `BBT-14`).

### 5.5. Halaman 5 — Tambah Data (`/tambah-data`, Gambar 3.19)
* **Header**: Breadcrumb `Beranda > Tambah Data`, judul **Tambah Data**, subjudul `"Unggah berkas PDF laporan stock control KSU SIDI Mart untuk proses ETL dan segmentasi stok"`.
* **Kartu 1 — Formulir Unggah *Batch* PDF (`KF-01`, `BBT-04`, `BBT-05`, `BBT-07`, `BBT-08`)**:
  * Kotak input menampilkan daftar nama berkas `.pdf` yang dipilih (font *monospace*) dan tombol biru **`+ Pilih File PDF`** (`multiple` upload).
  * Subteks panduan 7 kolom wajib dan alert deskriptif apabila ekstensi non-PDF (`"Format file tidak didukung. Gunakan file PDF"`), kolom hilang, atau berkas duplikat.
* **Kartu 2 — Tabel `Pratinjau Data Terekstrak` (`KF-05`, `BBT-04`, `BBT-06`)**:
  * Menampilkan *pill* metadata item sampel (kode barcode, nama, kategori, satuan) serta 7 kolom wajib: `TANGGAL`, `REF#`, `KODE`, `MASUK`, `KELUAR`, `HARGA`, `QTY`.
  * Penanda visual otomatis:
    * **Stok negatif (`QTY < 0`)**: latar baris `#FEF2F2` dan angka `QTY` merah tebal.
    * **Transaksi *void* (3 baris `REF#` sama)**: latar baris `#FEF9C3` dengan garis coretan (`line-through`).
    * **Transaksi normal**: latar putih.
  * Legenda 3 warna di kiri bawah; tombol **`Batal`** dan **`Simpan ke Database`** di kanan bawah (aktif hanya bila validasi lulus dan tidak duplikat) disertai indikator status progres saat ETL + *K-Means* berjalan.
* **Kartu 3 — Tabel `Riwayat File Diunggah` (`BBT-07`)**:
  * 6 kolom: `NO` (non-sortable), `NAMA FILE` (ikon PDF + nama, *sortable*), `TANGGAL UPLOAD` (*sortable*, default `DESC`), `CAKUPAN / KATEGORI` (*badge*, *sortable*), `STATUS` (*badge* hijau `Tersimpan` / merah `Gagal`, *sortable*), dan `AKSI` (`⋮`, non-sortable) dengan paginasi server. Tabel pratinjau (`PdfPreviewTable`) sengaja tidak diberi *sorting* agar urutan kronologis ekstraksi dan pola 3 baris *void* tetap utuh (`BBT-06`).

---

## 6. Matriks Ketertelusuran UI terhadap Kebutuhan & Pengujian

| Halaman | Komponen Utama | Kebutuhan & Skenario Uji |
| :--- | :--- | :--- |
| **Login (`/login`)** | Form `Username`, `Kata Sandi` (*show/hide*), alert kredensial & sesi berakhir | `KF-06`, `KNF-02`, `BBT-01`–`BBT-03`, `UAT-01` |
| **Beranda (`/`)** | Banner merah stok negatif + `Lihat Detail`, 4 KPI (+ *MoM* & margin), `InsightPanel` 2×2, Horizontal Bar 13 kategori, Donut FSN | `KF-05`, `KF-07`, `KF-08`, `KNF-01`, `BBT-10`, `BBT-14`, `UAT-04`–`UAT-06` |
| **Penjualan (`/penjualan`)** | Filter 13 kategori + waktu, 3 kartu Top 5 (+ *toggle* `0 Terjual`), `InsightPanel` 3 kolom, Line Chart tren, Grouped Bar 3 bln, Tabel 9 kolom (*sortable*, `HARGA JUAL` & `HARGA BELI`) + cari | `KF-07`, `KNF-01`, `BBT-09`–`BBT-12`, `BBT-20`, `UAT-04`, `UAT-07`, `UAT-09` |
| **Stok Barang (`/stok-barang`)** | Filter segmen/kategori/waktu, Silhouette & DBI, `InsightPanel` + rekomendasi aksi FSN, 3 kartu FSN, Scatter + Detail Klaster (*sortable* + *preset*), Bar Sentroid 5 fitur, Tabel 7 kolom mutasi stok (*sortable*, `STOK SEBELUM`) | `KF-05`, `KF-08`, `BBT-13`–`BBT-17`, `BBT-21`, `UAT-05`, `UAT-08`, `UAT-10`, `UAT-11` |
| **Tambah Data (`/tambah-data`)** | Unggah *batch* PDF, Pratinjau 7 kolom statis (kuning *void* + merah `QTY < 0`), `Batal`/`Simpan`, Riwayat unggahan (*sortable* 4 kolom data) | `KF-01`–`KF-05`, `BBT-04`–`BBT-08`, `BBT-18`, `BBT-19`, `UAT-02`, `UAT-03`, `UAT-06` |
