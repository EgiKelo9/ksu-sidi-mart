# PRODUCT REQUIREMENTS DOCUMENT (PRD)
**Sistem Business Intelligence dengan Metode OLAP dan K-Means Clustering untuk Analisis Penjualan dan Segmentasi Stok Barang pada KSU SIDI Mart**

---

## 1. Identitas Proyek dan Informasi Dokumen

| Atribut Proyek | Detail Informasi |
| :--- | :--- |
| **Judul Penelitian / Sistem** | Implementasi *Business Intelligence* dengan Metode OLAP dan *K-Means Clustering* untuk Analisis Penjualan dan Segmentasi Stok Barang pada KSU SIDI Mart |
| **Penyusun / Pengembang** | I Made Gede Aryadana Baraja Putra (NIM. 2308561070) |
| **Program Studi / Fakultas** | Program Studi Informatika, Fakultas Matematika dan Ilmu Pengetahuan Alam, Universitas Udayana |
| **Dosen Pendamping** | Dr. Ir. I Ketut Gede Suhartana, S.Kom., M.Kom., IPM., ASEAN.Eng (NIP. 197201102008121001) |
| **Dewan Penguji** | 1. Dr. Ir. Ngurah Agus Sanjaya ER, S.Kom., M.Kom. (Ketua Penguji)<br>2. Cokorda Rai Adi Pramartha, ST.MM.PhD (Penguji 1)<br>3. Dr. Ir. I Ketut Gede Suhartana, S.Kom., M.Kom., IPM., ASEAN.Eng (Penguji 2) |
| **Ketua Komisi Seminar & TA** | Ir. I Gusti Ngurah Anom Cahyadi Putra, S.T., M.Cs. (NIP. 198403172019031005) |
| **Tanggal Seminar Proposal** | 30 Juni 2026 |
| **Metode Pengembangan** | *Waterfall* (Analisis Kebutuhan, Perancangan Sistem, Pengembangan/Implementasi, dan Pengujian) |
| **Bentuk Produk** | Prototipe Aplikasi Web *Decision Support System* / *Business Intelligence* |

---

## 2. Latar Belakang dan Rumusan Masalah (*Problem Statement*)

### 2.1. Latar Belakang Operasional
Berdasarkan hasil observasi dan wawancara langsung dengan manajemen Koperasi Serba Usaha (KSU) SIDI Mart, diidentifikasi sejumlah permasalahan utama dalam pengelolaan transaksi penjualan dan inventaris:
1. **Data Historis Berstatus Arsip Pasif**: KSU SIDI Mart telah menggunakan sistem *Point of Sales* (POS) untuk mencatat transaksi penjualan dan pergerakan stok harian. Namun, luaran sistem tersebut tersimpan dalam bentuk laporan dokumen PDF (*stock control* per item) yang belum dapat diolah secara langsung untuk mendukung pengambilan keputusan operasional, khususnya dalam menentukan strategi pengisian stok (*restocking*) yang optimal.
2. **Kebutuhan Pemisahan Beban Kerja OLTP dan OLAP**: Pemrosesan analisis data yang kompleks secara langsung pada basis data operasional kasir harian (*Online Transaction Processing* / OLTP) berisiko memperlambat kinerja transaksi kasir. Oleh sebab itu, diperlukan *Online Analytical Processing* (OLAP) berbasis *data warehouse* agar manajemen dapat melakukan eksplorasi multidimensi (*slice*, *dice*, dan *drill-down*) secara cepat.
3. **Ketiadaan Kerangka Kerja Terpadu (*Unified Framework*)**: Dibutuhkan sistem *Business Intelligence* yang memadukan kemampuan analitik multidimensional OLAP untuk menggali *insight* performa penjualan dengan algoritma *K-Means Clustering* untuk mengelompokkan produk berdasarkan pola pergerakan stok guna menekan risiko penumpukan barang (*overstock*) maupun kehabisan barang (*stockout*).

### 2.2. Rumusan Masalah
1. Bagaimana perancangan sistem *Business Intelligence* menggunakan metode OLAP dalam mengolah data transaksi penjualan dan stok barang pada KSU SIDI Mart?
2. Bagaimana penerapan dan performa metode *K-Means Clustering* dalam melakukan segmentasi stok barang pada KSU SIDI Mart?

---

## 3. Tujuan, Manfaat, dan Batasan Produk (*Product Scope*)

### 3.1. Tujuan Produk
1. Merancang sistem *Business Intelligence* dengan metode OLAP untuk mengolah data transaksi penjualan dan stok barang menjadi informasi yang berguna dalam mendukung pengambilan keputusan bisnis.
2. Mengimplementasikan dan menganalisis kinerja metode *K-Means Clustering* dalam melakukan segmentasi stok barang untuk mengukur kualitas hasil klasterisasi.

### 3.2. Manfaat Produk
* **Manfaat Praktis (Bagi KSU SIDI Mart)**: Membantu manajemen memahami tren penjualan secara komprehensif, memitigasi risiko *overstock* dan *stockout* melalui segmentasi stok berbasis data, serta merumuskan strategi optimalisasi pengisian stok yang lebih akurat untuk menekan kerugian.
* **Manfaat Teoritis (Bagi Keilmuan)**: Memberikan kontribusi terhadap pengembangan penerapan *Business Intelligence* di sektor ritel serta menjadi referensi akademik terkait integrasi OLAP dan *K-Means Clustering* dalam analisis bisnis.

### 3.3. Batasan Masalah dan Ruang Lingkup Sistem
1. **Periode Data Historis**: Data terbatas pada pencatatan pergerakan stok KSU SIDI Mart selama $1$ (satu) tahun kalender penuh, yakni periode Januari hingga Desember 2024.
2. **Dimensi OLAP**: Analisis penjualan menggunakan OLAP dibatasi pada dimensi waktu, produk, dan pembelian.
3. **Algoritma Klasterisasi**: Metode yang digunakan hanya *K-Means Clustering* tanpa membandingkan dengan algoritma lain.
4. **Fokus Segmentasi Stok**: Pembagian pergerakan stok operasional difokuskan ke dalam $3$ klaster, yaitu *Fast-Moving*, *Slow-Moving*, dan *Non-Moving*.
5. **Metrik Evaluasi Klaster**: Evaluasi kinerja algoritma *K-Means Clustering* dibatasi hanya menggunakan metrik validitas internal berupa *Silhouette Coefficient* dan *Davies-Bouldin Index* (DBI).
6. **Cakupan Integrasi**: Sistem BI dirancang berupa prototipe mandiri dengan fitur utama analisis penjualan (OLAP) dan *clustering* barang (*K-Means*), serta tidak mencakup integrasi penuh (*real-time*) dengan sistem POS atau ERP yang sudah ada.

---

## 4. Spesifikasi Data dan Aturan Bisnis (*Data & Business Rules*)

### 4.1. Karakteristik dan Volume Dataset Sumber
Data bersumber dari sistem POS internal KSU SIDI Mart dalam format PDF (*Portable Document Format*) berupa laporan *stock control* per item dengan karakteristik hasil audit awal sebagai berikut:
* **Cakupan Kategori ($13$ Kategori Barang)**: Air mineral, alat rumah tangga, es krim (*frozen*), alat listrik, minyak goreng, obat-obatan, pangan, beras, rokok, rupa-rupa, sandang, susu bubuk, dan alat tulis.
* **Volume Transaksi dan Item**: Teridentifikasi $217.036$ baris transaksi dari $16.040$ item unik pada cabang tersebut.
* **Kondisi *Master Data***: Sebanyak $4.813$ item ($\approx 30\%$) telah dihapus dari *master data* pada sistem sumber sehingga tidak memiliki atribut nama, kategori, maupun satuan.
* **Struktur Dokumen PDF**: Memiliki struktur multi-halaman dengan baris *header* yang berulang di setiap halaman sehingga harus ditangani secara otomatis pada tahap ekstraksi.

### 4.2. Struktur Atribut Masukan (7 Kolom Wajib)
Setiap dokumen PDF laporan *stock control* wajib memuat $7$ kolom konsisten berikut:
1. `TANGGAL`: Tanggal terjadinya transaksi.
2. `REF#`: Nomor referensi transaksi.
3. `KODE`: Kode jenis transaksi.
4. `MASUK`: Jumlah barang yang masuk.
5. `KELUAR`: Jumlah barang yang keluar.
6. `HARGA`: Harga satuan atau harga beli/modal pada saat transaksi.
7. `QTY`: Jumlah akhir stok setelah satu transaksi tercatat.

### 4.3. Aturan Pemrosesan 7 Kode Transaksi
Sistem wajib mengidentifikasi dan memproses ketujuh kode transaksi yang terdapat dalam dokumen sumber sesuai logika kalkulasi masing-masing (Kebutuhan `KF-04`):
1. `OPN`: Pencatatan stok pembuka (*opening stock*).
2. `SALDO`: Baris saldo yang hanya digunakan sebagai acuan rekonsiliasi data (tidak dihitung sebagai mutasi masuk/keluar baru).
3. `SALE`: Transaksi penjualan barang keluar.
4. `TRF+`: Transfer stok masuk.
5. `TRF-`: Transfer stok keluar ke gudang lain (nilai pada kolom `KELUAR` mengurangi `QTY`; kolom `HARGA` merepresentasikan harga beli/modal saat itu).
6. `ADJ+`: Penyesuaian stok positif secara manual (nilai pada kolom `MASUK` menambah `QTY`; kolom `HARGA` merepresentasikan harga beli/modal saat itu).
7. `ADJ-`: Penyesuaian stok negatif secara manual.

### 4.4. Aturan Penanganan Anomali dan Pra-pemrosesan (*Preprocessing Rules*)
1. **Deteksi dan Penanganan Baris *Void***: Transaksi batal (*void*) diidentifikasi dari pola $3$ baris berurutan yang memiliki nomor `REF#` sama. Sistem menandai baris tersebut pada tabel pratinjau dengan warna kuning disertai teks tercoret (*strikethrough*) dan mengecualikannya dari kalkulasi analisis utama.
2. **Penanganan Stok Negatif (`QTY` $< 0$)**: Baris transaksi dengan nilai stok akhir negatif tetap diproses tanpa menghentikan *pipeline*, namun sistem menampilkan *banner* peringatan berwarna merah pada *dashboard* dan tabel untuk memudahkan identifikasi anomali data.
3. **Eksklusi Item Terhapus dari *Master Data***: Sebanyak $4.813$ item yang telah dihapus dari *master data* (tidak memiliki atribut nama, kategori, dan satuan) tidak dapat diperkaya (*data enrichment*) secara otomatis; item-item ini wajib dikecualikan dari proses segmentasi stok, bukan diklasifikasikan sebagai kategori tersendiri.
4. **Deduplikasi Dokumen**: Sistem menolak atau memberikan peringatan apabila pengguna mengunggah dokumen PDF yang sudah pernah diunggah dan disimpan sebelumnya guna mencegah duplikasi data di dalam *data warehouse*.

---

## 5. Arsitektur Data Warehouse, OLAP, dan K-Means Clustering

### 5.1. Perancangan Data Warehouse (*Galaxy Schema*)
Perancangan *data warehouse* mengacu pada tahapan *Nine Step Kimball Methodology* dan diimplementasikan menggunakan skema **Galaxy Schema** (*Fact Constellation*) pada basis data PostgreSQL:
* **Tabel Fakta**: Terdiri atas dua tabel fakta utama, yaitu `Fact_Penjualan` dan `Fact_Stok`.
* **Tabel Dimensi Terkonformasi (*Conformed Dimensions*)**: Kedua tabel fakta dijembatani oleh dimensi bersama, meliputi `Dim_Waktu` dan `Dim_Produk` (serta dimensi terkait sesuai ruang lingkup waktu, produk, dan pembelian).

### 5.2. Alur Agregasi Item dan *Multi-Run K-Means Clustering*
Proses segmentasi stok barang dilakukan melalui tahapan sistematis berikut:
1. **Pengambilan Data (*Cross-Fact Query*)**: Mengambil data dari `Fact_Stok` dan `Fact_Penjualan` melalui *cross-fact query* yang dijembatani oleh *conformed dimensions* `Dim_Waktu` dan `Dim_Produk`.
2. **Agregasi Atribut Tahunan**: Mengagregasikan data menjadi satu *data point* per item per tahun dengan $5$ atribut utama:
   * `Stok Pembuka` (*Opening Stock*)
   * `Stok Masuk` (*Incoming Stock*)
   * `Stok Keluar` (Gabungan transaksi `TRF-` dan `SALE`)
   * `Stok Penutup` (*Closing Stock*)
   * `Lama Hari Stok Kosong` (*Stockout Days*)
3. **Penyimpanan Tabel Antara**: Hasil agregasi kelima atribut disimpan ke dalam tabel `segmentasi_stok` sebagai masukan tahap klasterisasi.
4. **Pra-pemrosesan & Normalisasi**: Melakukan pemilihan atribut, pra-pemrosesan, penyesuaian jumlah data dengan klaster, dan normalisasi nilai atribut.
5. **Eksekusi *Multi-Run K-Means Clustering***: Menggabungkan data dengan data historis yang ada dan menjalankan algoritma *K-Means Clustering* untuk mengelompokkan item ke dalam tepat $3$ klaster ($k = 3$):
   * **Klaster *Fast-Moving***
   * **Klaster *Slow-Moving***
   * **Klaster *Non-Moving***
6. **Evaluasi Kualitas Klaster**: Mengukur validitas internal hasil klasterisasi menggunakan *Silhouette Coefficient* dan *Davies-Bouldin Index* (DBI) serta menampilkan nilainya pada *dashboard*.

---

## 6. Alur Sistem, Kebutuhan Fungsional, dan Desain Antarmuka

### 6.1. Diagram Alur Kerja Sistem
```mermaid
flowchart TD
    A["Pengguna Melakukan Login"] --> B{"Kredensial Valid?"}
    B -- "Tidak" --> C["Tampilkan Pesan Error:\n'Kredensial tidak valid'"]
    C --> A
    B -- "Ya" --> D["Halaman Beranda\n(Ringkasan, Banner Stok Negatif, Grafik Kategori & Klaster)"]
    D --> E["Menu Tambah Data"]
    D --> F["Menu Penjualan (OLAP)"]
    D --> G["Menu Stok Barang (K-Means)"]

    E --> E1["Unggah File PDF Stock Control"]
    E1 --> E2{"Ekstensi .pdf &\n7 Kolom Sesuai?"}
    E2 -- "Tidak" --> E3["Tampilkan Notifikasi Error Deskriptif\n(Format / Kolom Tidak Sesuai)"]
    E3 --> E1
    E2 -- "Ya" --> E4["Ekstraksi pdfplumber & Pratinjau Data\n(Tandai Baris Void Kuning + Strikethrough)"]
    E4 --> E5["Klik 'Simpan ke Database' & Jalankan Pipeline ETL (pandas)"]
    E5 --> E6{"Proses ETL Berhasil?"}
    E6 -- "Tidak" --> E7["Tampilkan Log Error ETL"]
    E6 -- "Ya" --> E8[("Simpan ke Galaxy Schema Data Warehouse\n(Fact_Penjualan, Fact_Stok, Dim_Waktu, Dim_Produk)")]

    E8 --> F1["Analisis Otomatis Metode OLAP"]
    E8 --> G1["Cross-Fact Query ke Tabel segmentasi_stok\n(5 Atribut: Stok Pembuka, Masuk, Keluar, Penutup, Stockout Days)"]
    G1 --> G2["Normalisasi & Multi-Run K-Means Clustering (scikit-learn)"]
    G2 --> G3["Evaluasi Silhouette Coefficient & Davies-Bouldin Index"]

    F1 --> F
    G3 --> G
```

### 6.2. Spesifikasi Kebutuhan Fungsional (*Functional Requirements*)

| Kode | Modul Sistem | Deskripsi Kebutuhan Fungsional |
| :--- | :--- | :--- |
| **KF-01** | **Autentikasi Pengguna** | Sistem menyediakan fitur *login* menggunakan *username* dan kata sandi bagi staf/admin KSU SIDI Mart serta mengelola sesi pengguna aktif. |
| **KF-02** | **Ekstraksi PDF & Pemrosesan ETL** | Sistem mengekstraksi dokumen PDF multi-halaman (menangani *header* berulang) menggunakan `pdfplumber` dan menjalankan *pipeline* ETL menggunakan `pandas` (*data cleaning*, deduplikasi, deteksi *void*, transformasi, dan *enrichment*). Untuk dataset $\sim 217.000$ baris transaksi, proses ETL harus selesai dalam waktu $\le 15$ menit. |
| **KF-03** | **Validasi Struktur Dokumen & *Error Logging*** | Sistem memvalidasi ekstensi berkas (`.pdf`) dan kelengkapan $7$ kolom wajib (`TANGGAL`, `REF#`, `KODE`, `MASUK`, `KELUAR`, `HARGA`, `QTY`). Jika gagal, sistem menampilkan notifikasi *error* deskriptif yang menyebutkan kolom mana yang tidak sesuai. |
| **KF-04** | **Pemrosesan Logika 7 Kode Transaksi** | Sistem mengidentifikasi dan mengalkulasi ketujuh kode transaksi (`OPN`, `SALDO`, `SALE`, `TRF+`, `TRF-`, `ADJ+`, `ADJ-`) sesuai aturan bisnisnya masing-masing, di mana `SALDO` hanya dipakai sebagai rekonsiliasi. |
| **KF-05** | **Analisis Multidimensi OLAP (Menu Penjualan)** | Sistem menyajikan visualisasi analitik penjualan berbasis OLAP pada dimensi waktu, produk, dan pembelian, mencakup informasi 5 Barang Terlaris, 5 Barang Tidak Laku, 5 Barang Teruntung, tren penjualan, serta fitur *filter* bulan, tahun, dan kategori. |
| **KF-06** | **Segmentasi Stok *K-Means* (Menu Stok Barang)** | Sistem melakukan agregasi $5$ atribut ke tabel `segmentasi_stok`, mengeksekusi *Multi-Run K-Means Clustering* menjadi $3$ klaster (*Fast-Moving*, *Slow-Moving*, *Non-Moving*), menampilkan metrik *Silhouette Coefficient* dan DBI, serta menyediakan pencarian dan *filter* riwayat transaksi stok. |
| **KF-07** | **Penanda Visual Anomali Data** | Sistem menampilkan *banner* peringatan merah untuk produk dengan stok di bawah nol (`QTY` $< 0$) dan penanda warna kuning dengan coretan (*strikethrough*) untuk baris transaksi *void*. |

### 6.3. Spesifikasi 5 Halaman Antarmuka Pengguna (*User Interface*)
Berdasarkan Subbab 7.3.6 pada dokumen proposal, antarmuka sistem terdiri dari lima halaman utama:
1. **Halaman Login**: Menampilkan *form* masukan *Username* dan *Kata Sandi* beserta tombol "Masuk" sebagai pintu masuk pengguna internal KSU SIDI Mart.
2. **Halaman Beranda**: Menampilkan *banner* merah peringatan "Produk Stok Negatif" (beserta daftar nama produk yang memiliki stok di bawah nol), kartu ringkasan metrik (Penjualan per Bulan, Stok Masuk per Bulan, Stok Keluar per Bulan, dan Produk Terlaris Bulan Ini), grafik batang "Penjualan per Kategori", serta grafik donat "Segmentasi Stok" (jumlah dan persentase produk *Fast-Moving*, *Slow-Moving*, dan *Non-Moving*).
3. **Halaman Penjualan**: Menyajikan *dashboard* analisis penjualan berbasis OLAP yang memuat *filter* periode waktu dan kategori, grafik 5 Barang Terlaris, 5 Barang Tidak Laku, 5 Barang Teruntung, grafik tren penjualan, serta tabel rincian transaksi penjualan.
4. **Halaman Stok Barang**: Menyajikan *dashboard* hasil segmentasi stok menggunakan *K-Means Clustering* (*Fast-Moving*, *Slow-Moving*, *Non-Moving*), skor evaluasi *Silhouette Coefficient* dan *Davies-Bouldin Index*, visualisasi distribusi dan sentroid klaster, serta tabel riwayat transaksi stok yang dilengkapi fitur *filter* bulan/tahun dan pencarian kata kunci nama produk.
5. **Halaman Tambah Data**: Menyediakan area unggah berkas PDF laporan *stock control*, tabel pratinjau data terekstrak (yang menandai baris *void* dengan warna kuning + *strikethrough*), tombol "Simpan ke Database", serta riwayat unggahan data.

---

## 7. Arsitektur Teknis dan Kebutuhan Non-Fungsional

### 7.1. Spesifikasi Tumpukan Teknologi (*Tech Stack*)
* **Editor & Lingkungan Eksekusi**: Visual Studio Code, dijalankan secara lokal pada komputer pengembang dengan spesifikasi standar.
* **Lapisan Pemrosesan Data & *Machine Learning* (Python)**:
  * `pdfplumber`: Ekstraksi tabel transaksi dari dokumen PDF multi-halaman.
  * `pandas`: Pemrosesan *pipeline* ETL (*data cleaning*, deteksi baris *void*, transformasi, dan *enrichment*).
  * `scikit-learn`: Normalisasi data, implementasi algoritma *K-Means Clustering*, serta kalkulasi *Silhouette Coefficient* dan *Davies-Bouldin Index*.
* **Lapisan Antarmuka & *Server Middleware* (Node.js / Next.js)**:
  * Next.js (*Client-Side*): Merender halaman antarmuka dan visualisasi *dashboard* interaktif.
  * Next.js *API Routes* (*Server-Side*): Berfungsi sebagai perantara antara *client-side* dengan basis data sehingga koneksi, kredensial, dan kueri basis data tidak pernah terekspos langsung ke peramban klien.
* **Lapisan Basis Data & *Data Warehouse* (PostgreSQL)**: Menyimpan tabel dimensi dan tabel fakta (*Galaxy Schema*), tabel `segmentasi_stok`, hasil klasterisasi, serta menangani eksekusi kueri analitis untuk metode OLAP.

### 7.2. Kebutuhan Non-Fungsional (*Non-Functional Requirements*)

| Kode | Aspek Non-Fungsional | Spesifikasi Target / Kriteria |
| :--- | :--- | :--- |
| **KNF-01** | **Kecepatan Respons Kueri OLAP** | Seluruh kueri OLAP pada halaman *dashboard* wajib merespons dalam waktu $< 5$ detik setelah data dimuat (diuji pada lingkungan pengembangan lokal). |
| **KNF-02** | **Keamanan Akses Basis Data** | Koneksi ke PostgreSQL hanya diizinkan dari sisi server melalui Next.js *API Routes* untuk melindungi kredensial dan kueri dari paparan di sisi klien. |
| **KNF-03** | **Kemudahan Penggunaan (*Usability*)** | Antarmuka sistem dirancang agar mudah dipahami dan dinavigasi oleh pengelola KSU SIDI Mart tanpa memerlukan pelatihan teknis khusus. |

---

## 8. Rencana Pengujian dan Kriteria Penerimaan (*Testing & Acceptance*)

Pengujian sistem dilaksanakan melalui dua metode utama, yaitu *Black Box Testing* untuk menguji fungsionalitas teknis dan *User Acceptance Testing* (UAT) untuk mengukur kelayakan sistem bagi pengguna.

### 8.1. Skenario *Black Box Testing* (BBT)
Berikut adalah daftar skenario pengujian *Black Box* yang tercantum dalam Bab 7.5 dokumen proposal:

| ID | Skenario Pengujian | *Input* / Prakondisi | *Output* yang Diharapkan |
| :--- | :--- | :--- | :--- |
| **BBT-01** | *Login* dengan kredensial valid | *Username* dan *password* yang terdaftar di sistem | Sistem menampilkan halaman beranda dan sesi pengguna aktif |
| **BBT-02** | *Login* dengan kredensial tidak valid | *Username* atau *password* yang salah | Sistem menampilkan pesan *error* "Kredensial tidak valid" dan tetap di halaman *login* |
| **BBT-04** | Unggah *file* PDF dengan format valid | *File* PDF *stock control* KSU SIDI Mart dengan kolom lengkap (`TANGGAL`, `REF#`, `KODE`, `MASUK`, `KELUAR`, `HARGA`, `QTY`) | Sistem menampilkan pratinjau data terekstrak dan tombol "Simpan ke Database" aktif |
| **BBT-05** | Unggah *file* dengan format kolom tidak sesuai | *File* PDF yang tidak mengandung kolom wajib atau format berbeda | Sistem menampilkan notifikasi *error* deskriptif yang menyebutkan kolom mana yang tidak sesuai (sesuai `KF-03`) |
| **BBT-06** | Unggah *file* yang mengandung baris *void* | *File* PDF yang mengandung pola tiga baris berurutan dengan `REF#` sama (transaksi *void*) | Sistem mendeteksi dan menandai baris *void* dengan penanda visual (warna kuning + *strikethrough*) pada pratinjau |
| **BBT-07** | Unggah *file* yang telah diunggah sebelumnya (deduplikasi) | *File* PDF yang sudah pernah berhasil diunggah dan disimpan | Sistem menampilkan peringatan bahwa data telah ada dan mencegah duplikasi di *data warehouse* |
| **BBT-08** | Unggah *file* non-PDF | *File* dengan ekstensi selain `.pdf` (misalnya `.xlsx`, `.csv`, `.docx`) | Sistem menolak *file* dan menampilkan notifikasi *error* "Format *file* tidak didukung. Gunakan file PDF" |
| **BBT-15** | *Filter* riwayat stok berdasarkan bulan dan tahun | Pengguna memilih *filter* bulan dan/atau tahun tertentu | Tabel menampilkan riwayat transaksi stok sesuai periode yang dipilih |
| **BBT-16** | Pencarian produk pada tabel riwayat stok | Pengguna memasukkan kata kunci nama produk | Tabel menampilkan hanya riwayat transaksi stok untuk produk yang mengandung kata kunci tersebut |
| **BBT-18** | Pemrosesan seluruh kode transaksi valid | *File* PDF yang mengandung ketujuh kode transaksi (`OPN`, `SALDO`, `SALE`, `TRF+`, `TRF-`, `ADJ+`, `ADJ-`) | Sistem mengidentifikasi dan memproses setiap kode sesuai logika kalkulasi masing-masing; `SALDO` hanya digunakan sebagai rekonsiliasi (sesuai `KF-04`) |
| **BBT-19** | Waktu pemrosesan ETL dalam batas wajar | Dataset $\sim 217.000$ baris transaksi | Proses ETL selesai dalam waktu tidak lebih dari $15$ menit (sesuai `KF-02`) |
| **BBT-20** | Kecepatan respons kueri OLAP | Pengguna membuka halaman *dashboard* setelah data dimuat | Seluruh kueri OLAP pada *dashboard* merespons dalam waktu kurang dari $5$ detik (sesuai `KNF-01`) |
| **BBT-21** | Hasil segmentasi *K-Means* menghasilkan $3$ klaster | Data segmentasi dari tabel `segmentasi_stok` | *K-Means* menghasilkan tepat $3$ klaster dengan label *Fast-Moving*, *Slow-Moving*, dan *Non-Moving*; metrik *Silhouette* dan DBI ditampilkan |

### 8.2. Instrumen *User Acceptance Testing* (UAT)
Responden dari pihak KSU SIDI Mart mengeksekusi skenario alur kerja aktual (unggah data, eksplorasi *dashboard* penjualan, dan interpretasi segmentasi stok), kemudian mengisi kuesioner berskala Likert $1$ sampai $5$ pada Tabel 7.8 berikut:

| No | Aspek Pengujian | Pernyataan Kuesioner UAT |
| :---: | :--- | :--- |
| **1** | **Aspek 1: Kemudahan Penggunaan (*Usability*)** | Tampilan antarmuka sistem mudah dipahami dan dinavigasi tanpa memerlukan pelatihan khusus. |
| **2** | **Aspek 1: Kemudahan Penggunaan (*Usability*)** | Proses unggah data transaksi dari *file* PDF dapat dilakukan dengan mudah dan langkah-langkahnya jelas. |
| **3** | **Aspek 1: Kemudahan Penggunaan (*Usability*)** | Pesan *error* atau notifikasi yang ditampilkan oleh sistem cukup jelas untuk memahami penyebab masalah dan langkah yang harus dilakukan. |
| **4** | **Aspek 2: Kualitas Visualisasi (*Visualization Quality*)** | Grafik dan *chart* pada *dashboard* penjualan menyajikan informasi penjualan secara jelas dan mudah dibaca. |
| **5** | **Aspek 2: Kualitas Visualisasi (*Visualization Quality*)** | Hasil segmentasi stok barang (*Fast-Moving*, *Slow-Moving*, *Non-Moving*) ditampilkan dengan visualisasi yang informatif dan mudah diinterpretasikan. |
| **6** | **Aspek 2: Kualitas Visualisasi (*Visualization Quality*)** | Penanda visual untuk kondisi stok negatif (*banner* peringatan merah) dan transaksi *void* (coretan kuning) membantu mengidentifikasi anomali data dengan cepat. |
| **7** | **Aspek 3: Relevansi Informasi (*Information Relevance*)** | Informasi 5 Barang Terlaris, 5 Barang Tidak Laku, dan 5 Barang Teruntung relevan untuk pengambilan keputusan penjualan. |
| **8** | **Aspek 3: Relevansi Informasi (*Information Relevance*)** | Hasil pengelompokan barang ke dalam kategori *Fast-Moving*, *Slow-Moving*, dan *Non-Moving* sesuai dengan kondisi pergerakan stok yang dirasakan di lapangan. |
| **9** | **Aspek 3: Relevansi Informasi (*Information Relevance*)** | Fitur *filter* berdasarkan waktu dan kategori membantu dalam menelusuri informasi yang dibutuhkan secara spesifik. |
| **10** | **Aspek 4: Kesesuaian Bisnis (*Business Fit*)** | Sistem ini dapat membantu dalam menentukan strategi pengisian stok barang yang lebih optimal dibandingkan cara manual yang digunakan saat ini. |
| **11** | **Aspek 4: Kesesuaian Bisnis (*Business Fit*)** | Sistem ini dapat membantu dalam mengidentifikasi barang yang berisiko mengalami *overstock* (penumpukan stok) atau *stockout* (kehabisan stok). |
| **12** | **Aspek 4: Kesesuaian Bisnis (*Business Fit*)** | Secara keseluruhan, sistem ini layak digunakan sebagai alat bantu pengambilan keputusan operasional di KSU SIDI Mart. |

---

## 9. Jadwal Pelaksanaan Pengembangan (*Project Schedule*)

Berdasarkan Tabel 8.1 pada dokumen proposal, pengembangan dilaksanakan selama $6$ bulan dengan rincian tahapan berikut:

| No | Kegiatan | Bulan 1 | Bulan 2 | Bulan 3 | Bulan 4 | Bulan 5 | Bulan 6 | Fokus Pelaksanaan |
| :---: | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| **1** | **Studi Literatur** | $\checkmark$ | $\checkmark$ | | | | | Kajian literatur *Business Intelligence*, *Data Warehouse*, OLAP, dan *K-Means Clustering*. |
| **2** | **Pengumpulan dan Analisis Data** | | $\checkmark$ | $\checkmark$ | | | | Survei langsung ke lokasi KSU SIDI Mart untuk memperoleh dan mengaudit data PDF dari sistem POS. |
| **3** | **Perancangan Sistem** | | $\checkmark$ | $\checkmark$ | $\checkmark$ | | | Perancangan *Galaxy Schema Data Warehouse*, alur ETL, metode OLAP, alur *K-Means Clustering*, UML, dan desain antarmuka. |
| **4** | **Implementasi Sistem** | | | | $\checkmark$ | $\checkmark$ | | Pembangunan *data warehouse* PostgreSQL, *pipeline* Python (`pdfplumber`, `pandas`, `scikit-learn`), UI & *API Routes* Next.js. |
| **5** | **Pengujian Sistem** | | | | | $\checkmark$ | $\checkmark$ | Pelaksanaan *Black Box Testing* (`BBT-01` s.d. `BBT-21`) dan *User Acceptance Testing* (UAT). |
| **6** | **Penulisan Laporan Penelitian** | | | | $\checkmark$ | $\checkmark$ | $\checkmark$ | Penyusunan dokumentasi dan laporan tugas akhir secara bertahap. |