# DOKUMEN TEST CASE PENGUJIAN BLACK BOX
**Implementasi *Business Intelligence* dengan Metode OLAP dan *K-Means Clustering* untuk Analisis Penjualan dan Segmentasi Stok Barang pada KSU SIDI Mart**

---

## 1. Informasi Dokumen dan Lingkungan Pengujian

| Atribut | Detail |
| :--- | :--- |
| **Referensi Utama** | [prd.md](./prd.md) (`KF-01`–`KF-08`, `KNF-01`–`KNF-03`, `BBT-01`–`BBT-21`), [tech_spec.md](./tech_spec.md), [design.md](./design.md) |
| **Metode Pengujian** | *Black Box Testing* (uji fungsionalitas antarmuka, kontrak API, aturan bisnis ETL/OLAP/*K-Means*, dan batas kinerja tanpa memodifikasi alur kode internal) |
| **URL Aplikasi Lokal** | `http://localhost:3000` (Next.js 16) |
| **Basis Data Uji** | PostgreSQL `db_ksu_sidi_mart_dw` |
| **Akun Seeder Default** | `Username`: `admin` · `Password`: `password123` · `Role`: `Staff` (`database/seed_admin_user.sql`) |
| **Generator Fixture Uji** | `services/.venv/Scripts/python.exe services/tests/generate_bbt_fixtures.py` (output: `storage/bbt_fixtures/`) |
| **Skrip Verifikasi Otomatis** | `services/.venv/Scripts/python.exe services/tests/run_bbt_checks.py` |

### 1.1. Aturan Penomoran Pengujian vs. Laporan (Bab IV Skripsi)
* **Pada tahap eksekusi pengujian (Bagian 5 dokumen ini & `run_bbt_checks.py`)**: skenario yang memiliki kasus batas (*edge cases*) ditandai dengan sufiks huruf (`BBT-02a`, `BBT-02b`, `BBT-08a`, `BBT-08b`, `BBT-08c`, dst.) untuk memastikan validasi menyeluruh.
* **Pada tabel laporan / rekapitulasi hasil pengujian (Bagian 6 dokumen ini)**: seluruh hasil diagregasi ketat ke **21 baris (`BBT-01` s.d. `BBT-21`) tanpa sufiks huruf**, selaras dengan Tabel 3.11–3.15 Skripsi. Sebuah skenario `BBT-XX` dinyatakan **`Lulus`** hanya apabila kasus utama dan seluruh sub-kasus *edge case*-nya lulus.

---

## 2. Inventaris Data Uji (*Test Data*)

| Kategori | Path Berkas | Peruntukan Skenario |
| :--- | :--- | :--- |
| **Dataset Aktual Utama** | `database/src/dataset.pdf` (`18,35 MB`, `217.036` baris, 13 kategori, periode 2024) | `BBT-04`, `BBT-06`, `BBT-07`, `BBT-09`, `BBT-11`–`BBT-21` |
| **Berkas Non-PDF Riil** | `database/src/dataset.xlsx`, `database/src/dataset.csv` | `BBT-08` (`BBT-08a`, `BBT-08b`) |
| **Fixture: Kolom Hilang** | `storage/bbt_fixtures/invalid_missing_columns.pdf` (PDF valid tanpa kolom `HARGA` & `QTY`) | `BBT-05` (`BBT-05a`) |
| **Fixture: PDF Scan Kosong** | `storage/bbt_fixtures/invalid_empty_scan.pdf` (PDF valid tanpa lapisan teks) | `BBT-05` (`BBT-05b`) |
| **Fixture: Spoofing Ekstensi** | `storage/bbt_fixtures/spoofed_extension.pdf` (berkas teks/CSV berganti ekstensi `.pdf`, tanpa *magic bytes* `%PDF-`) | `BBT-08` (`BBT-08c`) |
| **Fixture: Sampel 7 Kode + Anomali** | `storage/bbt_fixtures/sample_7codes_void_neg.pdf` (PDF 1 halaman memuat `OPN`, `TRF+`, `TRF-`, `ADJ+`, `ADJ-`, `SALE`, `SALDO`, 1 grup *void* 3 baris, dan `QTY < 0`) | Verifikasi cepat `BBT-04`, `BBT-06`, `BBT-18` (opsional sebelum dataset penuh) |
| **Salinan Identik Nama Beda** | `storage/bbt_fixtures/dataset_copy_renamed.pdf` (salinan biner `dataset.pdf` dengan nama file berbeda) | `BBT-07` (`BBT-07b`) |

---

## 3. Prosedur Persiapan & Urutan Eksekusi Wajib

Pengujian **tidak boleh dijalankan secara acak** karena beberapa skenario bergantung pada status isi *Data Warehouse* (`BBT-10` menuntut DW kosong, sedangkan `BBT-07`, `BBT-09`, `BBT-11`–`BBT-21` menuntut dataset termuat).

```mermaid
flowchart LR
    T0["Tahap 0: Persiapan\nClear DW + Generate Fixtures"] --> T1["Tahap 1: DB Kosong\nBBT-01, BBT-02, BBT-10"]
    T1 --> T2["Tahap 2: Validasi Tolak\nBBT-05, BBT-08"]
    T2 --> T3["Tahap 3: Pratinjau & Commit\nBBT-04, BBT-06, BBT-18, BBT-19, BBT-21"]
    T3 --> T4["Tahap 4: Deduplikasi\nBBT-07"]
    T4 --> T5["Tahap 5: Analitik & Benchmark\nBBT-09, BBT-11..17, BBT-20"]
    T5 --> T6["Tahap 6: Kedaluwarsa Sesi\nBBT-03"]
```

### 3.1. Tahap 0 — Pembersihan Database (*Clear Data Warehouse*) & Persiapan Fixture
1. Pastikan PostgreSQL aktif dan jalankan perintah *clear* pada tabel transaksi, dimensi dinamis, segmentasi, evaluasi, serta log unggahan **tanpa menghapus tabel akun `users` dan referensi `Dim_Transaksi_Stok`**:
   ```sql
   TRUNCATE TABLE
       "Fact_Penjualan",
       "Fact_Stok",
       "segmentasi_stok",
       "evaluasi_klaster",
       "log_unggah_dokumen",
       "Dim_Produk",
       "Dim_Waktu"
   RESTART IDENTITY;
   ```
   Eksekusi cepat via CLI:
   ```powershell
   psql -U postgres -d db_ksu_sidi_mart_dw -c 'TRUNCATE TABLE "Fact_Penjualan", "Fact_Stok", "segmentasi_stok", "evaluasi_klaster", "log_unggah_dokumen", "Dim_Produk", "Dim_Waktu" RESTART IDENTITY;'
   ```
2. Verifikasi akun `admin` (`users`) dan 7 kode referensi (`Dim_Transaksi_Stok`) tetap utuh:
   ```sql
   SELECT COUNT(*) AS total_users FROM "users";
   SELECT COUNT(*) AS total_kode_tx FROM "Dim_Transaksi_Stok";
   -- Ekspektasi: total_users >= 1, total_kode_tx = 7
   ```
3. Bangkitkan berkas fixture uji negatif:
   ```powershell
   .\services\.venv\Scripts\python.exe services\tests\generate_bbt_fixtures.py
   ```
4. Jalankan server aplikasi web:
   ```powershell
   npm run dev
   ```

---

## 4. Matriks Ketertelusuran Kebutuhan terhadap Skenario Uji

| Kode Kebutuhan | Deskripsi Ringkas | ID Skenario Uji |
| :---: | :--- | :--- |
| **`KF-01`** | Unggah, validasi ekstensi/kolom, & deduplikasi PDF | `BBT-04`, `BBT-05`, `BBT-07`, `BBT-08` |
| **`KF-02`** | Ekstraksi PDF, deteksi *void*, & durasi ETL $\le 15$ menit | `BBT-06`, `BBT-19` |
| **`KF-03`** | Notifikasi kesalahan deskriptif | `BBT-05`, `BBT-07`, `BBT-08` |
| **`KF-04`** | Pemrosesan 7 kode transaksi valid (`SALDO` rekonsiliasi) | `BBT-18` |
| **`KF-05`** | Penanda visual stok negatif (`QTY < 0`) & baris *void* | `BBT-06`, `BBT-14` |
| **`KF-06`** | Autentikasi *login* & *logout* `Staff` | `BBT-01`, `BBT-02` |
| **`KF-07`** | Analisis penjualan multidimensi OLAP | `BBT-09`, `BBT-10`, `BBT-11`, `BBT-12` |
| **`KF-08`** | Segmentasi stok *K-Means* (3 klaster, metrik, filter) | `BBT-13`, `BBT-15`, `BBT-16`, `BBT-17`, `BBT-21` |
| **`KNF-01`** | Kecepatan respons kueri OLAP $< 5$ detik | `BBT-20` |
| **`KNF-02`** | Kedaluwarsa sesi otomatis $> 30$ menit tidak aktif | `BBT-03` |

---

## 5. Rincian Test Case Pengujian (`BBT-01` s.d. `BBT-21`)

### Kelompok A — Autentikasi dan Manajemen Sesi (Tabel 3.11)

#### `BBT-01` — *Login* dengan Kredensial Valid (`KF-06`)
* **Tahap Eksekusi**: Tahap 1 (DB Kosong)
* **Modul / Endpoint**: `/login` · `POST /api/auth/login` · `GET /api/auth/me`
* **Prasyarat**: Browser dalam kondisi belum memiliki sesi aktif (`ksu_session_token` kosong); akun seeder `admin` tersedia pada tabel `users`.
* **Data Uji**: `Username = admin`, `Kata sandi = password123`.
* **Langkah Pengujian**:
  1. Buka `http://localhost:3000/login`.
  2. Isi kolom `Username` dengan `admin` dan `Kata sandi` dengan `password123`.
  3. (Opsional UI) Klik tombol ikon mata (`Tampilkan kata sandi`) untuk memverifikasi *toggle* visibilitas kata sandi.
  4. Klik tombol **`Masuk`**.
  5. Periksa DevTools (`Application > Cookies`) dan *sidebar* kiri.
* **Hasil yang Diharapkan**:
  * `POST /api/auth/login` mengembalikan HTTP `200` dengan `{ "success": true, "user": { "username": "admin", "role": "Staff", ... } }`.
  * Cookie `ksu_session_token` terpasang dengan atribut `HttpOnly` dan `SameSite=Lax`.
  * Browser diarahkan otomatis ke `/` (Halaman Beranda).
  * *Sidebar* kiri menampilkan profil **`Staff KSU SIDI Mart`** dengan peran **`Staff Koperasi`** serta tombol **`Keluar`**.
* **Kriteria Lulus**: Redirect ke `/` berhasil, sesi aktif terverifikasi, dan identitas *Staff* tampil pada *sidebar*.

#### `BBT-02` — *Login* dengan Kredensial Tidak Valid & Proteksi Akses (`KF-06`)
* **Tahap Eksekusi**: Tahap 1 (DB Kosong, sebelum login atau setelah logout)
* **Modul / Endpoint**: `/login`, `src/proxy.ts` · `POST /api/auth/login` · `POST /api/auth/logout`
* **Prasyarat**: Pengguna dalam kondisi belum login (kecuali sub-kasus `BBT-02d` yang menguji tombol `Keluar`).
* **Sub-Kasus Pengujian (*Edge Cases*)**:

| Sub-ID | Data Uji / Aksi | Langkah Ringkas | Hasil yang Diharapkan |
| :---: | :--- | :--- | :--- |
| **`BBT-02a`** | `admin` / `salah123` (password salah) | Isi form login lalu klik `Masuk`. | API `401` `{ "success": false, "error": "Kredensial tidak valid" }`; UI menampilkan alert merah `"Kredensial tidak valid. Periksa kembali username atau kata sandi Anda."`, border merah 2px pada kedua input, tetap di `/login`. |
| **`BBT-02b`** | `tidakada` / `password123` (username tidak terdaftar) | Isi form login lalu klik `Masuk`. | Respons dan tampilan galat identik dengan `BBT-02a` (tidak membocorkan apakah username terdaftar). |
| **`BBT-02c`** | Akses langsung `/`, `/penjualan`, `/stok-barang`, `/tambah-data` tanpa sesi | Buka URL internal langsung di browser (dan panggil `GET /api/olap/sales` tanpa cookie). | `proxy.ts` mengarahkan seluruh halaman ke `/login`; endpoint API mengembalikan HTTP `401` (`UNAUTHORIZED`). |
| **`BBT-02d`** | Input kosong pada API (`username: ""`, `password: ""`) & *Logout* manual | Kirim payload kosong ke `POST /api/auth/login`; uji tombol **`Keluar`** di sidebar setelah login. | Payload kosong mengembalikan `400` `"Username dan kata sandi wajib diisi"`. Klik `Keluar` memanggil `POST /api/auth/logout`, menghapus `ksu_session_token`, dan mengarahkan ke `/login`. |

* **Kriteria Lulus**: Seluruh sub-kasus `BBT-02a` s.d. `BBT-02d` lulus tanpa membuka akses halaman internal.

#### `BBT-03` — Kedaluwarsa Sesi Otomatis (> 30 Menit Tidak Aktif) (`KNF-02`)
* **Tahap Eksekusi**: Tahap 6 (akhir rangkaian uji)
* **Modul / Endpoint**: `SessionTimeoutWatcher.tsx`, `src/proxy.ts`, `src/lib/sessionToken.ts` · `GET /api/auth/me`
* **Prasyarat**: *Staff* sudah login dan berada pada halaman internal (`/` atau `/penjualan`). Nilai default `.env.local` adalah `SESSION_MAX_AGE_SECONDS=1800` (30 menit).
* **Sub-Kasus Pengujian (*Edge Cases*)**:

| Sub-ID | Mode Uji | Langkah Pengujian | Hasil yang Diharapkan |
| :---: | :--- | :--- | :--- |
| **`BBT-03a`** | Uji durasi riil (30 menit, bukti final Skripsi) | Biarkan tab terbuka tanpa aktivitas mouse, klik, ketik, atau gulir selama $> 30$ menit (maks. 30 menit 15 detik sesuai interval *polling* 15 detik `SessionTimeoutWatcher`). | Sistem memanggil `POST /api/auth/logout` dan mengarahkan otomatis ke `/login?expired=1`. Banner kuning menampilkan `"Sesi telah berakhir. Silakan masuk kembali untuk melanjutkan."`. |
| **`BBT-03b`** | Uji validasi sisi server (*token expired* via API/proxy) | Kirim cookie bertanda tangan valid dengan `lastActivity` lebih lama dari `SESSION_MAX_AGE_SECONDS` (melalui `run_bbt_checks.py`) ke `GET /api/auth/me` dan `GET /`. | `GET /api/auth/me` mengembalikan HTTP `401` `{ "success": false, "code": "SESSION_EXPIRED", "error": "Sesi telah berakhir" }` dan menghapus cookie; `GET /` melakukan HTTP `307` redirect ke `/login?expired=1`. |

* **Kriteria Lulus**: Sesi otomatis berakhir setelah melewati ambang 30 menit tidak aktif baik di klien maupun di server, dan notifikasi `"Sesi telah berakhir"` tampil di `/login?expired=1`.

---

### Kelompok B — Unggah, Validasi, Pratinjau, dan Deduplikasi Berkas PDF (Tabel 3.12)

#### `BBT-04` — Unggah Berkas PDF Berformat Valid (7 Kolom Lengkap) (`KF-01`)
* **Tahap Eksekusi**: Tahap 3 (sebelum *commit*)
* **Modul / Endpoint**: `/tambah-data` · `POST /api/upload/preview`
* **Prasyarat**: *Staff* sudah login; berada pada halaman `/tambah-data` (Langkah 1: `Pilih File PDF`).
* **Data Uji**: `database/src/dataset.pdf` (berkas laporan *stock control* valid 7 kolom).
* **Langkah Pengujian**:
  1. Buka menu **`Tambah Data`** (`/tambah-data`).
  2. Klik tombol **`Pilih File`** (atau tarik berkas ke area *dropzone*) dan pilih `database/src/dataset.pdf`.
  3. Amati transisi indikator unggah (`uploading` → `extracting`) hingga Langkah 2 muncul.
  4. Periksa strip ringkasan, navigasi item (`Item X dari Y`, tombol `Sebelumnya`/`Berikutnya`), 7 header kolom tabel (`TANGGAL`, `REF#`, `KODE`, `MASUK`, `KELUAR`, `HARGA`, `QTY`), dan status tombol **`Simpan ke Database`**.
* **Hasil yang Diharapkan**:
  * `POST /api/upload/preview` mengembalikan HTTP `200` dengan `success: true`, `batchId` valid (UUID), dan `isDuplicate: false`.
  * Stepper berpindah ke **`2. Periksa hasil ekstraksi`**.
  * Strip ringkasan menampilkan jumlah halaman sampel (`25/... halaman sampel`), total baris sampel, jumlah `void`, jumlah `stok negatif`, dan `0 gagal dibaca`.
  * Tabel pratinjau menampilkan tepat 7 kolom wajib tanpa baris *header* berulang (`KOPMEN`, `STOCK KONTROL`, `Hal :`, dsb.).
  * Tombol **`Simpan ke Database`** dan **`Batal`** dalam kondisi aktif (*enabled*).
* **Kriteria Lulus**: Pratinjau 7 kolom wajib tampil bersih dan tombol `"Simpan ke Database"` aktif.

#### `BBT-05` — Unggah Berkas dengan Struktur Kolom Tidak Sesuai (`KF-01`, `KF-03`)
* **Tahap Eksekusi**: Tahap 2 (Validasi Tolak)
* **Modul / Endpoint**: `/tambah-data` · `POST /api/upload/preview` · `services/extractor/schema_validator.py`
* **Prasyarat**: *Staff* sudah login di `/tambah-data`; fixture negatif telah dibangkitkan oleh `generate_bbt_fixtures.py`.
* **Sub-Kasus Pengujian (*Edge Cases*)**:

| Sub-ID | Data Uji | Langkah Pengujian | Hasil yang Diharapkan |
| :---: | :--- | :--- | :--- |
| **`BBT-05a`** | `storage/bbt_fixtures/invalid_missing_columns.pdf` (kolom `HARGA` & `QTY` tidak ada) | Unggah berkas melalui tombol `Pilih File` di `/tambah-data`. | `POST /api/upload/preview` mengembalikan HTTP `400` dengan `missingColumns: ["HARGA", "QTY"]`. UI menampilkan kotak galat merah deskriptif yang memuat `(Kolom hilang: HARGA, QTY)` beserta tombol `Coba lagi` dan `Hapus`. Langkah 2 tidak terbuka. |
| **`BBT-05b`** | `storage/bbt_fixtures/invalid_empty_scan.pdf` (PDF tanpa lapisan teks / hasil scan) | Unggah berkas melalui tombol `Pilih File` di `/tambah-data`. | `POST /api/upload/preview` mengembalikan HTTP `400` dengan seluruh 7 kolom hilang atau pesan kegagalan ekstraksi teks. UI menolak berkas dan menampilkan pesan galat merah. |

* **Kriteria Lulus**: Kedua berkas ditolak sebelum masuk Langkah 2 dengan pesan kesalahan deskriptif yang menyebutkan kolom hilang.

#### `BBT-06` — Unggah Berkas yang Mengandung Transaksi *Void* (`KF-02`, `KF-05`)
* **Tahap Eksekusi**: Tahap 3 (pada layar pratinjau Langkah 2 dari `BBT-04`, atau menggunakan `sample_7codes_void_neg.pdf`)
* **Modul / Endpoint**: `/tambah-data` (`PdfPreviewTable.tsx`) · `services/etl/void_detector.py`
* **Prasyarat**: Pratinjau berkas valid yang memiliki transaksi *void* (pola 3 baris berurutan dengan `REF#` sama) sedang ditampilkan pada Langkah 2.
* **Data Uji**: `database/src/dataset.pdf` (dan/atau `storage/bbt_fixtures/sample_7codes_void_neg.pdf`).
* **Langkah Pengujian**:
  1. Pada Langkah 2 (`Periksa Hasil Ekstraksi`), amati lencana amber **`<N> void`** pada strip ringkasan (pastikan `N > 0`).
  2. Klik tautan **`Lihat semua anomali`** di sisi kanan strip ringkasan (karena tampilan default menampilkan per item).
  3. Periksa ketiga baris berurutan yang memiliki `REF#` identik.
  4. Periksa teks ringkasan di footer tabel mengenai jumlah baris valid vs. baris *void* yang dikecualikan.
* **Hasil yang Diharapkan**:
  * Ketiga baris berurutan dengan `REF#` sama (serta pasangan baris pembalik `KELUAR < 0` jika ada) tampil dengan latar sorotan kuning (`#FEF9C3`), teks tercoret (*strikethrough*) pada seluruh nilai kolom, dan lencana **`Void`** pada kolom `QTY`.
  * Footer menyatakan `<X> baris transaksi valid siap disimpan · <Y> baris void ditandai (dikecualikan saat analitik)`.
  * Setelah *commit* (`BBT-19`), verifikasi SQL: `SELECT COUNT(*) FROM "Fact_Penjualan" WHERE "Void" = FALSE AND "JumlahTerjual" < 0;` harus bernilai `0`.
* **Kriteria Lulus**: Baris *void* terdeteksi, disorot kuning dengan coretan + lencana `Void` pada pratinjau, dan dikecualikan dari agregasi penjualan.

#### `BBT-07` — Unggah Berkas Duplikat / Deduplikasi (`KF-01`, `KF-03`)
* **Tahap Eksekusi**: Tahap 4 (setelah `dataset.pdf` berhasil di-*commit* pada Tahap 3)
* **Modul / Endpoint**: `/tambah-data` · `POST /api/upload/preview` · `POST /api/upload/commit` · `log_unggah_dokumen`
* **Prasyarat**: `database/src/dataset.pdf` sudah tersimpan di `db_ksu_sidi_mart_dw` dan tercatat pada tabel `Riwayat File Diunggah` beserta `FileHash` (`SHA-256`).
* **Sub-Kasus Pengujian (*Edge Cases*)**:

| Sub-ID | Data Uji | Langkah Pengujian | Hasil yang Diharapkan |
| :---: | :--- | :--- | :--- |
| **`BBT-07a`** | `database/src/dataset.pdf` (berkas sama persis) | Unggah kembali `dataset.pdf` di `/tambah-data`. Catat jumlah baris `Fact_Penjualan` & `Fact_Stok` sebelum dan sesudah. | `POST /api/upload/preview` mengembalikan `isDuplicate: true`. UI menampilkan peringatan duplikat (beserta tanggal unggah lama), hanya menyediakan tombol **`Lewati`**, dan menonaktifkan tombol **`Simpan ke Database`**. |
| **`BBT-07b`** | `storage/bbt_fixtures/dataset_copy_renamed.pdf` (konten identik, nama berkas berbeda) | Unggah berkas salinan bernama beda di `/tambah-data`, serta uji pemanggilan langsung `POST /api/upload/commit` dengan `batchId` hasil preview tersebut. | Tetap terdeteksi duplikat (`isDuplicate: true`) karena validasi menggunakan `SHA-256` konten, bukan nama file. Pemanggilan langsung `POST /api/upload/commit` ditolak dengan HTTP `409 Conflict` (`isDuplicate: true`). Jumlah baris `Fact_Penjualan` dan `Fact_Stok` tidak bertambah. |

* **Kriteria Lulus**: Baik unggahan bernama sama maupun bernama berbeda ditolak secara deterministik tanpa menambah satu pun baris duplikat di *Data Warehouse*.

#### `BBT-08` — Unggah Berkas Non-PDF (`KF-01`, `KF-03`)
* **Tahap Eksekusi**: Tahap 2 (Validasi Tolak)
* **Modul / Endpoint**: `/tambah-data` · `POST /api/upload/preview` · `services/extractor/schema_validator.py`
* **Prasyarat**: *Staff* sudah login di `/tambah-data`.
* **Sub-Kasus Pengujian (*Edge Cases*)**:

| Sub-ID | Data Uji | Langkah Pengujian | Hasil yang Diharapkan |
| :---: | :--- | :--- | :--- |
| **`BBT-08a`** | `database/src/dataset.xlsx` | Unggah berkas `.xlsx` melalui `Pilih File` atau *drag-and-drop*. | Ditolak langsung dengan pesan galat eksak: **`"Format file tidak didukung. Gunakan file PDF"`**. |
| **`BBT-08b`** | `database/src/dataset.csv` (dan berkas `.docx` uji jika tersedia) | Unggah berkas `.csv` melalui `Pilih File` atau *drag-and-drop*. | Ditolak langsung dengan pesan galat eksak: **`"Format file tidak didukung. Gunakan file PDF"`**. |
| **`BBT-08c`** | `storage/bbt_fixtures/spoofed_extension.pdf` (file non-PDF berganti ekstensi `.pdf`) | Unggah berkas melalui `/tambah-data` (lolos cek ekstensi klien, masuk ke server `/api/upload/preview`). | Server memeriksa *magic bytes* `%PDF-`, menolak dengan HTTP `400`, dan UI menampilkan pesan eksak: **`"Format file tidak didukung. Gunakan file PDF"`**. |

* **Kriteria Lulus**: Seluruh format non-PDF termasuk *spoofing* ekstensi `.pdf` ditolak dengan pesan galat yang sesuai.

---

### Kelompok C — Dashboard Analisis Penjualan OLAP (Tabel 3.13)

#### `BBT-09` — Tampilan *Dashboard* Penjualan Saat Data Tersedia (`KF-07`)
* **Tahap Eksekusi**: Tahap 5 (dataset 2024 termuat)
* **Modul / Endpoint**: `/penjualan` · `GET /api/olap/sales`
* **Prasyarat**: *Staff* login; dataset aktual 2024 telah dimuat penuh ke DW (`BBT-19` selesai).
* **Data Uji**: Akses default `/penjualan` (periode default: bulan terbaru tahun `2024`, semua kategori).
* **Langkah Pengujian**:
  1. Klik menu **`Penjualan`** pada *sidebar*.
  2. Verifikasi keberadaan dan kelengkapan data pada seluruh komponen visualisasi:
     * 3 kartu Top-5: **`5 Barang Terlaris`**, **`5 Barang Tidak Laku`** (uji *toggle* `Terendah` dan `0 Terjual`), **`5 Barang Laba Tertinggi`**.
     * Panel **`Ringkasan Insight Penjualan`** (3 kolom).
     * Grafik garis **`Tren Penjualan per Bulan`** (Jan–Des 2024).
     * Grafik garis multi-seri **`Tren 5 Kategori Teratas (3 Bulan)`**.
     * Tabel **`Data Transaksi Penjualan`** (9 kolom *sortable* server-side + paginasi default 25 baris).
  3. Verifikasi tidak ada produk bernama `"Tidak Diketahui"` (`StatusDihapus = TRUE`) yang muncul di kartu peringkat maupun kategori grafik.
* **Hasil yang Diharapkan**:
  * `GET /api/olap/sales` mengembalikan HTTP `200` dengan `hasData: true`.
  * Seluruh 3 kartu Top-5, panel *insight*, 2 grafik OLAP, dan tabel transaksi tampil terisi dengan angka terformat Rupiah/satuan tanpa error konsol.
  * *Toggle* `0 Terjual` pada kartu `5 Barang Tidak Laku` memperbarui daftar produk aktif yang tidak terjual pada periode aktif.
* **Kriteria Lulus**: Seluruh komponen *dashboard* penjualan tampil lengkap, akurat, dan bebas item terhapus.

#### `BBT-10` — Tampilan Kondisi Kosong Sebelum Data Diunggah (`KF-07`)
* **Tahap Eksekusi**: Tahap 1 (DB Kosong — **wajib dijalankan setelah *clear database* Tahap 0 dan sebelum `BBT-04`/`BBT-19`**)
* **Modul / Endpoint**: `/`, `/penjualan`, `/stok-barang` · `GET /api/dashboard/summary`, `GET /api/olap/sales`, `GET /api/clustering/stock`
* **Prasyarat**: *Staff* sudah login; tabel fakta dan segmentasi pada `db_ksu_sidi_mart_dw` kosong (0 baris).
* **Data Uji**: Akses navigasi langsung ke `/penjualan`, `/`, dan `/stok-barang`.
* **Langkah Pengujian**:
  1. Buka menu **`Penjualan`** (`/penjualan`).
  2. Amati komponen *empty state* yang tampil dan klik tombol **`Buka Menu Tambah Data`**.
  3. Ulangi pemeriksaan serupa pada menu **`Beranda`** (`/`) dan **`Stok Barang`** (`/stok-barang`).
* **Hasil yang Diharapkan**:
  * API mengembalikan HTTP `200` dengan `hasData: false` (bukan error 500 atau halaman kosong/blank).
  * UI menampilkan kartu `EmptyDataState` berjudul **`"Belum Ada Data Transaksi pada Data Warehouse"`** dengan penjelasan informatif dan tombol **`Buka Menu Tambah Data`**.
  * Klik tombol tersebut mengarahkan *Staff* ke `/tambah-data`.
* **Kriteria Lulus**: Kondisi kosong ditangani secara informatif tanpa crash dan mengarahkan *Staff* ke `/tambah-data`.

#### `BBT-11` — Filter Penjualan Berdasarkan Bulan, Tahun, dan Kategori (`KF-07`)
* **Tahap Eksekusi**: Tahap 5 (dataset 2024 termuat)
* **Modul / Endpoint**: `/penjualan` · `GET /api/olap/sales?tahun=&bulan=&kategori=`
* **Prasyarat**: *Staff* berada di halaman `/penjualan` dengan dataset 2024 tersedia.
* **Sub-Kasus Pengujian (*Edge Cases*)**:

| Sub-ID | Kombinasi Filter | Langkah Pengujian | Hasil yang Diharapkan |
| :---: | :--- | :--- | :--- |
| **`BBT-11a`** | *Slice* Waktu (`Bulan = Juni`, `Tahun = 2024`, `Semua Kategori`) | Ubah dropdown `Bulan` menjadi `Juni`. | Kartu Top-5, *insight*, sorotan area bulan pada `Tren Penjualan per Bulan`, jendela 3 bulan pada grafik kategori (`Apr–Jun 2024`), dan tabel transaksi seluruhnya berubah ke Juni 2024. |
| **`BBT-11b`** | *Roll-up* Tahunan (`Bulan = Semua Bulan`, `Tahun = 2024`) | Ubah dropdown `Bulan` ke `Semua Bulan`. | Agregasi kartu Top-5 dan tabel transaksi mencakup keseluruhan Jan–Des 2024. |
| **`BBT-11c`** | *Dice* Multi-Kategori (`Kategori = Pangan, Beras`, `Bulan = Desember`, `Tahun = 2024`) | Pilih 2 kategori pada multi-select `Kategori`, lalu klik **`Reset`** di akhir pengujian. | Judul grafik kanan berubah menjadi `Tren 2 Kategori Terpilih (3 Bulan)`, seluruh baris tabel hanya berasal dari kategori `Pangan` atau `Beras`. Klik `Reset` mengembalikan seluruh filter ke kondisi default. |

* **Kriteria Lulus**: Seluruh komponen visualisasi dan tabel konsisten mengikuti kombinasi filter OLAP (*Slice*, *Dice*, *Roll-up*) serta kembali normal saat `Reset`.

#### `BBT-12` — Pencarian Produk pada Tabel Transaksi Penjualan (`KF-07`)
* **Tahap Eksekusi**: Tahap 5 (dataset 2024 termuat)
* **Modul / Endpoint**: `/penjualan` (`SalesTransactionTable.tsx`) · `GET /api/olap/sales?search=`
* **Prasyarat**: *Staff* berada di halaman `/penjualan` dengan data transaksi tampil.
* **Sub-Kasus Pengujian (*Edge Cases*)**:

| Sub-ID | Kata Kunci Pencarian | Langkah Pengujian | Hasil yang Diharapkan |
| :---: | :--- | :--- | :--- |
| **`BBT-12a`** | Potongan nama produk (mis. `AQUA` atau `BERAS`) | Ketik kata kunci pada kotak `"Cari nama produk atau nota..."`, tunggu debounce (300 ms). | Tabel hanya menampilkan baris dengan `NAMA PRODUK` mengandung kata kunci (*case-insensitive*), total baris dan paginasi disesuaikan. |
| **`BBT-12b`** | Nomor nota valid (`NoReferensi` dari salah satu baris di tabel) | Salin 1 nomor `NOTA` dari tabel lalu ketikkan ke kotak pencarian. | Tabel menampilkan transaksi dengan `NOTA` yang cocok. |
| **`BBT-12c`** | Kata kunci tidak ada (mis. `PRODUK_TIDAK_ADA_XYZ999`) + klik hapus `×` | Ketik kata kunci acak, verifikasi pesan kosong, lalu klik ikon `×` pada kotak pencarian. | Tabel menampilkan *empty search state* yang informatif tanpa error; klik `×` memulihkan daftar transaksi semula. |

* **Kriteria Lulus**: Pencarian berdasarkan nama produk dan nomor nota akurat serta menangani hasil kosong dengan baik.

---

### Kelompok D — Dashboard Segmentasi Stok *K-Means* dan Indikator Anomali (Tabel 3.14)

#### `BBT-13` — Tampilan Hasil Segmentasi Klaster (`KF-08`)
* **Tahap Eksekusi**: Tahap 5 (dataset 2024 termuat & klasterisasi selesai)
* **Modul / Endpoint**: `/stok-barang` · `GET /api/clustering/stock`
* **Prasyarat**: *Staff* login; `segmentasi_stok` dan `evaluasi_klaster` tahun 2024 telah terisi.
* **Data Uji**: Akses default `/stok-barang`.
* **Langkah Pengujian**:
  1. Klik menu **`Stok Barang`** pada *sidebar*.
  2. Verifikasi 3 kartu sampel: **`5 Barang Fast-Moving`** (● Teal + jumlah item), **`5 Barang Slow-Moving`** (▲ Amber + jumlah item), **`5 Barang Non-Moving`** (■ Violet + jumlah item) beserta blok catatan rekomendasi aksi.
  3. Verifikasi panel **`Ringkasan Insight Stok`** (3 kolom).
  4. Verifikasi *scatter plot* **`Sebaran Klaster (K-Means)`** (sumbu-X `Stok Keluar`, sumbu-Y `Stok Akhir`, garis batas `Stok Akhir = 0`, *toggle* `Fokus`/`Semua`) dan klik tombol **`Detail Klaster →`** untuk membuka modal **`Detail Segmentasi Stok`** (uji juga tombol `Esc` menutup modal).
  5. Verifikasi *heatmap* **`Profil Sentroid per Klaster`** (3 baris klaster × 5 kolom fitur: `Stok Awal`, `Stok Masuk`, `Stok Keluar`, `Stok Akhir`, `Hari Kosong` pada skala `0,00–1,00`).
  6. Verifikasi kartu lipat **`Kualitas Model Klaster (untuk analis)`** menampilkan **`Silhouette Coefficient`** (4 desimal) dan **`Davies-Bouldin Index (DBI)`** (4 desimal), serta uji tombol `Sembunyikan` / `Tampilkan`.
* **Hasil yang Diharapkan**:
  * Seluruh 5 blok visualisasi segmentasi dan metrik evaluasi tampil lengkap, konsisten terhadap data `evaluasi_klaster`, dan modal detail berfungsi normal.
* **Kriteria Lulus**: Seluruh indikator klaster FSN, *scatter plot*, modal detail, *heatmap* sentroid, dan metrik *Silhouette*/DBI 4 desimal tampil akurat.

#### `BBT-14` — Tampilan Indikator Peringatan Stok Negatif (`QTY < 0`) (`KF-05`)
* **Tahap Eksekusi**: Tahap 5 (dataset 2024 termuat)
* **Modul / Endpoint**: `/` (`NegativeStockBanner.tsx`), `/stok-barang` (`StockHistoryTable.tsx`) · `GET /api/dashboard/summary`, `GET /api/clustering/stock?negativeOnly=true`
* **Prasyarat**: *Staff* login; `sessionStorage` bersih (banner belum di-*dismiss*); dataset 2024 memuat produk dengan `QTY < 0`.
* **Data Uji**: Halaman Beranda (`/`) dan navigasi via tombol `Lihat Detail`.
* **Langkah Pengujian**:
  1. Buka Halaman **`Beranda`** (`/`).
  2. Verifikasi keberadaan *banner* peringatan merah **`Peringatan Produk Stok Negatif`** yang mencantumkan jumlah produk dengan `Stok Akhir < 0` beserta sampel nama produk.
  3. Klik tombol **`Lihat Detail`** pada *banner*.
  4. Pada halaman `/stok-barang?negativeOnly=true`, periksa status checkbox **`Hanya Stok Negatif (< 0)`** dan tampilan baris pada tabel **`Data Transaksi Stok`**.
  5. Pastikan komponen analisis lain (kartu KPI, grafik kategori, *scatter plot*, klasterisasi) tetap berjalan normal tanpa error.
* **Hasil yang Diharapkan**:
  * *Banner* merah (`#FEF2F2`, border `#FECACA`) tampil di Beranda.
  * Klik `Lihat Detail` membuka `/stok-barang?negativeOnly=true` dengan checkbox `Hanya Stok Negatif (< 0)` otomatis tercentang.
  * Seluruh baris yang tampil memiliki `STOK AKHIR < 0`, berlatar merah muda (`#FEF2F2`), dan memuat lencana bahaya merah **`Stok negatif`**.
  * Tidak ada gangguan pada jalannya analisis OLAP maupun klasterisasi.
* **Kriteria Lulus**: Peringatan stok negatif tampil di Beranda dan tabel stok tanpa menghentikan analisis.

#### `BBT-15` — Filter Riwayat Stok Berdasarkan Bulan, Tahun, dan Kategori (`KF-08`)
* **Tahap Eksekusi**: Tahap 5 (dataset 2024 termuat)
* **Modul / Endpoint**: `/stok-barang` · `GET /api/clustering/stock?tahun=&bulan=&kategori=`
* **Prasyarat**: *Staff* berada di halaman `/stok-barang` (checkbox `Hanya Stok Negatif` tidak dicentang).
* **Data Uji**: `Kategori = Minyak Goreng` (atau `Beras`), `Bulan = Maret`, `Tahun = 2024`.
* **Langkah Pengujian**:
  1. Pilih `Kategori = Minyak Goreng` pada bar filter.
  2. Pilih `Bulan = Maret` dan `Tahun = 2024`.
  3. Amati banner info cakupan filter, pembaruan kartu/grafik, dan subjudul serta tanggal baris pada tabel **`Data Transaksi Stok`**.
  4. Klik **`Reset`** untuk mengembalikan filter.
* **Hasil yang Diharapkan**:
  * Subjudul tabel berubah menjadi `Riwayat mutasi persediaan · Maret 2024 ...` dan seluruh baris pada tabel `Data Transaksi Stok` memiliki tanggal bulan Maret 2024 serta berasal dari produk kategori `Minyak Goreng`.
  * Kartu Top-5 dan *scatter plot* tersaring pada kategori `Minyak Goreng` tahun 2024 (sesuai desain bahwa filter `Bulan` khusus menyaring tabel riwayat mutasi).
* **Kriteria Lulus**: Filter periode dan kategori menyaring riwayat transaksi stok secara akurat dan konsisten.

#### `BBT-16` — Pencarian Produk pada Tabel Riwayat Stok (`KF-08`)
* **Tahap Eksekusi**: Tahap 5 (dataset 2024 termuat)
* **Modul / Endpoint**: `/stok-barang` (`StockHistoryTable.tsx`) · `GET /api/clustering/stock?search=`
* **Prasyarat**: *Staff* berada di halaman `/stok-barang`.
* **Sub-Kasus Pengujian (*Edge Cases*)**:

| Sub-ID | Kata Kunci Pencarian | Langkah Pengujian | Hasil yang Diharapkan |
| :---: | :--- | :--- | :--- |
| **`BBT-16a`** | Nama produk valid (mis. `INDOMIE` atau `AQUA`) | Ketik nama produk pada kotak `"Cari produk atau nota..."`. | Tabel `Data Transaksi Stok` hanya menampilkan baris mutasi untuk produk yang memuat kata kunci tersebut. |
| **`BBT-16b`** | Nomor nota valid (`NoReferensi`) & kata kunci tidak ada (`ZZZ_NOT_FOUND_999`) | Uji pencarian dengan 1 nomor nota dari tabel, lalu uji kata kunci acak dan klik `×`. | Pencarian nota menampilkan baris yang sesuai; kata kunci acak menampilkan kondisi kosong informatif; klik `×` mengembalikan data. |

* **Kriteria Lulus**: Pencarian produk dan nota pada tabel riwayat mutasi stok akurat.

#### `BBT-17` — Filter Berdasarkan Segmen Klaster FSN (`KF-08`)
* **Tahap Eksekusi**: Tahap 5 (dataset 2024 termuat)
* **Modul / Endpoint**: `/stok-barang` · `GET /api/clustering/stock?klaster=`
* **Prasyarat**: *Staff* berada di halaman `/stok-barang` dengan filter awal `Semua Segmen`.
* **Data Uji**: Uji bergantian `Fast-Moving`, `Slow-Moving`, dan `Non-Moving`.
* **Langkah Pengujian**:
  1. Ubah dropdown **`Segmen`** ke **`Fast-Moving`**.
  2. Periksa *scatter plot* `Sebaran Klaster (K-Means)`, tabel `Data Transaksi Stok`, dan buka modal **`Detail Klaster →`**.
  3. Ulangi langkah untuk **`Slow-Moving`** dan **`Non-Moving`**.
  4. Klik **`Reset`** untuk kembali ke `Semua Segmen`.
* **Hasil yang Diharapkan**:
  * *Scatter plot* hanya menampilkan titik-titik dari segmen terpilih (Teal ● untuk `Fast-Moving`, Amber ▲ untuk `Slow-Moving`, Violet ■ untuk `Non-Moving`).
  * Tabel `Data Transaksi Stok` hanya menampilkan mutasi milik produk dalam segmen terpilih.
  * Di dalam modal `Detail Segmentasi Stok`, kolom `SEGMEN` disembunyikan otomatis saat 1 segmen tunggal aktif, dan seluruh item yang tampil berasal dari segmen terpilih.
* **Kriteria Lulus**: Visualisasi, modal detail, dan tabel riwayat stok konsisten hanya menampilkan item pada segmen FSN terpilih.

---

### Kelompok E — Pemrosesan ETL, Kinerja, dan Validitas Klaster (Tabel 3.15)

#### `BBT-18` — Pemrosesan Tujuh Kode Transaksi Valid (`KF-04`)
* **Tahap Eksekusi**: Tahap 3 (setelah *commit* `dataset.pdf` atau `sample_7codes_void_neg.pdf`)
* **Modul / Endpoint**: `services/etl/data_enrichment.py`, `services/etl/warehouse_loader.py` · `POST /api/upload/commit` · `/stok-barang`
* **Prasyarat**: Dataset telah berhasil di-*commit* ke PostgreSQL.
* **Data Uji**: `database/src/dataset.pdf` (memuat seluruh 7 kode transaksi: `OPN`, `SALDO`, `SALE`, `TRF+`, `TRF-`, `ADJ+`, `ADJ-`).
* **Langkah Pengujian**:
  1. Jalankan kueri audit pada PostgreSQL:
     ```sql
     SELECT d."KodeTransaksi", COUNT(*) AS jumlah_baris
     FROM "Fact_Stok" fs
     JOIN "Dim_Transaksi_Stok" d ON fs."IDJenisTransaksi" = d."IDJenisTransaksi"
     GROUP BY d."KodeTransaksi"
     ORDER BY d."KodeTransaksi";

     SELECT COUNT(*) AS jumlah_sale_non_void FROM "Fact_Penjualan" WHERE "Void" = FALSE;
     SELECT "Pesan" FROM "log_unggah_dokumen" ORDER BY "IDLog" DESC LIMIT 1;
     ```
  2. Periksa tabel `Data Transaksi Stok` di `/stok-barang` (kolom `KATEGORI TRANSAKSI` dan `STOK AWAL` untuk kode `OPN` menampilkan `—`).
* **Hasil yang Diharapkan**:
  * `Fact_Stok` memuat 5 kode mutasi stok (`OPN`, `TRF+`, `TRF-`, `ADJ+`, `ADJ-`) dan **0 baris berkode `SALDO`**.
  * `Fact_Penjualan` memuat baris transaksi `SALE` dengan kalkulasi `TotalHargaJual` dan `LabaKotor` (termasuk normalisasi harga bundel tercatat pada `log_unggah_dokumen."Pesan"`).
  * Baris `SALDO` hanya digunakan untuk rekonsiliasi QTY akhir (ringkasan rekonsiliasi tercatat pada output *commit* / log).
  * Pada UI `/stok-barang`, baris `OPN` menampilkan `—` pada kolom `STOK AWAL`, serta tidak ada lencana `SALDO`.
* **Kriteria Lulus**: Ketujuh kode transaksi dikenali dan diproses sesuai aturan bisnis; `SALDO` eksklusif untuk rekonsiliasi dan tidak masuk ke `Fact_Stok`.

#### `BBT-19` — Durasi Pemrosesan ETL dalam Batas Waktu (`KF-02`)
* **Tahap Eksekusi**: Tahap 3 (eksekusi *commit* penuh `dataset.pdf` dari kondisi DB kosong)
* **Modul / Endpoint**: `/tambah-data` · `POST /api/upload/commit` · `services/main_pipeline.py commit`
* **Prasyarat**: Pratinjau `database/src/dataset.pdf` (`217.036` baris) siap pada Langkah 2; *Data Warehouse* kosong.
* **Data Uji**: `database/src/dataset.pdf` (`18,35 MB`, `217.036` baris).
* **Langkah Pengujian**:
  1. Pada Langkah 2 `/tambah-data`, klik tombol **`Simpan ke Database`**.
  2. Pada dialog konfirmasi `ConfirmCommitModal`, klik tombol konfirmasi simpan untuk memulai *pipeline* ETL + *K-Means*.
  3. Catat waktu mulai hingga kartu notifikasi sukses hijau muncul, serta nilai `elapsedSeconds` yang ditampilkan pada kartu sukses dan respons JSON `POST /api/upload/commit`.
* **Hasil yang Diharapkan**:
  * `POST /api/upload/commit` mengembalikan HTTP `200` dengan `success: true`, `rowsExtracted` $\approx 217.036$ baris, dan `elapsedSeconds <= 900` ($\le 15$ menit).
  * Kartu sukses hijau menampilkan total baris tersimpan, durasi dalam detik, serta skor *Silhouette* & DBI tahun 2024.
  * Entri baru berstatus `Tersimpan` muncul di tabel **`Riwayat File Diunggah`**.
* **Kriteria Lulus**: Seluruh proses ekstraksi, ETL, pemuatan DW, dan pemicu *K-Means* dataset aktual selesai dalam waktu $\le 15$ menit ($\le 900$ detik).

#### `BBT-20` — Kecepatan Respons Kueri OLAP (`KNF-01`)
* **Tahap Eksekusi**: Tahap 5 (dataset penuh `217.036` baris termuat)
* **Modul / Endpoint**: `GET /api/dashboard/summary`, `GET /api/olap/sales`, `GET /api/clustering/stock`
* **Prasyarat**: Server lokal berjalan; dataset 2024 penuh telah termuat; *Staff* terautentikasi.
* **Sub-Kasus Pengujian (*Edge Cases*)**:

| Sub-ID | Endpoint & Skenario Kueri | Ambang Batas | Hasil yang Diharapkan |
| :---: | :--- | :---: | :--- |
| **`BBT-20a`** | `GET /api/dashboard/summary?tahun=2024&bulan=12` | $< 5.000$ ms | HTTP `200`, `hasData: true`, waktu respons $< 5$ detik. |
| **`BBT-20b`** | `GET /api/olap/sales?tahun=2024&bulan=0` (*Roll-up* 1 tahun penuh) | $< 5.000$ ms | HTTP `200`, `hasData: true`, waktu respons $< 5$ detik. |
| **`BBT-20c`** | `GET /api/olap/sales?tahun=2024&bulan=12&kategori=Pangan,Beras&search=BERAS` (*Dice* + *search*) | $< 5.000$ ms | HTTP `200`, waktu respons $< 5$ detik. |
| **`BBT-20d`** | `GET /api/clustering/stock?tahun=2024&bulan=0` (segmentasi + riwayat mutasi) | $< 5.000$ ms | HTTP `200`, `hasData: true`, waktu respons $< 5$ detik. |

* **Langkah Pengujian**: Jalankan `run_bbt_checks.py` (atau ukur kolom `Time` pada tab `Network` Browser DevTools untuk setiap pemanggilan endpoint di atas).
* **Kriteria Lulus**: Seluruh kueri analitik OLAP dan segmentasi merespons dalam waktu $< 5$ detik ($< 5.000$ ms).

#### `BBT-21` — Pembentukan 3 Klaster *K-Means* dan Metrik Evaluasi (`KF-08`)
* **Tahap Eksekusi**: Tahap 3 / Tahap 5 (setelah *commit* `dataset.pdf`)
* **Modul / Endpoint**: `services/clustering/kmeans_model.py`, `services/clustering/cluster_evaluator.py`, `GET /api/clustering/stock`, tabel `segmentasi_stok` & `evaluasi_klaster`
* **Prasyarat**: *Pipeline* ETL dan *auto-trigger* *K-Means* untuk dataset 2024 telah selesai.
* **Data Uji**: Hasil segmentasi tahun `2024` pada PostgreSQL dan `/stok-barang`.
* **Langkah Pengujian**:
  1. Periksa kartu **`Kualitas Model Klaster (untuk analis)`** pada `/stok-barang`.
  2. Jalankan kueri verifikasi di PostgreSQL:
     ```sql
     SELECT "Tahun", "TotalItemAktif", "JumlahFastMoving", "JumlahSlowMoving",
            "JumlahNonMoving", "SilhouetteScore", "DaviesBouldinIndex", "NInit", "IsValid"
     FROM "evaluasi_klaster"
     WHERE "Tahun" = 2024;

     SELECT "Klaster", COUNT(*) AS total_item
     FROM "segmentasi_stok"
     WHERE "Tahun" = 2024
     GROUP BY "Klaster"
     ORDER BY "Klaster";

     -- Pastikan tidak ada item StatusDihapus = TRUE yang masuk segmentasi_stok
     SELECT COUNT(*) AS item_terhapus_di_klaster
     FROM "segmentasi_stok" s
     JOIN "Dim_Produk" p ON s."IDProduk" = p."IDProduk"
     WHERE p."StatusDihapus" = TRUE;
     ```
* **Hasil yang Diharapkan**:
  * Terbentuk tepat **3 klaster unik**: `Fast-Moving`, `Slow-Moving`, dan `Non-Moving` (masing-masing berjumlah $> 0$).
  * `TotalItemAktif = JumlahFastMoving + JumlahSlowMoving + JumlahNonMoving`.
  * `SilhouetteScore >= 0.5000` (`IsValid = TRUE`) dan `DaviesBouldinIndex` bernilai rendah mendekati `0` (kalibrasi dataset aktual 2024: *Silhouette* $\approx 0{,}5377$, DBI $\approx 0{,}7636$).
  * `item_terhapus_di_klaster = 0` (`4.813` item terhapus dikecualikan dari klasterisasi).
* **Kriteria Lulus**: Tepat 3 klaster FSN terbentuk, item terhapus dikecualikan, *Silhouette Coefficient* $\ge 0{,}50$, dan DBI tersimpan serta tampil konsisten pada UI.

---

## 6. Tabel Rekapitulasi Laporan Pengujian Black Box (Format Bab IV Skripsi)

> **Catatan Pelaporan**: Tabel di bawah menggunakan kode ketat **`BBT-01` s.d. `BBT-21`** tanpa sufiks huruf. Pengisian status **`Lulus`** mensyaratkan kasus utama dan seluruh sub-kasus *edge case* (jika ada pada Bagian 5) dinyatakan berhasil.

| ID | Kode Kebutuhan | Skenario Pengujian | Keluaran yang Diharapkan | Hasil Aktual | Status |
| :---: | :---: | :--- | :--- | :--- | :---: |
| **BBT-01** | `KF-06` | *Login* dengan kredensial valid | Mengarahkan ke Beranda (`/`), mengaktifkan sesi *Staff* (`HttpOnly`), dan menampilkan profil `Staff KSU SIDI Mart`. | *(isi saat eksekusi)* | *(Lulus / Gagal)* |
| **BBT-02** | `KF-06` | *Login* dengan kredensial tidak valid | Menampilkan alert merah `"Kredensial tidak valid..."` (API `401`), tetap di `/login`, dan menolak akses tanpa sesi. | *(isi saat eksekusi)* | *(Lulus / Gagal)* |
| **BBT-03** | `KNF-02` | Kedaluwarsa sesi otomatis (> 30 menit tidak aktif) | Mengakhiri sesi otomatis dan mengarahkan ke `/login?expired=1` dengan notifikasi `"Sesi telah berakhir..."`. | *(isi saat eksekusi)* | *(Lulus / Gagal)* |
| **BBT-04** | `KF-01` | Unggah berkas PDF berformat valid (7 kolom lengkap) | Menampilkan pratinjau data terekstrak 7 kolom pada Langkah 2 dan mengaktifkan tombol `"Simpan ke Database"`. | *(isi saat eksekusi)* | *(Lulus / Gagal)* |
| **BBT-05** | `KF-01`, `KF-03` | Unggah berkas dengan struktur kolom tidak sesuai | Menolak berkas (`400`) dan menampilkan notifikasi deskriptif daftar kolom wajib yang hilang. | *(isi saat eksekusi)* | *(Lulus / Gagal)* |
| **BBT-06** | `KF-02`, `KF-05` | Unggah berkas yang mengandung transaksi *void* | Mendeteksi dan menandai ketiga baris *void* dengan sorotan kuning, coretan (*strikethrough*), dan lencana `Void`. | *(isi saat eksekusi)* | *(Lulus / Gagal)* |
| **BBT-07** | `KF-01`, `KF-03` | Unggah berkas duplikat (deduplikasi) | Mendeteksi duplikasi `SHA-256`, menampilkan peringatan dengan tombol `"Lewati"`, menonaktifkan simpan, dan mencegah duplikasi di DW. | *(isi saat eksekusi)* | *(Lulus / Gagal)* |
| **BBT-08** | `KF-01`, `KF-03` | Unggah berkas non-PDF (`.xlsx`, `.csv`, `.docx`) | Menolak berkas (ekstensi & *magic bytes* `%PDF-`) dan menampilkan `"Format file tidak didukung. Gunakan file PDF"`. | *(isi saat eksekusi)* | *(Lulus / Gagal)* |
| **BBT-09** | `KF-07` | Tampilan *dashboard* penjualan saat data tersedia | Menampilkan `5 Barang Terlaris`, `5 Barang Tidak Laku`, `5 Barang Laba Tertinggi`, *insight*, tren bulanan, dan tren 5 kategori (3 bulan). | *(isi saat eksekusi)* | *(Lulus / Gagal)* |
| **BBT-10** | `KF-07` | Tampilan kondisi kosong sebelum data diunggah | Menampilkan pesan data kosong informatif dan tombol `"Buka Menu Tambah Data"` menuju `/tambah-data`. | *(isi saat eksekusi)* | *(Lulus / Gagal)* |
| **BBT-11** | `KF-07` | Filter penjualan berdasarkan bulan, tahun, dan kategori | Memperbarui seluruh kartu peringkat, *insight*, grafik, dan tabel transaksi sesuai filter OLAP aktif. | *(isi saat eksekusi)* | *(Lulus / Gagal)* |
| **BBT-12** | `KF-07` | Pencarian produk pada tabel transaksi penjualan | Tabel hanya menampilkan transaksi penjualan yang memuat kata kunci nama produk atau nomor nota. | *(isi saat eksekusi)* | *(Lulus / Gagal)* |
| **BBT-13** | `KF-08` | Tampilan hasil segmentasi klaster | Menampilkan kartu *Silhouette* & DBI (4 desimal), 3 kartu FSN, *insight*, *scatter plot* (+ modal detail), dan *heatmap* sentroid. | *(isi saat eksekusi)* | *(Lulus / Gagal)* |
| **BBT-14** | `KF-05` | Tampilan indikator peringatan stok negatif (`QTY < 0`) | *Banner* peringatan merah tampil di Beranda (`Lihat Detail`) dan sorotan merah muda + lencana `"Stok negatif"` tampil di tabel stok. | *(isi saat eksekusi)* | *(Lulus / Gagal)* |
| **BBT-15** | `KF-08` | Filter riwayat stok berdasarkan bulan, tahun, dan kategori | Memperbarui tampilan tabel `Data Transaksi Stok` sesuai periode dan kategori terpilih. | *(isi saat eksekusi)* | *(Lulus / Gagal)* |
| **BBT-16** | `KF-08` | Pencarian produk pada tabel riwayat stok | Tabel hanya menampilkan riwayat mutasi stok untuk nama produk atau nomor nota yang cocok dengan kata kunci. | *(isi saat eksekusi)* | *(Lulus / Gagal)* |
| **BBT-17** | `KF-08` | Filter berdasarkan segmen klaster FSN | Visualisasi, modal detail, dan tabel hanya menampilkan item dalam segmen terpilih (*Fast/Slow/Non-Moving*). | *(isi saat eksekusi)* | *(Lulus / Gagal)* |
| **BBT-18** | `KF-04` | Pemrosesan tujuh kode transaksi valid | Mengenali dan mengalkulasi 7 kode transaksi, dengan `SALDO` tidak dimuat ke `Fact_Stok` dan hanya untuk rekonsiliasi. | *(isi saat eksekusi)* | *(Lulus / Gagal)* |
| **BBT-19** | `KF-02` | Durasi pemrosesan ETL dalam batas waktu | Seluruh tahapan ETL dataset aktual (`217.036` baris) selesai dalam waktu $\le 15$ menit ($\le 900$ detik). | *(isi saat eksekusi)* | *(Lulus / Gagal)* |
| **BBT-20** | `KNF-01` | Kecepatan respons kueri OLAP | Seluruh kueri analitik OLAP merespons dalam waktu $< 5$ detik ($< 5.000$ ms). | *(isi saat eksekusi)* | *(Lulus / Gagal)* |
| **BBT-21** | `KF-08` | Pembentukan 3 klaster *K-Means* dan metrik evaluasi | Menghasilkan tepat 3 klaster FSN (`StatusDihapus = FALSE`) beserta *Silhouette Coefficient* ($\ge 0{,}50$) dan DBI. | *(isi saat eksekusi)* | *(Lulus / Gagal)* |
