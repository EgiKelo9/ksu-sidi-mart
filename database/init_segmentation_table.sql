-- =============================================================================
-- Skrip DDL: Inisialisasi Tabel Segmentasi Stok, Evaluasi Klaster & Log Unggahan
-- Basis Data: PostgreSQL (db_ksu_sidi_mart_dw)
-- =============================================================================

-- 1. Tabel Analitik: segmentasi_stok
-- Granularitas: Satu produk per tahun kalender (5 fitur sesuai Tabel 3.8 Skripsi)
CREATE TABLE IF NOT EXISTS "segmentasi_stok" (
    "IDSegmentasi" SERIAL PRIMARY KEY,
    "IDProduk" INT NOT NULL REFERENCES "Dim_Produk"("IDProduk"),
    "Tahun" INT NOT NULL,
    "StokBuka" INT NOT NULL DEFAULT 0,
    "StokMasuk" INT NOT NULL DEFAULT 0,
    "StokKeluar" INT NOT NULL DEFAULT 0,
    "StokTutup" INT NOT NULL DEFAULT 0,
    "StockoutDays" INT NOT NULL DEFAULT 0,
    "Klaster" VARCHAR(50) CHECK ("Klaster" IN ('Fast-Moving', 'Slow-Moving', 'Non-Moving')),
    "UpdatedAt" TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "uq_produk_tahun" UNIQUE ("IDProduk", "Tahun")
);

-- 2. Tabel Metrik Evaluasi & Sentroid K-Means: evaluasi_klaster
CREATE TABLE IF NOT EXISTS "evaluasi_klaster" (
    "IDEvaluasi" SERIAL PRIMARY KEY,
    "Tahun" INT NOT NULL UNIQUE,
    "TotalItemAktif" INT NOT NULL DEFAULT 0,
    "JumlahFastMoving" INT NOT NULL DEFAULT 0,
    "JumlahSlowMoving" INT NOT NULL DEFAULT 0,
    "JumlahNonMoving" INT NOT NULL DEFAULT 0,
    "SilhouetteScore" NUMERIC(6, 4),
    "DaviesBouldinIndex" NUMERIC(8, 4),
    "Wcss" NUMERIC(18, 6),
    "NInit" INT NOT NULL DEFAULT 10,
    "IsValid" BOOLEAN NOT NULL DEFAULT FALSE,
    "SentroidNormalized" JSONB NOT NULL DEFAULT '[]'::jsonb,
    "SentroidOriginal" JSONB NOT NULL DEFAULT '[]'::jsonb,
    "EvaluatedAt" TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 3. Tabel Operasional: log_unggah_dokumen
CREATE TABLE IF NOT EXISTS "log_unggah_dokumen" (
    "IDLog" SERIAL PRIMARY KEY,
    "NamaFile" VARCHAR(255) NOT NULL,
    "FileHash" VARCHAR(64) NOT NULL UNIQUE,
    "UkuranBytes" BIGINT NOT NULL,
    "JumlahBaris" INT NOT NULL DEFAULT 0,
    "CakupanKategori" VARCHAR(150) NOT NULL DEFAULT '13 Kategori',
    "TanggalUnggah" TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "Status" VARCHAR(50) NOT NULL DEFAULT 'Success',
    "Pesan" TEXT
);
