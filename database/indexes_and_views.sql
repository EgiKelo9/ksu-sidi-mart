-- =============================================================================
-- Skrip DDL: Indeks Performa OLAP dan Views Analitik Lintas Tabel Fakta
-- Basis Data: PostgreSQL (db_ksu_sidi_mart_dw)
-- =============================================================================

-- 1. Indeks pada Conformed Dimensions
CREATE INDEX IF NOT EXISTS "idx_dim_produk_kode"
    ON "Dim_Produk"("KodeProduk");

CREATE INDEX IF NOT EXISTS "idx_dim_produk_kategori"
    ON "Dim_Produk"("Kategori");

CREATE INDEX IF NOT EXISTS "idx_dim_produk_aktif_status_kat"
    ON "Dim_Produk"("Aktif", "StatusDihapus", "Kategori");

CREATE INDEX IF NOT EXISTS "idx_dim_waktu_periode"
    ON "Dim_Waktu"("Tahun", "Bulan", "Tanggal");

-- 2. Indeks pada Fact Tables (Galaxy Schema)
CREATE INDEX IF NOT EXISTS "idx_fact_penjualan_fk"
    ON "Fact_Penjualan"("IDWaktu", "IDProduk");

CREATE INDEX IF NOT EXISTS "idx_fact_penjualan_valid_fk"
    ON "Fact_Penjualan"("IDWaktu", "IDProduk")
    WHERE "Void" = FALSE;

CREATE INDEX IF NOT EXISTS "idx_fact_penjualan_void"
    ON "Fact_Penjualan"("Void");

CREATE INDEX IF NOT EXISTS "idx_fact_penjualan_ref"
    ON "Fact_Penjualan"("NoReferensi");

CREATE INDEX IF NOT EXISTS "idx_fact_penjualan_saldo_negatif"
    ON "Fact_Penjualan"("SaldoAkhir")
    WHERE "SaldoAkhir" < 0 AND "Void" = FALSE;

CREATE INDEX IF NOT EXISTS "idx_fact_stok_fk"
    ON "Fact_Stok"("IDWaktu", "IDProduk", "IDJenisTransaksi");

CREATE INDEX IF NOT EXISTS "idx_fact_stok_valid_prod_waktu"
    ON "Fact_Stok"("IDProduk", "IDWaktu")
    WHERE "Void" = FALSE;

CREATE INDEX IF NOT EXISTS "idx_fact_stok_void"
    ON "Fact_Stok"("Void");

CREATE INDEX IF NOT EXISTS "idx_fact_stok_qty_negatif"
    ON "Fact_Stok"("QtyBerjalan")
    WHERE "QtyBerjalan" < 0 AND "Void" = FALSE;

-- 3. Indeks pada Analytical Table (K-Means Clustering)
CREATE INDEX IF NOT EXISTS "idx_segmentasi_tahun_klaster"
    ON "segmentasi_stok"("Tahun", "Klaster");

-- 4. View Analitik: Ringkasan Penjualan Bulanan per Kategori (OLAP Slice & Dice)
CREATE OR REPLACE VIEW "vw_ringkasan_penjualan_kategori" AS
SELECT
    w."Tahun",
    w."Bulan",
    w."NamaBulan",
    p."Kategori",
    COUNT(f."IDPenjualan") AS "TotalTransaksi",
    SUM(f."JumlahTerjual") AS "TotalQtyTerjual",
    SUM(f."TotalHargaJual") AS "TotalPendapatan",
    SUM(f."LabaKotor") AS "TotalLabaKotor"
FROM "Fact_Penjualan" f
JOIN "Dim_Waktu" w ON f."IDWaktu" = w."IDWaktu"
JOIN "Dim_Produk" p ON f."IDProduk" = p."IDProduk"
WHERE f."Void" = FALSE AND p."StatusDihapus" = FALSE
GROUP BY w."Tahun", w."Bulan", w."NamaBulan", p."Kategori";

-- 5. View Analitik: Riwayat Mutasi Stok Gabungan (Fact_Stok + Fact_Penjualan)
CREATE OR REPLACE VIEW "vw_riwayat_mutasi_stok" AS
SELECT
    ('STK-' || s."IDStok"::TEXT) AS "IDMutasi",
    s."IDStok" AS "UrutanInternal",
    s."NoUrut",
    w."IDWaktu",
    w."Tanggal",
    w."Bulan",
    w."Tahun",
    p."IDProduk",
    p."KodeProduk",
    p."NamaProduk",
    p."Kategori",
    p."StatusDihapus",
    s."NoReferensi",
    t."KodeTransaksi",
    t."JenisPergerakan",
    CASE
        WHEN t."KodeTransaksi" IN ('TRF-', 'ADJ-') THEN -ABS(s."Jumlah")
        ELSE s."Jumlah"
    END AS "Kuantitas",
    s."HargaModalSatuan" AS "HargaSatuan",
    s."QtyBerjalan" AS "SisaStok",
    s."Void"
FROM "Fact_Stok" s
JOIN "Dim_Waktu" w ON s."IDWaktu" = w."IDWaktu"
JOIN "Dim_Produk" p ON s."IDProduk" = p."IDProduk"
JOIN "Dim_Transaksi_Stok" t ON s."IDJenisTransaksi" = t."IDJenisTransaksi"

UNION ALL

SELECT
    ('SLS-' || f."IDPenjualan"::TEXT) AS "IDMutasi",
    f."IDPenjualan" AS "UrutanInternal",
    f."NoUrut",
    w."IDWaktu",
    w."Tanggal",
    w."Bulan",
    w."Tahun",
    p."IDProduk",
    p."KodeProduk",
    p."NamaProduk",
    p."Kategori",
    p."StatusDihapus",
    f."NoReferensi",
    'SALE'::VARCHAR(10) AS "KodeTransaksi",
    'Keluar'::VARCHAR(20) AS "JenisPergerakan",
    -f."JumlahTerjual" AS "Kuantitas",
    f."HargaJualSatuan" AS "HargaSatuan",
    f."SaldoAkhir" AS "SisaStok",
    f."Void"
FROM "Fact_Penjualan" f
JOIN "Dim_Waktu" w ON f."IDWaktu" = w."IDWaktu"
JOIN "Dim_Produk" p ON f."IDProduk" = p."IDProduk";

-- 6. View Analitik: Pemantauan Stok Negatif Terkini Lintas Fakta (Alert Banner KF-05)
CREATE OR REPLACE VIEW "vw_stok_negatif_terkini" AS
WITH SaldoTerakhir AS (
    SELECT
        m."IDProduk",
        m."KodeProduk",
        m."NamaProduk",
        m."Kategori",
        m."SisaStok" AS "SaldoTerkini",
        m."Tanggal" AS "TanggalTerakhir",
        ROW_NUMBER() OVER (
            PARTITION BY m."IDProduk"
            ORDER BY m."Tanggal" DESC, m."NoUrut" DESC, m."UrutanInternal" DESC
        ) AS rn
    FROM "vw_riwayat_mutasi_stok" m
    WHERE m."Void" = FALSE AND m."StatusDihapus" = FALSE
)
SELECT
    "IDProduk",
    "KodeProduk",
    "NamaProduk",
    "Kategori",
    "SaldoTerkini",
    "TanggalTerakhir"
FROM SaldoTerakhir
WHERE rn = 1 AND "SaldoTerkini" < 0;
