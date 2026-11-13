-- =============================================================================
-- Skrip DDL: Inisialisasi Tabel Segmentasi Stok & Log Unggahan Dokumen
-- Basis Data: PostgreSQL (db_ksu_sidi_mart_dw)
-- =============================================================================

-- 1. Tabel Analitik: segmentasi_stok
-- Granularitas: Satu produk per tahun kalender (One item per year)
CREATE TABLE IF NOT EXISTS "segmentasi_stok" (
    "IDSegmentasi" SERIAL PRIMARY KEY,
    "IDProduk" INT NOT NULL REFERENCES "Dim_Produk"("IDProduk"),
    "Tahun" INT NOT NULL,
    "StokBuka" INT NOT NULL DEFAULT 0,
    "StokMasuk" INT NOT NULL DEFAULT 0,
    "StokKeluar" INT NOT NULL DEFAULT 0,
    "StokPenyesuaian" INT NOT NULL DEFAULT 0,
    "StokTutup" INT NOT NULL DEFAULT 0,
    "StockoutDays" INT NOT NULL DEFAULT 0,
    "Klaster" VARCHAR(50) CHECK ("Klaster" IN ('Fast-Moving', 'Slow-Moving', 'Non-Moving')),
    "UpdatedAt" TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "uq_produk_tahun" UNIQUE ("IDProduk", "Tahun")
);

-- 2. Tabel Operasional: log_unggah_dokumen
CREATE TABLE IF NOT EXISTS "log_unggah_dokumen" (
    "IDLog" SERIAL PRIMARY KEY,
    "NamaFile" VARCHAR(255) NOT NULL,
    "FileHash" VARCHAR(64) NOT NULL UNIQUE,
    "UkuranBytes" BIGINT NOT NULL,
    "JumlahBaris" INT NOT NULL DEFAULT 0,
    "TanggalUnggah" TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "Status" VARCHAR(50) NOT NULL DEFAULT 'Success',
    "Pesan" TEXT
);
