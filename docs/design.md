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

### 4.1. Arsitektur 3 Sistem Warna Terpisah (WCAG AA)
Seluruh warna UI dipisahkan secara semantik pada [designTokens.ts](../src/lib/designTokens.ts) dan [globals.css](../src/app/globals.css) agar warna bahaya (`#DC2626`) tidak bertabrakan dengan kategori maupun klaster FSN:

1. **Sistem 1 — Warna Status & Netral**:
   * **Primary Blue** (`#2563EB` / `#1D4ED8`, subtle `#EFF6FF`): Tombol aksi utama (`Masuk`, `Pilih File`, `Simpan ke Database`), item aktif *sidebar* (gaya soft-blue pill), penanda puncak grafik, dan tautan aksi.
   * **Canvas & Surface** (`#F8FAFC` / `#FFFFFF` / subtle `#F1F5F9`): Kontras bersih *light mode*, border kartu `#E2E8F0` (`rounded-xl`, `12px`), border input `#64748B` (`rounded-lg`, `8px`).
   * **Danger Red** (`#DC2626`, teks `#991B1B`, latar `#FEF2F2`, border `#FECACA`): Eksklusif untuk peringatan produk stok negatif (`Stok Akhir < 0`), stockout kritis (`Fast-Moving` > 30 hari), garis batas `Stok Akhir = 0`, dan galat validasi/autentikasi.
   * **Warning Amber** (`#D97706`, teks `#92400E`, latar `#FFFBEB`, border `#FDE68A`): Sorotan baris *void* (disertai `line-through` & badge `Void`), peringatan `Hari Kosong > 30`, berkas duplikat, dan transaksi tanpa harga beli (*fallback*).
   * **Success Green** (`#16A34A`, teks `#166534`, latar `#F0FDF4`, border `#BBF7D0`): Lencana pertumbuhan positif *MoM*, nilai `5 Barang Laba Tertinggi` & kolom `KEUNTUNGAN`, kualitas klaster (`Kuat`/`Memadai`/`Separasi Baik`), dan status `Tersimpan`.

2. **Sistem 2 — Klaster FSN (Kombinasi Warna + Bentuk untuk Aksesibilitas Buta Warna)**:
   * **`Fast-Moving`**: Teal `#0D9488` (teks `#115E59`, latar `#F0FDFA`, border `#99F6E4`) + indikator **Lingkaran (`●`)**.
   * **`Slow-Moving`**: Amber `#D97706` (teks `#92400E`, latar `#FFFBEB`, border `#FDE68A`) + indikator **Segitiga (`▲`)**.
   * **`Non-Moving`**: Violet `#7C3AED` (teks `#5B21B6`, latar `#F5F3FF`, border `#DDD6FE`) + indikator **Kotak (`■`)**.

3. **Sistem 3 — 13 Warna Kategorikal Tetap**:
   * Setiap kategori dari 13 kategori produk KSU SIDI Mart (`Pangan`, `Rupa-rupa`, `Air Mineral`, `Rokok`, `Beras`, `Minyak Goreng`, `Susu Bubuk`, `Es Krim`, `Obat-obatan`, `Alat Rumah Tangga`, `Sandang`, `Alat Tulis`, `Alat Listrik`) memiliki palet tetap (swatch `8×8px` + teks + latar lembut) yang konsisten lintas `CategoryBadge`, grafik batang Beranda, dan grafik tren 5 kategori Penjualan.

### 4.2. Tipografi, Standar Istilah & Glosarium
* **Font**: `Inter` (*sans-serif*, ukuran minimum `12px`, `tabular-nums` pada seluruh angka/nominal/tabel); `JetBrains Mono` (*monospace*) untuk kolom `NOTA`, `REF#`, `KODE PRODUK`, dan nama berkas PDF.
* **Standar Istilah Stok Wajib**: `Stok Awal` · `Stok Masuk` · `Stok Keluar` · `Stok Akhir` · `Hari Kosong` (disediakan melalui popover/tombol **`?` / `? Glosarium`** pada Beranda, Penjualan, Stok Barang, dan Tambah Data).
* **Aksesibilitas & Tabel**: Target klik kontrol `>= 40px` (`h-10`), `focus-visible` ring 2px biru, header tabel *sticky* (`#F1F5F9`, tinggi `44px`), tinggi baris `48px`, ikon *sort* hanya tampil pada kolom aktif/hover, serta paginasi lengkap dengan pilihan `Baris per halaman` (`10 / 25 / 50 / 100`, default `25`).
* **Format Nominal & Tanggal**: `Rp28.000`, `Rp248,6 jt`; tanggal `DD/MM/YYYY`; nilai kosong ditampilkan dengan em-dash (`—`).

### 4.3. *Global Left Sidebar* (`248px`, responsif mobile drawer)
1. **Header**: Logo resmi Koperasi KSU SIDI Mart (`36×36px` tanpa kotak latar solid), judul **KSU SIDI MART**, dan subjudul **Business Intelligence**.
2. **Menu Navigasi** (item aktif soft-blue `#EFF6FF` teks `#1D4ED8`, tinggi `44px`):
   * `Beranda` (`/`)
   * `Penjualan` (`/penjualan`)
   * `Stok Barang` (`/stok-barang`)
   * `Tambah Data` (`/tambah-data`)
3. **Footer**: Garis pemisah, avatar inisial `S`, nama **`Staff KSU SIDI Mart`**, peran **`Staff Koperasi`**, dan tombol outlined lebar penuh **`Keluar`** (`h-10`, `POST /api/auth/logout`).

---

## 5. Spesifikasi 5 Halaman Antarmuka & Varian State (Redesign Figma `120:3`)

### 5.1. Halaman 1 — Login (`/login`, 4 Varian: Default, Fokus, Galat, Loading)
* Kartu putih terpusat (`max-width: 488px`, padding `32px`, elevasi shadow modal) tanpa *sidebar*.
* Identitas atas: logo KSU SIDI Mart (`56×56px`), judul 2 baris **`Selamat datang di KSU SIDI Mart`** (`28/36` semibold), subjudul **`Sistem analisis penjualan dan stok untuk staf KSU SIDI Mart`**.
* Form masukan:
  * **`Username`** (*placeholder*: `"Contoh: staf01"`).
  * **`Kata sandi`** (*placeholder*: `"Masukkan kata sandi"`, tombol mata `40×40px` dengan tooltip `"Tampilkan kata sandi"`).
  * Tombol biru penuh **`Masuk`** (berubah menjadi spinner + **`Memproses`** dengan input nonaktif saat loading).
  * Tautan bantuan **`Lupa kata sandi? Hubungi admin koperasi`** + garis pemisah + catatan kaki sesi 30 menit.
* Umpan balik kesalahan:
  * State **Galat** (`BBT-02`): alert merah `"Kredensial tidak valid. Periksa kembali username atau kata sandi Anda."` disertai border merah `2px` dan ikon segitiga peringatan pada kedua input.
  * Alert kuning `"Sesi telah berakhir. Silakan masuk kembali untuk melanjutkan."` saat diarahkan dari `?expired=1` (`BBT-03`).

### 5.2. Halaman 2 — Beranda (`/`)
* **Header**: Breadcrumb `Beranda`, judul **Beranda**, subjudul dinamis `Ringkasan <Bulan> <Tahun>`, dan pemilih periode gabungan (`[📅 Desember | 2024]`) di kanan atas.
* **Banner Peringatan Stok Negatif (`KF-05`, `BBT-14`)**: Kartu merah lembut (`#FEF2F2`, border `#FECACA`) muncul kondisional bila ada produk dengan `Stok Akhir < 0`. Memuat tombol **`Lihat Detail`** (`/stok-barang?negativeOnly=true`) dan tombol **`×`** (`Tutup untuk sesi ini` berbasis `sessionStorage`).
* **3 Kartu KPI (Grid 3 Kolom)**:
  1. `PENJUALAN <BULAN TAHUN>`: Omzet bulanan (`Rp248,6 jt`) sebagai angka utama, lencana *MoM* pendapatan, subteks tebal `13.840 transaksi · Margin 18,4%`, dan footer `Transaksi SALE valid (non-void)`.
  2. `STOK MASUK <BULAN TAHUN>`: Jumlah transaksi masuk (`#0F172A`), lencana *MoM*, dan footer `Transfer masuk (TRF+) & ADJ+`.
  3. `STOK KELUAR <BULAN TAHUN>`: Jumlah transaksi keluar (`#0F172A`), lencana *MoM* biru info, dan footer `Transaksi SALE, TRF-, dan ADJ-`.
* **Panel `Ringkasan Insight Utama` (`InsightPanel`, Grid 2×2)**: Kartu *insight* otomatis berbasis aturan (pertumbuhan pendapatan *MoM*, konsentrasi Pareto 3 kategori teratas dengan tautan ke Penjualan, risiko produk `Fast-Moving` `Stockout > 30 Hari`, dan potensi penumpukan `Non-Moving` berwarna violet — keduanya dapat langsung membuka `Modal Detail Segmentasi Stok`).
* **Tabel `Top 1 Produk Terlaris per Kategori` (`TopCategoryProductsTable`)**: Menampilkan seluruh **13 kategori aktif** (via `LEFT JOIN`, kategori tanpa transaksi menampilkan `—`), badge periode & jumlah kategori, 4 kolom *sortable* (default `PENDAPATAN ↓`: `KATEGORI`, `NAMA PRODUK`, `QTY TERJUAL`, `PENDAPATAN`), serta ringkasan jumlah kategori bertransaksi vs kosong.
* **Panel Visualisasi Bawah (Grid 12 Kolom: 7 + 5)**:
  * **Kiri — `Penjualan per Kategori (13 Kategori)`**: Grafik batang horizontal menggunakan 13 warna tetap Sistem 3, lencana `#1` biru pada kategori teratas, label nominal langsung di kanan batang, dan **klik batang** membuka `/penjualan?kategori=<kategori>&tahun=<tahun>`.
  * **Kanan — `Segmentasi Stok (FSN)`**: Grafik donat warna Sistem 2 (Teal/Amber/Violet) dengan tombol Glosarium `?`, total item aktif di tengah, 3 kartu legenda dengan bentuk & progress bar, dan **klik segmen/kartu** membuka `Modal Detail Segmentasi Stok` langsung di Beranda (menggunakan *fast path* `onlyDetail=true`).
* **Kondisi Kosong (`BBT-10`)**: Jika *data warehouse* masih kosong, tampilkan *empty state* informatif dengan tombol langsung ke `/tambah-data`.

### 5.3. Halaman 3 — Penjualan (`/penjualan`, + Varian Loading & Hasil Kosong)
* **Header & Bar Filter Terpadu (`BBT-11`)**: Breadcrumb `Beranda > Penjualan`, judul **Penjualan**, subjudul `"Analisis transaksi penjualan multidimensi berbasis OLAP"`. Kartu filter di bawah header memuat multi-select **`Kategori`** (dengan swatch warna kategori), **`Bulan`**, **`Tahun`**, tombol **`Reset`**, tombol **`?`** Glosarium, serta banner biru info cakupan filter.
* **Baris 1 — 3 Kartu Peringkat Produk (*Drill-down*, `BBT-09`)**:
  1. `5 Barang Terlaris` (indikator ● Teal, badge `Qty terjual`).
  2. `5 Barang Tidak Laku` (indikator ■ Violet, *toggle* `Terendah` | `0 Terjual`, kueri `LEFT JOIN` aman tanpa klasterisasi).
  3. `5 Barang Laba Tertinggi` (ikon tren hijau, badge `Laba kotor`, nominal hijau).
* **Baris 2 — Panel `Ringkasan Insight Penjualan` (`InsightPanel`, Grid 3 Kolom)**:
  * Puncak & titik terendah tahunan (aksi **`Sorot di grafik tren →`**).
  * Pertumbuhan kategori 3 bulan terakhir (aksi **`Filter kategori <Nama> →`**).
  * Transaksi tanpa harga beli / *fallback last cost* (aksi **`Lihat transaksi →`** yang mengaktifkan filter server-side `fallbackOnly=true`).
* **Baris 3 — 2 Grafik Analitik OLAP**:
  * **Kiri — Line Chart `Tren Penjualan per Bulan`** (*Roll-up* 12 bulan `Jan–Des`, sorotan area biru pada bulan aktif, penanda Puncak & Terendah, tooltip menampilkan Omzet, jumlah transaksi bulanan, dan Margin %).
  * **Kanan — Multi-Series Line Chart `Tren 5 Kategori Teratas (3 Bulan)`**: Garis multi-seri dengan 13 warna tetap Sistem 3, sorotan bulan terakhir, dan label langsung di kanan tiap garis (`Kategori · RpXX jt (+Y,Y%)`).
* **Baris 4 — Tabel `Data Transaksi Penjualan`**:
  * Subjudul dinamis, badge filter `fallbackOnly` (jika aktif), kotak pencarian **`Cari nama produk atau nota...`** dengan tombol hapus `×` (`BBT-12`).
  * 9 kolom *sticky* dengan *server-side sorting* (default `TANGGAL DESC`), tooltip hover gelap `Harga beli tidak tercatat (fallback)`, **Loading Skeleton 5 baris × 48px**, **Empty/No-Results State** (dengan tombol `Reset pencarian & filter` & `Lihat Semua Bulan`), serta paginasi lengkap default **25 baris** (`10 / 25 / 50 / 100`).

### 5.4. Halaman 4 — Stok Barang (`/stok-barang`, + Modal Detail 5 Varian)
* **Header & Bar Filter Terpadu (`BBT-15`, `BBT-17`)**: Breadcrumb `Beranda > Stok Barang`, judul **Stok Barang**, subjudul `"Segmentasi stok K-Means (kerangka FSN) dan riwayat mutasi persediaan"`. Bar filter memuat **`Segmen`**, **`Kategori`**, **`Bulan`**, **`Tahun`**, **`Reset`**, **`?`** Glosarium, dan banner biru info cakupan (menjelaskan bahwa filter Bulan khusus menyaring tabel transaksi stok).
* **Baris 1 — 3 Kartu Top-5 Segmen FSN & Rekomendasi Aksi**:
  * `5 Barang Fast-Moving` (● Teal + pill jumlah item terfilter), `5 Barang Slow-Moving` (▲ Amber + pill jumlah item), `5 Barang Non-Moving` (■ Violet + pill jumlah item), masing-masing disertai blok catatan **`Aksi:`** berwarna segmen.
* **Baris 2 — Panel `Ringkasan Insight Stok` (`InsightPanel`, Grid 3 Kolom)**: Deteksi produk laris kehabisan stok `> 30 hari`, produk tidak laku bertumpuk (`Stok Akhir > 0`), dan rasio kecepatan perputaran antar segmen — ketiganya dilengkapi tautan **`Lihat daftar →`** pembuka Modal Detail.
* **Baris 3 — 2 Grafik Karakterisasi Klaster**:
  * **Kiri — *Scatter Plot* `Sebaran Klaster (K-Means)`**: Sumbu-X `Stok Keluar (unit/thn)`, Sumbu-Y `Stok Akhir`, marker multi-bentuk Sistem 2 (● Teal, ▲ Amber, ■ Violet), garis batas merah putus-putus `Batas Stok Akhir = 0`, *toggle* `Fokus` | `Semua`, dan tombol **`Detail Klaster →`**.
  * **Kanan — *Heatmap Tabel* `Profil Sentroid per Klaster` (`CentroidHeatmapCard`)**: Matriks 3 klaster × 5 fitur standar (`Stok Awal`, `Stok Masuk`, `Stok Keluar`, `Stok Akhir`, `Hari Kosong`) pada skala `0,00–1,00` dengan gradasi biru WCAG AA, tooltip nilai skala asli, dan kesimpulan otomatis.
* **Baris 4 — Kartu Lipat `Kualitas Model Klaster (untuk analis)` (`BBT-13`, `BBT-21`)**:
  * Dapat diciutkan/ditampilkan (`Sembunyikan ^` / `Tampilkan v`), menampilkan lencana ringkas status klaster, **`Silhouette Coefficient`** (presisi **4 desimal**), dan **`Davies-Bouldin Index (DBI)`** (presisi **4 desimal**).
* **Baris 5 — Tabel `Data Transaksi Stok`**:
  * Header dengan checkbox **`Hanya Stok Negatif (< 0)`** dan kotak pencarian **`Cari produk atau nota...`** (`BBT-16`).
  * 7 kolom *sticky* beristilah seragam (*server-side sorting*, default `TANGGAL DESC`): `NOTA`, `TANGGAL`, `NAMA PRODUK`, `KATEGORI TRANSAKSI`, **`STOK AWAL`** (`—` untuk `OPN` dengan `NULLS LAST`), `KUANTITAS`, **`STOK AKHIR`** (baris `#FEF2F2` + pill bahaya `▲ <nilai> · Stok negatif` jika `< 0`, `KF-05`, `BBT-14`).
* **Modal `Detail Segmentasi Stok` (5 Varian: Semua, Fast-Moving Stockout, Non-Moving Bertumpuk, Loading Skeleton, Hasil Pencarian Kosong)**:
  * *Focus trap* aktif di dalam dialog, tombol `Esc` menutup, tombol tutup eksplisit `× Esc`, chip filter preset dengan jumlah item, **penyembunyian otomatis kolom `SEGMEN` (8 kolom)** saat 1 segmen aktif, badge merah `Stok Akhir < 0` & amber `Hari Kosong > 30`, default sort `STOK AKHIR ↓` untuk preset `Non-Moving`, *loading skeleton* 5 baris, *empty search state* dengan tombol `Hapus pencarian`, dan paginasi lengkap tanpa tombol ekspor CSV.

### 5.5. Halaman 5 — Tambah Data (`/tambah-data`, + Varian State Langkah 1 & Dialog Konfirmasi)
* **Header & Stepper 3 Langkah**: Breadcrumb `Beranda > Tambah Data`, judul **Tambah Data**, tombol **`? Glosarium`** di kanan atas, serta stepper **`1. Pilih file`** → **`2. Periksa hasil ekstraksi`** → **`3. Simpan`**.
* **Kartu Langkah 1 — `Pilih File PDF` (`KF-01`, `BBT-04`, `BBT-05`, `BBT-07`, `BBT-08`)**:
  * Zona *drag-and-drop* + tombol **`Pilih File`** (`multiple` upload, maks. 50 MB/berkas, 7 kolom wajib), daftar chip berkas terekstrak dengan tombol hapus `×`.
  * 5 state eksplisit: Kosong (`1a`), Mengunggah dengan progress bar XHR & tombol `Batalkan` (`1b`), Mengekstrak PDF (`1c`), Gagal Dibaca dengan tombol `Coba lagi` & `Hapus` (`1d`), dan File Duplikat menampilkan tanggal unggah lama dengan tombol **`Lewati`** saja untuk mempertahankan integritas `BBT-07` (`1e`).
* **Kartu Langkah 2 — `Periksa Hasil Ekstraksi` (`KF-05`, `BBT-04`, `BBT-06`)**:
  * Bar ringkasan (`halaman · baris · void · stok negatif · gagal dibaca`) + tautan **`Lihat semua anomali →`**.
  * Navigasi per produk: dropdown **`Item: <kode> - <nama> (<kategori> - <satuan>)`** + `Item X dari Y` + tombol **`Sebelumnya`** & **`Berikutnya`**.
  * Tabel 7 kolom non-sortable (`TANGGAL`, `REF#`, `KODE`, `MASUK`, `KELUAR`, `HARGA`, `QTY`) dengan penanda inline badge `Void` (kuning + coretan) dan `Stok negatif` (merah), ringkasan baris valid vs void, serta tombol **`Batal`** dan **`Simpan ke Database`**.
* **Langkah 3 — Dialog Konfirmasi Simpan Data & Notifikasi Sukses**:
  * Dialog fokus terkunci (`Esc` menutup) mengonfirmasi jumlah baris valid & void yang akan diabaikan sebelum menjalankan ETL + *K-Means*.
  * Setelah selesai, tampil kartu sukses hijau dengan rincian baris tersimpan, metrik *Silhouette* & DBI (4 desimal), serta tautan **`Lihat Halaman Stok →`**.
* **Tabel `Riwayat File Diunggah` (`BBT-07`)**:
  * Dilengkapi kotak pencarian **`Cari nama file atau cakupan...`** (*server-side search*) dan 6 kolom *sticky*: `NAMA FILE` (*sortable*), `TANGGAL` (*sortable*, default `DESC`), `CAKUPAN` (*sortable*), **`JUMLAH BARIS`** (*sortable*, rata kanan), `STATUS` (*sortable*: `Diproses`/`Tersimpan`/`Gagal`), dan `AKSI` (`⋮` ekspansi detail ukuran, total baris, SHA-256, dan log ETL) dengan paginasi lengkap default 25 baris.

---

## 6. Matriks Ketertelusuran UI terhadap Kebutuhan & Pengujian

| Halaman | Komponen Utama | Kebutuhan & Skenario Uji |
| :--- | :--- | :--- |
| **Login (`/login`)** | 4 varian state (Default, Fokus + tooltip mata, Galat border merah 2px, Loading `Memproses`), tautan bantuan admin, alert sesi berakhir | `KF-06`, `KNF-02`, `BBT-01`–`BBT-03`, `UAT-01` |
| **Beranda (`/`)** | Banner stok negatif *dismissible* + `Lihat Detail`, 3 KPI (Omzet utama + *MoM*), `InsightPanel` 2×2 (termasuk Stockout & Non-Moving), Tabel `Top 1 Produk Terlaris per Kategori` (13 kategori), Horizontal Bar 13 warna klik-ke-Penjualan, Donut FSN Sistem 2 klik-ke-Modal + Glosarium `?` | `KF-05`, `KF-07`, `KF-08`, `KNF-01`, `BBT-10`, `BBT-14`, `UAT-04`–`UAT-06` |
| **Penjualan (`/penjualan`)** | Bar Filter terpadu (+ Reset & `?`), 3 kartu Top 5 (`5 Barang Laba Tertinggi`, *toggle* `0 Terjual`), `InsightPanel` 3 kolom beraksi (`Sorot tren`, `Filter kategori`, `Lihat transaksi` fallback), Line Chart tren beranotasi, Multi-Series Line Chart 5 kategori berlabel langsung, Tabel 9 kolom (+ Skeleton & Empty State + paginasi 25 baris) | `KF-07`, `KNF-01`, `BBT-09`–`BBT-12`, `BBT-20`, `UAT-04`, `UAT-07`, `UAT-09` |
| **Stok Barang (`/stok-barang`)** | Bar Filter terpadu (+ Reset & `?`), 3 kartu Top-5 FSN Sistem 2 (●/▲/■ + jumlah item), `InsightPanel` 3 kolom, Scatter multi-bentuk + batas `Stok Akhir = 0`, Heatmap Sentroid 3×5, Kartu Lipat Kualitas Model (Silhouette & DBI 4 desimal), Tabel 7 kolom (`STOK AWAL` & `STOK AKHIR`), Modal Detail 5 varian (focus trap, sembunyikan `SEGMEN`) | `KF-05`, `KF-08`, `BBT-13`–`BBT-17`, `BBT-21`, `UAT-05`, `UAT-08`, `UAT-10`, `UAT-11` |
| **Tambah Data (`/tambah-data`)** | Stepper 3 langkah, `? Glosarium`, Dropzone 5 state (XHR progress, error retry, duplikat tombol `Lewati`), Pratinjau 7 kolom navigasi per item + `Lihat semua anomali`, Dialog Konfirmasi Simpan + Notifikasi Sukses, Riwayat unggahan (*search*, kolom `JUMLAH BARIS` *sortable*, paginasi 25 baris) | `KF-01`–`KF-05`, `BBT-04`–`BBT-08`, `BBT-18`, `BBT-19`, `UAT-02`, `UAT-03`, `UAT-06` |
