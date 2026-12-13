-- =============================================================================
-- Skrip DDL: Inisialisasi Galaxy Schema (Fact Constellation)
-- Basis Data: PostgreSQL (db_ksu_sidi_mart_dw)
-- Metodologi: Nine Step Kimball Methodology
-- =============================================================================

-- 1. Dimensi Terkonformasi: Dim_Waktu
CREATE TABLE IF NOT EXISTS "Dim_Waktu" (
    "IDWaktu" SERIAL PRIMARY KEY,
    "Tanggal" DATE NOT NULL UNIQUE,
    "Hari" INT NOT NULL CHECK ("Hari" BETWEEN 1 AND 31),
    "Bulan" INT NOT NULL CHECK ("Bulan" BETWEEN 1 AND 12),
    "NamaBulan" VARCHAR(20) NOT NULL,
    "Kuartal" INT NOT NULL CHECK ("Kuartal" BETWEEN 1 AND 4),
    "Tahun" INT NOT NULL
);

-- 2. Dimensi Terkonformasi: Dim_Produk (SCD Tipe 2 & Flag Master Data)
CREATE TABLE IF NOT EXISTS "Dim_Produk" (
    "IDProduk" SERIAL PRIMARY KEY,
    "KodeProduk" VARCHAR(50) NOT NULL,
    "NamaProduk" VARCHAR(255) NOT NULL DEFAULT 'Tidak Diketahui',
    "Kategori" VARCHAR(100) NOT NULL DEFAULT 'Tidak Diketahui',
    "Satuan" VARCHAR(50) NOT NULL DEFAULT 'Tidak Diketahui',
    "StatusDihapus" BOOLEAN NOT NULL DEFAULT FALSE,
    "ValidDari" DATE NOT NULL DEFAULT CURRENT_DATE,
    "ValidHingga" DATE,
    "Aktif" BOOLEAN NOT NULL DEFAULT TRUE
);

-- Pastikan hanya ada tepat 1 versi aktif (SCD Tipe 2) per KodeProduk
CREATE UNIQUE INDEX IF NOT EXISTS "uq_dim_produk_kode_aktif"
    ON "Dim_Produk"("KodeProduk")
    WHERE "Aktif" = TRUE;

-- 3. Dimensi Referensi: Dim_Transaksi_Stok (7 Kode Transaksi POS)
CREATE TABLE IF NOT EXISTS "Dim_Transaksi_Stok" (
    "IDJenisTransaksi" SERIAL PRIMARY KEY,
    "KodeTransaksi" VARCHAR(10) NOT NULL UNIQUE,
    "JenisPergerakan" VARCHAR(20) NOT NULL
        CHECK ("JenisPergerakan" IN ('Buka', 'Masuk', 'Keluar', 'Penyesuaian', 'Rekonsiliasi')),
    "DeskripsiTransaksi" TEXT
);

-- Inisialisasi 7 kode transaksi sesuai aturan bisnis POS KSU SIDI Mart
INSERT INTO "Dim_Transaksi_Stok" ("KodeTransaksi", "JenisPergerakan", "DeskripsiTransaksi")
VALUES
    ('OPN',   'Buka',         'Saldo pembuka periode (Opening Stock)'),
    ('SALDO', 'Rekonsiliasi', 'Saldo penutup periode sebagai acuan rekonsiliasi QTY akhir, bukan mutasi'),
    ('SALE',  'Keluar',       'Transaksi penjualan ritel kasir ke pelanggan'),
    ('TRF+',  'Masuk',        'Transfer stok masuk dari gudang'),
    ('TRF-',  'Keluar',       'Transfer stok keluar ke gudang lain'),
    ('ADJ+',  'Penyesuaian',  'Penyesuaian stok positif secara manual'),
    ('ADJ-',  'Penyesuaian',  'Penyesuaian stok negatif secara manual')
ON CONFLICT ("KodeTransaksi") DO UPDATE
SET "JenisPergerakan" = EXCLUDED."JenisPergerakan",
    "DeskripsiTransaksi" = EXCLUDED."DeskripsiTransaksi";

-- 4. Tabel Fakta Komersial: Fact_Penjualan
CREATE TABLE IF NOT EXISTS "Fact_Penjualan" (
    "IDPenjualan" BIGSERIAL PRIMARY KEY,
    "IDWaktu" INT NOT NULL REFERENCES "Dim_Waktu"("IDWaktu"),
    "IDProduk" INT NOT NULL REFERENCES "Dim_Produk"("IDProduk"),
    "NoReferensi" VARCHAR(100) NOT NULL,
    "NoUrut" INT NOT NULL DEFAULT 0,
    "JumlahTerjual" INT NOT NULL CHECK ("JumlahTerjual" >= 0 OR "Void" = TRUE),
    "HargaJualSatuan" NUMERIC(15, 2) NOT NULL DEFAULT 0,
    "HargaBeliSatuan" NUMERIC(15, 2) NOT NULL DEFAULT 0,
    "TotalHargaJual" NUMERIC(15, 2) NOT NULL DEFAULT 0,
    "LabaKotor" NUMERIC(15, 2) NOT NULL DEFAULT 0,
    "SaldoAkhir" INT NOT NULL,
    "Void" BOOLEAN NOT NULL DEFAULT FALSE
);

-- 5. Tabel Fakta Mutasi Persediaan Fisik: Fact_Stok
CREATE TABLE IF NOT EXISTS "Fact_Stok" (
    "IDStok" BIGSERIAL PRIMARY KEY,
    "IDWaktu" INT NOT NULL REFERENCES "Dim_Waktu"("IDWaktu"),
    "IDProduk" INT NOT NULL REFERENCES "Dim_Produk"("IDProduk"),
    "IDJenisTransaksi" INT NOT NULL REFERENCES "Dim_Transaksi_Stok"("IDJenisTransaksi"),
    "NoReferensi" VARCHAR(100) NOT NULL,
    "NoUrut" INT NOT NULL DEFAULT 0,
    "Jumlah" INT NOT NULL,
    "HargaModalSatuan" NUMERIC(15, 2) NOT NULL DEFAULT 0,
    "QtyBerjalan" INT NOT NULL,
    "Void" BOOLEAN NOT NULL DEFAULT FALSE
);
