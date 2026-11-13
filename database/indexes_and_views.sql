-- =============================================================================
-- Skrip DDL: Indeks dan Materialized Views untuk Optimasi Performa OLAP
-- Basis Data: PostgreSQL (db_ksu_sidi_mart_dw)
-- =============================================================================

-- 1. Indeks pada Conformed Dimensions & Foreign Keys
CREATE INDEX IF NOT EXISTS "idx_dim_produk_kode" ON "Dim_Produk"("KodeProduk");
CREATE INDEX IF NOT EXISTS "idx_dim_produk_kategori" ON "Dim_Produk"("Kategori");
CREATE INDEX IF NOT EXISTS "idx_dim_produk_status_hapus" ON "Dim_Produk"("StatusDihapus");
CREATE INDEX IF NOT EXISTS "idx_dim_waktu_periode" ON "Dim_Waktu"("Tahun", "Bulan", "Tanggal");

-- 2. Indeks pada Fact Tables (Galaxy Schema)
CREATE INDEX IF NOT EXISTS "idx_fact_penjualan_fk" ON "Fact_Penjualan"("IDWaktu", "IDProduk");
CREATE INDEX IF NOT EXISTS "idx_fact_penjualan_void" ON "Fact_Penjualan"("Void");
CREATE INDEX IF NOT EXISTS "idx_fact_penjualan_ref" ON "Fact_Penjualan"("NoReferensi");

CREATE INDEX IF NOT EXISTS "idx_fact_stok_fk" ON "Fact_Stok"("IDWaktu", "IDProduk", "IDJenisTransaksi");
CREATE INDEX IF NOT EXISTS "idx_fact_stok_void" ON "Fact_Stok"("Void");
CREATE INDEX IF NOT EXISTS "idx_fact_stok_qty_negatif" ON "Fact_Stok"("QtyBerjalan") WHERE "QtyBerjalan" < 0;

-- 3. Indeks pada Analytical Table (K-Means Clustering)
CREATE INDEX IF NOT EXISTS "idx_segmentasi_klaster" ON "segmentasi_stok"("Klaster");
CREATE INDEX IF NOT EXISTS "idx_segmentasi_tahun" ON "segmentasi_stok"("Tahun");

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

-- 5. View Analitik: Pemantauan Stok Negatif Terkini (Alert Banner KF-07)
CREATE OR REPLACE VIEW "vw_stok_negatif_terkini" AS
WITH SaldoTerakhir AS (
    SELECT 
        s."IDProduk",
        s."QtyBerjalan",
        s."IDStok",
        ROW_NUMBER() OVER (PARTITION BY s."IDProduk" ORDER BY s."IDStok" DESC) as rn
    FROM "Fact_Stok" s
    WHERE s."Void" = FALSE
)
SELECT 
    p."IDProduk",
    p."KodeProduk",
    p."NamaProduk",
    p."Kategori",
    st."QtyBerjalan" AS "SaldoTerkini"
FROM SaldoTerakhir st
JOIN "Dim_Produk" p ON st."IDProduk" = p."IDProduk"
WHERE st.rn = 1 AND st."QtyBerjalan" < 0;
