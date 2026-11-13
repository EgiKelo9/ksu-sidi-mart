import pandas as pd
from services.config.db_connection import get_sqlalchemy_engine


def execute_cross_fact_aggregation(year: int = 2024) -> pd.DataFrame:
    """
    Mengeksekusi cross-fact query antara Fact_Stok dan Fact_Penjualan
    melalui conformed dimensions Dim_Waktu dan Dim_Produk.
    Menghasilkan 1 baris agregasi per item per tahun.
    """
    engine = get_sqlalchemy_engine()
    
    query = f"""
    WITH MutasiStok AS (
        SELECT 
            s."IDProduk",
            SUM(CASE WHEN t."KodeTransaksi" = 'OPN' THEN s."Jumlah" ELSE 0 END) AS "StokBuka",
            SUM(CASE WHEN t."KodeTransaksi" IN ('TRF+', 'ADJ+') THEN s."Jumlah" ELSE 0 END) AS "StokMasuk",
            SUM(CASE WHEN t."KodeTransaksi" IN ('TRF-', 'ADJ-') THEN s."Jumlah" ELSE 0 END) AS "StokKeluarFisik",
            COUNT(DISTINCT CASE WHEN s."QtyBerjalan" <= 0 THEN w."Tanggal" END) AS "StockoutDays"
        FROM "Fact_Stok" s
        JOIN "Dim_Waktu" w ON s."IDWaktu" = w."IDWaktu"
        JOIN "Dim_Transaksi_Stok" t ON s."IDJenisTransaksi" = t."IDJenisTransaksi"
        WHERE w."Tahun" = {year} AND s."Void" = FALSE
        GROUP BY s."IDProduk"
    ),
    PenjualanKomersial AS (
        SELECT 
            p."IDProduk",
            SUM(p."JumlahTerjual") AS "StokKeluarPenjualan"
        FROM "Fact_Penjualan" p
        JOIN "Dim_Waktu" w ON p."IDWaktu" = w."IDWaktu"
        WHERE w."Tahun" = {year} AND p."Void" = FALSE
        GROUP BY p."IDProduk"
    )
    SELECT 
        dp."IDProduk",
        dp."KodeProduk",
        dp."NamaProduk",
        dp."Kategori",
        dp."StatusDihapus",
        COALESCE(ms."StokBuka", 0) AS "StokBuka",
        COALESCE(ms."StokMasuk", 0) AS "StokMasuk",
        (COALESCE(ms."StokKeluarFisik", 0) + COALESCE(pk."StokKeluarPenjualan", 0)) AS "StokKeluar",
        0 AS "StokPenyesuaian",
        (COALESCE(ms."StokBuka", 0) + COALESCE(ms."StokMasuk", 0) - (COALESCE(ms."StokKeluarFisik", 0) + COALESCE(pk."StokKeluarPenjualan", 0))) AS "StokTutup",
        COALESCE(ms."StockoutDays", 0) AS "StockoutDays"
    FROM "Dim_Produk" dp
    LEFT JOIN MutasiStok ms ON dp."IDProduk" = ms."IDProduk"
    LEFT JOIN PenjualanKomersial pk ON dp."IDProduk" = pk."IDProduk"
    WHERE dp."Aktif" = TRUE;
    """
    
    return pd.read_sql(query, engine)
