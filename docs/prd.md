# PRODUCT REQUIREMENTS DOCUMENT (PRD)
**Implementasi *Business Intelligence* dengan Metode OLAP dan *K-Means Clustering* untuk Analisis Penjualan dan Segmentasi Stok Barang pada KSU SIDI Mart**

---

## 1. Identitas Proyek dan Informasi Dokumen

| Atribut Proyek | Detail Informasi |
| :--- | :--- |
| **Judul Penelitian / Sistem** | Implementasi *Business Intelligence* dengan Metode OLAP dan *K-Means Clustering* untuk Analisis Penjualan dan Segmentasi Stok Barang pada KSU SIDI Mart |
| **Penyusun / Pengembang** | I Made Gede Aryadana Baraja Putra (NIM. 2308561070) |
| **Program Studi / Fakultas** | Program Studi Informatika, Fakultas Matematika dan Ilmu Pengetahuan Alam, Universitas Udayana |
| **Tahun** | 2026 |
| **Metode Pengembangan** | *Waterfall* (Analisis Kebutuhan, Desain Sistem, Implementasi, Pengujian, Pemeliharaan) & *Nine Step Kimball Methodology* |
| **Bentuk Produk** | Prototipe Aplikasi Web *Business Intelligence* (BI) Terpadu |
| **Referensi Sumber Utama** | Dokumen Skripsi Bab I–III (Subbab 1.1–1.5, 2.1–2.2, 3.1–3.3) |

---

## 2. Latar Belakang, Rumusan Masalah, dan Tujuan

### 2.1. Latar Belakang Operasional (Subbab 1.1)
Berdasarkan observasi langsung pada Koperasi Serba Usaha (KSU) SIDI Mart (cabang Pasar Sindu), sistem *Point of Sales* (POS) telah mencatat transaksi harian pada **13 kategori barang** dengan lebih dari **200 ribu baris transaksi** (`217.036` baris) dari sekitar **16 ribu item unik** (`16.040` item) sepanjang tahun 2024. Namun terdapat tiga permasalahan utama:
1. **Data Historis Berstatus Arsip Pasif**: Keluaran sistem POS masih berupa laporan *stock control* berformat PDF multi-halaman sehingga data transaksi dan mutasi stok tidak dapat dimanfaatkan secara langsung untuk memetakan tren penjualan, mendeteksi anomali stok negatif, maupun menyusun strategi pengisian ulang stok.
2. **Risiko *Overstock* dan *Stockout***: Tanpa segmentasi pergerakan barang berbasis data, manajemen rentan mengalami penumpukan stok (*overstock*) yang menahan modal kerja dan memicu kedaluwarsa, serta kehabisan stok (*stockout*) pada barang *fast-moving* yang menurunkan tingkat layanan.
3. **Pemisahan Beban Kerja OLTP dan OLAP serta Integrasi Analitik**: Penelitian terdahulu cenderung terpolarisasi antara pelaporan deskriptif OLAP tanpa segmentasi stok, atau klasterisasi *K-Means* statis terpisah tanpa *Data Warehouse* dan *dashboard* web. Sistem ini memadukan **Data Warehouse (Galaxy Schema)**, **ETL**, **OLAP**, dan ***K-Means Clustering*** dalam satu prototipe BI berbasis web.

### 2.2. Rumusan Masalah (Subbab 1.2)
1. Bagaimana merancang dan mengimplementasikan sistem *Business Intelligence* dengan metode OLAP untuk mengolah data transaksi penjualan dan pergerakan stok barang pada KSU SIDI Mart?
2. Bagaimana menerapkan dan mengevaluasi kinerja metode *K-Means Clustering* dalam segmentasi stok barang pada KSU SIDI Mart?

### 2.3. Tujuan Penelitian / Produk (Subbab 1.4)
1. Merancang dan mengimplementasikan sistem *Business Intelligence* dengan metode OLAP untuk mengolah data transaksi penjualan dan pergerakan stok barang pada KSU SIDI Mart menjadi informasi analitik yang mendukung pengambilan keputusan bisnis.
2. Mengimplementasikan metode *K-Means Clustering* untuk segmentasi stok barang pada KSU SIDI Mart serta mengevaluasi kualitas hasil klasterisasi yang terbentuk.

### 2.4. Batasan Masalah dan Ruang Lingkup Sistem (Subbab 1.3)
1. **Periode Data Historis**: Terbatas pada catatan pergerakan stok KSU SIDI Mart selama satu tahun kalender penuh, yaitu periode **Januari hingga Desember 2024**.
2. **Dimensi OLAP**: Analisis penjualan menggunakan metode OLAP dibatasi pada **dimensi waktu** dan **dimensi produk**.
3. **Algoritma Klasterisasi**: Metode pengelompokan untuk segmentasi stok barang hanya menggunakan ***K-Means Clustering*** tanpa perbandingan dengan algoritma lain.
4. **Fokus Segmentasi Stok**: Pengelompokan pergerakan stok operasional difokuskan ke dalam **tiga klaster** berbasis kerangka FSN, yaitu ***fast-moving***, ***slow-moving***, dan ***non-moving***.
5. **Metrik Evaluasi Klaster**: Evaluasi kinerja algoritma *K-Means Clustering* menggunakan metrik validitas internal berupa ***Silhouette Coefficient*** dan ***Davies-Bouldin Index* (DBI)**.
6. **Cakupan Sistem**: Sistem BI yang dibangun berupa prototipe mandiri dengan fitur utama analisis penjualan (OLAP) dan segmentasi stok barang (*K-Means Clustering*), serta tidak mencakup integrasi penuh (*real-time*) dengan sistem POS atau ERP yang telah berjalan.

---

## 3. Spesifikasi Data dan Aturan Bisnis (Subbab 3.1)

### 3.1. Karakteristik Dataset Sumber
* **Sumber**: Ekspor laporan *stock control* PDF multi-halaman dari sistem POS internal KSU SIDI Mart cabang Pasar Sindu periode Januari–Desember 2024.
* **Cakupan 13 Kategori Barang**: Air Mineral (`AIR`), Alat Rumah Tangga (`ART`), Es Krim / *frozen* (`ICE`), Alat Listrik (`LIST`/`LIS2`), Minyak Goreng (`MIGO`), Obat-obatan (`OBAT`), Pangan (`PANG`/`PAN2`), Beras (`RAS`), Rokok (`ROK`), Rupa-rupa (`RUPA`/`RUP2`), Sandang (`SAND`/`SAN2`), Susu Bubuk (`SUB`), dan Alat Tulis (`TULS`/`TUL2`).
* **Volume Dataset**: `217.036` baris transaksi dari `16.040` item unik (`4.813` item atau sekitar `30%` telah dihapus dari *master data* sistem sumber sehingga tidak memiliki atribut nama produk, kategori, maupun satuan).

### 3.2. Tujuh Atribut Kolom Wajib (Tabel 3.1)

| No | Nama Atribut | Keterangan | Tipe Data | Contoh Data |
| :-: | :--- | :--- | :---: | :--- |
| 1 | `TANGGAL` | Tanggal transaksi barang dilakukan | Date | `01-01-2024` |
| 2 | `REF#` | ID unik transaksi | String | `C4019A0117` |
| 3 | `KODE` | Kode jenis transaksi | String | `OPN`, `SALDO`, `SALE`, `TRF+`, `TRF-`, `ADJ+`, `ADJ-` |
| 4 | `MASUK` | Jumlah stok barang yang masuk pada transaksi | Number | `18,00` |
| 5 | `KELUAR` | Jumlah stok barang yang keluar pada transaksi | Number | `2,00` |
| 6 | `HARGA` | Harga satuan barang pada tanggal transaksi | Number | `17.500` |
| 7 | `QTY` | Jumlah stok tersisa setelah transaksi terjadi | Number | `16,00` |

### 3.3. Pemetaan Tujuh Kode Transaksi (Tabel 3.2)

| Kode | Deskripsi | Dampak pada Stok & Makna Kolom `HARGA` |
| :---: | :--- | :--- |
| **`OPN`** | Saldo pembuka periode (*opening balance*) | Kolom `MASUK` merepresentasikan stok awal; kolom `HARGA` merepresentasikan harga modal periode sebelumnya. |
| **`SALDO`** | Saldo penutup periode (*closing balance*) | Merepresentasikan `QTY` akhir pada akhir periode; **tidak dihitung sebagai pergerakan stok** dan hanya digunakan untuk rekonsiliasi. |
| **`SALE`** | Transaksi penjualan ke pelanggan | Kolom `KELUAR` mengurangi `QTY`; kolom `HARGA` merepresentasikan harga jual saat transaksi. |
| **`TRF+`** | Transfer stok masuk dari gudang | Kolom `MASUK` menambah `QTY`; kolom `HARGA` merepresentasikan harga beli atau modal saat itu. |
| **`TRF-`** | Transfer stok keluar ke gudang lain | Kolom `KELUAR` mengurangi `QTY`; kolom `HARGA` merepresentasikan harga beli atau modal saat itu. |
| **`ADJ+`** | Penyesuaian stok positif secara manual | Kolom `MASUK` menambah `QTY`; kolom `HARGA` merepresentasikan harga beli atau modal saat itu. |
| **`ADJ-`** | Penyesuaian stok negatif secara manual | Kolom `KELUAR` mengurangi `QTY`; kolom `HARGA` merepresentasikan harga beli atau modal saat itu. |

### 3.4. Enam Karakteristik dan Anomali Data (Subbab 3.1.1)
1. **Transaksi Pembatalan (*Void*)**: Pola tiga baris berurutan dengan nomor `REF#` yang sama (serta kasus pembatalan ganda pada `REF#` sama yang mengandung baris pembalik `KELUAR < 0`). Baris tersebut disimpan dengan penanda `Void = TRUE` untuk jejak audit, disorot kuning dengan coretan (*strikethrough*) di pratinjau, dan dikecualikan dari agregasi penjualan OLAP maupun klasterisasi.
2. **Sisa Stok Negatif (`QTY < 0`)**: Terjadi akibat jeda pencatatan antara `SALE` dan `TRF+`. Tetap dimuat ke *data warehouse* tanpa menghentikan *pipeline*, namun ditampilkan melalui *banner* peringatan merah di Beranda dan sorotan baris merah muda di tabel.
3. **Kesenjangan Temporal (*Temporal Gap*)**: Sebagian produk mengalami jeda tanpa transaksi $> 30$ hari berturut-turut akibat kehabisan stok (*stockout*), bukan rendahnya permintaan. Ditangkap secara eksplisit melalui fitur `StockoutDays` (jumlah hari kalender dengan posisi stok $\le 0$).
4. **Volatilitas Harga Satuan & Anomali Harga Bundel (Dus/Kerat/Slof/Box)**: Harga jual dan harga beli berubah beberapa kali dalam sebulan sehingga disimpan per transaksi pada tabel fakta `Fact_Penjualan` (bukan atribut statis pada `Dim_Produk`). Selain itu, audit dataset 2024 menemukan `180` baris `SALE` non-void (`160` baris pada item aktif dan `20` baris pada item terhapus; mencakup transaksi 1 bundel, multi-bundel seperti 2–7 dus/box/slof, serta 4 item 100% bundel seperti `GLADE SPRAY` dan `CLEO 220ML`) di mana kolom `KELUAR` dicatat dalam satuan eceran ($\ge 4$), tetapi kolom `HARGA` dicatat dalam harga per bundel. Tanpa normalisasi, perkalian langsung `KELUAR × HARGA` menggelembungkan omzet dan laba kotor aktif sebesar `Rp263,95 juta` (`-14,79%`, menurunkan margin terdistorsi `26,12%` ke margin ritel wajar `13,30%`). Oleh karena itu, *pipeline* ETL menormalkan `HargaJualSatuan` dengan aturan 2-tingkat (median harga jual `SALE` dan referensi harga modal riil `TRF+`/`OPN`/`ADJ+`) sebelum prakalkulasi `TotalHargaJual` dan `LabaKotor`.
5. **Variasi Penulisan Kode Kategori**: Kode varian berakhiran angka (`PAN2`, `RUP2`, `SAN2`, `LIS2`, `TUL2`) dinormalisasi ke kategori induk terverifikasi (`Pangan`, `Rupa-rupa`, `Sandang`, `Alat Listrik`, `Alat Tulis`).
6. **Item Terhapus dari *Master Data***: Sebanyak `4.813` item tanpa nama/kategori/satuan ditandai `StatusDihapus = TRUE`, atribut kosong diisi label `"Tidak Diketahui"`, dan dikecualikan dari pemeringkatan produk, grafik kategori, serta proses segmentasi *K-Means*.

---

## 4. Spesifikasi Kebutuhan Sistem (Subbab 3.2.1)

### 4.1. Kebutuhan Fungsional (`KF-01` s.d. `KF-08`, Tabel 3.3)

| Kode | Aspek | Deskripsi Kebutuhan |
| :---: | :--- | :--- |
| **KF-01** | **Unggah dan validasi berkas PDF** | Sistem mampu menerima unggahan berkas PDF laporan *stock control* (tunggal maupun *batch*), menolak berkas berformat selain PDF, mencegah duplikasi berkas yang pernah diunggah, serta memvalidasi kelengkapan tujuh kolom wajib (`TANGGAL`, `REF#`, `KODE`, `MASUK`, `KELUAR`, `HARGA`, dan `QTY`) sebelum diproses. |
| **KF-02** | **Ekstraksi PDF dan pemrosesan ETL** | Sistem mampu mengekstrak data dari laporan PDF multi-halaman dengan mengabaikan baris *header* berulang, mendeteksi serta mengecualikan transaksi *void* (pola tiga baris berurutan dengan `REF#` sama), menormalisasi kode kategori, menandai item tanpa *master data*, serta memuat data ke *data warehouse* dalam waktu **kurang dari 15 menit** untuk dataset aktual sebanyak `217.036` baris hingga kapasitas uji sekitar `300.000` baris. |
| **KF-03** | **Notifikasi kesalahan deskriptif** | Sistem mampu menampilkan pesan kesalahan yang spesifik apabila format berkas tidak didukung, kolom wajib tidak sesuai atau bernilai kosong, berkas terdeteksi duplikat, atau *pipeline* ETL gagal dieksekusi. |
| **KF-04** | **Pemrosesan tujuh kode transaksi** | Sistem mampu mengidentifikasi dan memproses seluruh kode transaksi valid (`OPN`, `SALDO`, `SALE`, `TRF+`, `TRF-`, `ADJ+`, dan `ADJ-`) sesuai logika kalkulasi stok masing-masing, dengan kode `SALDO` hanya digunakan sebagai baris rekonsiliasi. |
| **KF-05** | **Penanda visual anomali data** | Sistem mampu menampilkan kondisi sisa stok negatif (`QTY < 0`) melalui penanda visual pada *dashboard* dan tabel tanpa menghentikan proses analisis, serta menandai baris transaksi *void* secara visual pada tabel pratinjau sebelum data disimpan. |
| **KF-06** | **Autentikasi pengguna** | Sistem menyediakan fitur *login* dan *logout* bagi staf admin atau manajer KSU SIDI Mart (`Staff`) guna membatasi akses seluruh modul internal. |
| **KF-07** | **Analisis penjualan multidimensi (OLAP)** | Sistem menyajikan *dashboard* penjualan berbasis OLAP (mendukung operasi *roll-up*, *drill-down*, *slice*, dan *dice*) yang memuat daftar **5 Barang Terlaris**, **5 Barang Tidak Laku** (*toggle* `Terendah` / `0 Terjual`), **5 Barang Laba Tertinggi**, panel *insight* penjualan, grafik tren penjualan bulanan, grafik garis multi-seri tren perbandingan penjualan antarkategori (3 bulan terakhir), serta tabel transaksi dengan filter waktu, filter kategori (13 kategori), *server-side sorting*, dan pencarian produk/nota. |
| **KF-08** | **Segmentasi stok (*K-Means Clustering*)** | Sistem mengagregasikan pergerakan stok tahunan ke dalam tiga klaster (*fast-moving*, *slow-moving*, dan *non-moving*) berdasarkan 5 fitur (`StokBuka`, `StokMasuk`, `StokKeluar`, `StokTutup`, `StockoutDays`), menampilkan nilai metrik validitas internal (*Silhouette Coefficient* dan *Davies-Bouldin Index* presisi 4 desimal), menyajikan visualisasi *scatter plot* sebaran klaster (+ modal detail segmentasi) dan *heatmap* profil nilai sentroid (3 klaster × 5 fitur), serta menyediakan tabel riwayat transaksi stok dengan filter waktu, kategori, segmen klaster, stok negatif, *server-side sorting*, dan pencarian produk/nota. |

### 4.2. Kebutuhan Non-Fungsional (`KNF-01` s.d. `KNF-04`, Tabel 3.4)

| Kode | Aspek | Deskripsi Kebutuhan |
| :---: | :--- | :--- |
| **KNF-01** | **Kecepatan respons kueri (*performance*)** | Seluruh kueri analitik OLAP pada halaman *dashboard* merespons dalam waktu **kurang dari 5 detik** pada kondisi normal di lingkungan pengembangan lokal. |
| **KNF-02** | **Kedaluwarsa sesi otomatis (*session security*)** | Sesi pengguna yang terautentikasi berakhir secara otomatis setelah **30 menit tidak ada aktivitas** dan mengarahkan pengguna kembali ke halaman *login* dengan notifikasi `"Sesi telah berakhir"`. |
| **KNF-03** | **Isolasi akses basis data (*data security*)** | Seluruh kredensial dan eksekusi kueri basis data dijalankan sepenuhnya di sisi *server* (Next.js *API Routes*) sehingga tidak pernah terekspos ke sisi klien (*browser*). |
| **KNF-04** | **Kemudahan penggunaan (*usability*)** | Antarmuka sistem dapat dipahami dan dioperasikan oleh pengelola KSU SIDI Mart tanpa pelatihan teknis khusus, serta memenuhi kategori minimal **Layak** ($\ge 61\%$, target optimal Sangat Layak $\ge 81\%$) pada pengujian *User Acceptance Testing* (UAT). |

---

## 5. Ringkasan 5 Halaman Antarmuka (Subbab 3.2.9)

1. **Halaman Login (`/login`)**: Kartu autentikasi terpusat dengan input `Username`, `Kata sandi` (dengan tombol *show/hide* dan tooltip), tombol `Masuk` (state loading `Memproses`), tautan bantuan admin koperasi, keterangan kedaluwarsa sesi 30 menit, serta notifikasi kesalahan (`"Kredensial tidak valid. Periksa kembali username atau kata sandi Anda."` / `"Sesi telah berakhir. Silakan masuk kembali untuk melanjutkan."`).
2. **Halaman Beranda (`/`)**: *Banner* merah peringatan produk stok negatif (*dismissible* per sesi) dengan tombol `"Lihat Detail"`, 3 kartu KPI bulanan (`Penjualan`, `Stok Masuk`, `Stok Keluar` beserta persentase *MoM* dan margin), panel `Ringkasan Insight Utama` (grid 2×2), tabel `Top 1 Produk Terlaris per Kategori` (13 kategori), grafik batang horizontal `Penjualan per Kategori (13 Kategori)`, serta grafik donat `Segmentasi Stok (FSN)` (klik segmen membuka modal detail segmentasi).
3. **Halaman Penjualan (`/penjualan`)**: Bar filter terpadu OLAP (multi-pilih `Kategori` 13 kategori, `Bulan`, `Tahun`, tombol `Reset`, dan `?` Glosarium), 3 kartu peringkat produk (`5 Barang Terlaris`, `5 Barang Tidak Laku` dengan *toggle* `Terendah` | `0 Terjual`, `5 Barang Laba Tertinggi`), panel `Ringkasan Insight Penjualan` (3 kolom beraksi), grafik garis `Tren Penjualan per Bulan`, grafik garis multi-seri `Tren 5 Kategori Teratas (3 Bulan)` (atau kategori terpilih), serta tabel `Data Transaksi Penjualan` (9 kolom *sortable* server-side) dengan pencarian produk/nota dan paginasi.
4. **Halaman Stok Barang (`/stok-barang`)**: Bar filter terpadu (`Segmen` FSN, `Kategori`, `Bulan`, `Tahun`, tombol `Reset`, dan `?` Glosarium), 3 kartu sampel (`5 Barang Fast-Moving`, `5 Barang Slow-Moving`, `5 Barang Non-Moving` disertai rekomendasi aksi), panel `Ringkasan Insight Stok`, *scatter plot* `Sebaran Klaster (K-Means)` + modal `Detail Segmentasi Stok`, *heatmap tabel* `Profil Sentroid per Klaster` (3 klaster × 5 fitur ternormalisasi skala `0,00–1,00`), kartu lipat `Kualitas Model Klaster (untuk analis)` (`Silhouette Coefficient` dan `Davies-Bouldin Index (DBI)` presisi 4 desimal), serta tabel `Data Transaksi Stok` (7 kolom *sortable* server-side) dengan checkbox `Hanya Stok Negatif (< 0)`, sorotan merah muda + lencana `Stok negatif` untuk `STOK AKHIR < 0`, dan pencarian produk/nota.
5. **Halaman Tambah Data (`/tambah-data`)**: Stepper 3 langkah (`1. Pilih file` → `2. Periksa hasil ekstraksi` → `3. Simpan`), tombol `? Glosarium`, zona *drag-and-drop* + tombol `Pilih File` (unggah tunggal/*batch* `.pdf`, 5 state unggah termasuk peringatan duplikat dengan tombol `Lewati`), tabel `Periksa Hasil Ekstraksi` 7 kolom wajib dengan navigasi per item dan tautan `Lihat semua anomali` (sorotan kuning + *strikethrough* + lencana `Void` untuk *void*, merah muda + lencana `Stok negatif` untuk `QTY < 0`), tombol `Batal` dan `Simpan ke Database` (+ dialog konfirmasi simpan), serta tabel `Riwayat File Diunggah` (`NAMA FILE`, `TANGGAL`, `CAKUPAN`, `JUMLAH BARIS`, `STATUS`, `AKSI`) dengan pencarian, *server-side sorting*, dan paginasi.

---

## 6. Desain Evaluasi dan Pengujian Sistem (Subbab 3.3)

### 6.1. Evaluasi Kualitas Klaster *K-Means* (Subbab 3.3.1, Tabel 3.10)

| Metrik Evaluasi | Rentang Nilai | Interpretasi | Kriteria Penerimaan |
| :--- | :---: | :--- | :--- |
| **Silhouette Coefficient** | $[-1, +1]$ | $> 0{,}7$: struktur klaster kuat; $\ge 0{,}5$: memadai; $\approx 0{,}0$: batas klaster; $< 0{,}0$: salah klaster | Nilai global $\ge 0{,}5$ |
| **Davies-Bouldin Index (DBI)** | $[0, \infty)$ | Mendekati $0$: klaster padat dan terpisah baik; semakin rendah semakin baik | Nilai relatif rendah (mendekati $0$) |

### 6.2. Skenario *Black Box Testing* (`BBT-01` s.d. `BBT-21`, Tabel 3.11–3.15)

| ID | Kode Kebutuhan | Skenario Pengujian | Keluaran yang Diharapkan |
| :---: | :---: | :--- | :--- |
| **BBT-01** | `KF-06` | *Login* dengan kredensial valid | Mengarahkan ke Halaman Beranda (`/`), mengaktifkan sesi *Staff* (`ksu_session_token` *HttpOnly*), dan menampilkan profil `Staff KSU SIDI Mart` pada *sidebar*. |
| **BBT-02** | `KF-06` | *Login* dengan kredensial tidak valid | API mengembalikan `401` `"Kredensial tidak valid"`, UI menampilkan alert merah `"Kredensial tidak valid. Periksa kembali username atau kata sandi Anda."` dengan *border* merah, dan tetap di halaman `/login`. |
| **BBT-03** | `KNF-02` | Kedaluwarsa sesi otomatis (> 30 menit tidak aktif) | Mengakhiri sesi otomatis, API mengembalikan `401` (`SESSION_EXPIRED`), dan mengarahkan ke `/login?expired=1` dengan notifikasi kuning `"Sesi telah berakhir. Silakan masuk kembali untuk melanjutkan."`. |
| **BBT-04** | `KF-01` | Unggah berkas PDF berformat valid (7 kolom lengkap) | Berpindah ke Langkah 2 (`Periksa Hasil Ekstraksi`), menampilkan pratinjau data terekstrak 7 kolom wajib beserta strip ringkasan, dan mengaktifkan tombol `"Simpan ke Database"`. |
| **BBT-05** | `KF-01`, `KF-03` | Unggah berkas dengan struktur kolom tidak sesuai | Menolak berkas (HTTP `400`) dan menampilkan notifikasi kesalahan deskriptif yang mencantumkan kolom wajib yang hilang (`Kolom hilang: ...`). |
| **BBT-06** | `KF-02`, `KF-05` | Unggah berkas yang mengandung transaksi *void* | Mendeteksi dan menandai ketiga baris *void* (serta kasus pembatalan ganda) dengan sorotan kuning (`#FEF9C3`), coretan (*strikethrough*), dan lencana `Void` pada tabel pratinjau (dapat difokuskan melalui `"Lihat semua anomali"`). |
| **BBT-07** | `KF-01`, `KF-03` | Unggah berkas duplikat (deduplikasi) | Mendeteksi duplikasi berbasis `SHA-256`, menampilkan peringatan bahwa berkas sudah pernah diunggah dengan tombol `"Lewati"`, menonaktifkan tombol `"Simpan ke Database"`, dan mencegah duplikasi di *data warehouse* (HTTP `409` pada *commit* langsung). |
| **BBT-08** | `KF-01`, `KF-03` | Unggah berkas non-PDF (`.xlsx`, `.csv`, `.docx`) | Menolak berkas pada validasi ekstensi maupun *magic bytes* `%PDF-` dan menampilkan `"Format file tidak didukung. Gunakan file PDF"`. |
| **BBT-09** | `KF-07` | Tampilan *dashboard* penjualan saat data tersedia | Menampilkan `5 Barang Terlaris`, `5 Barang Tidak Laku` (`Terendah` / `0 Terjual`), `5 Barang Laba Tertinggi`, `Ringkasan Insight Penjualan`, grafik garis `Tren Penjualan per Bulan`, grafik garis multi-seri `Tren 5 Kategori Teratas (3 Bulan)`, dan tabel `Data Transaksi Penjualan`. |
| **BBT-10** | `KF-07` | Tampilan kondisi kosong sebelum data diunggah | Menampilkan pesan data kosong informatif (`"Belum Ada Data Transaksi pada Data Warehouse"`) dan tombol `"Buka Menu Tambah Data"` yang mengarahkan *Staff* ke `/tambah-data`. |
| **BBT-11** | `KF-07` | Filter penjualan berdasarkan bulan, tahun, dan kategori | Memperbarui seluruh kartu peringkat, panel *insight*, grafik tren & perbandingan kategori, dan tabel transaksi secara konsisten sesuai filter OLAP aktif (*Slice* & *Dice*). |
| **BBT-12** | `KF-07` | Pencarian produk pada tabel transaksi penjualan | Tabel `Data Transaksi Penjualan` hanya menampilkan transaksi penjualan yang memuat kata kunci nama produk atau nomor nota (`NoReferensi`). |
| **BBT-13** | `KF-08` | Tampilan hasil segmentasi klaster | Menampilkan kartu lipat `Kualitas Model Klaster` (*Silhouette Coefficient* dan DBI presisi 4 desimal), 3 kartu `5 Barang Fast/Slow/Non-Moving`, panel *insight*, *scatter plot* `Sebaran Klaster (K-Means)` (+ modal `Detail Segmentasi Stok`), dan *heatmap* `Profil Sentroid per Klaster` (3 klaster × 5 fitur). |
| **BBT-14** | `KF-05` | Tampilan indikator peringatan stok negatif (`QTY < 0`) | *Banner* peringatan merah tampil di Beranda (dengan tombol `"Lihat Detail"` ke `/stok-barang?negativeOnly=true`) dan sorotan merah muda + lencana `"Stok negatif"` tampil pada baris terkait di tabel `Data Transaksi Stok` tanpa menghentikan analisis. |
| **BBT-15** | `KF-08` | Filter riwayat stok berdasarkan bulan, tahun, dan kategori | Memperbarui tampilan tabel `Data Transaksi Stok` sesuai periode dan kategori terpilih (filter `Bulan` menyaring tabel riwayat mutasi, sedangkan `Kategori` dan `Tahun` menyaring seluruh komponen halaman). |
| **BBT-16** | `KF-08` | Pencarian produk pada tabel riwayat stok | Tabel `Data Transaksi Stok` hanya menampilkan riwayat mutasi stok untuk nama produk atau nomor nota yang cocok dengan kata kunci. |
| **BBT-17** | `KF-08` | Filter berdasarkan segmen klaster FSN | Kartu Top-5, *scatter plot*, modal `Detail Segmentasi Stok` (menyembunyikan kolom `SEGMEN` otomatis), dan tabel `Data Transaksi Stok` hanya menampilkan item dalam segmen terpilih (*Fast/Slow/Non-Moving*). |
| **BBT-18** | `KF-04` | Pemrosesan tujuh kode transaksi valid | Mengenali dan mengalkulasi `OPN`, `SALDO`, `SALE`, `TRF+`, `TRF-`, `ADJ+`, `ADJ-`, dengan `SALE` dimuat ke `Fact_Penjualan`, 5 kode mutasi ke `Fact_Stok`, serta `SALDO` tidak dimuat ke `Fact_Stok` dan hanya digunakan untuk rekonsiliasi. |
| **BBT-19** | `KF-02` | Durasi pemrosesan ETL dalam batas waktu | Seluruh tahapan ETL dataset aktual (`217.036` baris) selesai dalam waktu $\le 15$ menit ($\le 900$ detik). |
| **BBT-20** | `KNF-01` | Kecepatan respons kueri OLAP | Seluruh kueri analitik OLAP merespons dalam waktu $< 5$ detik ($< 5.000$ ms). |
| **BBT-21** | `KF-08` | Pembentukan 3 klaster *K-Means* dan metrik evaluasi | Menghasilkan tepat 3 klaster (*Fast-Moving*, *Slow-Moving*, *Non-Moving*) dengan mengecualikan item `StatusDihapus = TRUE`, beserta *Silhouette Coefficient* ($\ge 0{,}50$) dan DBI pada tabel `evaluasi_klaster`. |

### 6.3. Instrumen *User Acceptance Testing* (UAT, Subbab 3.3.3, Tabel 3.16)
Pengujian oleh staf admin dan manajer KSU SIDI Mart menggunakan kuesioner Skala Likert 5 poin (`1 = Sangat Tidak Setuju` s.d. `5 = Sangat Setuju`) terdiri atas **12 pernyataan** pada **4 aspek** (masing-masing 3 pernyataan):
1. **Kemudahan Penggunaan (*Usability*)** (Pernyataan 1–3)
2. **Kualitas Visualisasi (*Visualization Quality*)** (Pernyataan 4–6)
3. **Relevansi Informasi (*Information Relevance*)** (Pernyataan 7–9)
4. **Kesesuaian dengan Kebutuhan Bisnis (*Business Fit*)** (Pernyataan 10–12)

Kriteria penerimaan (Tabel 2.3): **Sangat Layak** (`81%–100%`), **Layak** (`61%–80%`), **Cukup Layak** (`41%–60%`), **Tidak Layak** (`21%–40%`), **Sangat Tidak Layak** (`0%–20%`). Ambang kelulusan `KNF-04` adalah minimal **Layak ($\ge 61\%$)** dengan target optimal **Sangat Layak ($\ge 81\%$)**.
