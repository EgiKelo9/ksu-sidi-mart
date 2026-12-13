import pandas as pd
from services.config.db_connection import get_psycopg2_connection


def execute_cross_fact_aggregation(year: int = 2024) -> pd.DataFrame:
    """
    Mengeksekusi cross-fact query terparameterisasi antara Fact_Stok dan Fact_Penjualan
    melalui conformed dimensions Dim_Waktu dan Dim_Produk (serta vw_riwayat_mutasi_stok).
    Menghasilkan 1 baris per item aktif per tahun dengan tepat 5 fitur (Tabel 3.8 Skripsi):
    - StokBuka     : SUM(Jumlah) kode OPN
    - StokMasuk    : SUM(Jumlah) kode TRF+, ADJ+
    - StokKeluar   : SUM(Jumlah) kode TRF-, ADJ- + SUM(JumlahTerjual) SALE non-void
    - StokTutup    : SisaStok pada transaksi non-void terakhir dalam periode tahun berjalan
    - StockoutDays : Jumlah hari kalender dalam tahun berjalan saat posisi stok akhir hari <= 0
    """
    query = """
    WITH MutasiStok AS (
        SELECT
            s."IDProduk",
            SUM(CASE WHEN t."KodeTransaksi" = 'OPN' THEN s."Jumlah" ELSE 0 END)::INT AS "StokBuka",
            SUM(CASE WHEN t."KodeTransaksi" IN ('TRF+', 'ADJ+') THEN s."Jumlah" ELSE 0 END)::INT AS "StokMasuk",
            SUM(CASE WHEN t."KodeTransaksi" IN ('TRF-', 'ADJ-') THEN s."Jumlah" ELSE 0 END)::INT AS "StokKeluarFisik"
        FROM "Fact_Stok" s
        JOIN "Dim_Waktu" w ON s."IDWaktu" = w."IDWaktu"
        JOIN "Dim_Transaksi_Stok" t ON s."IDJenisTransaksi" = t."IDJenisTransaksi"
        WHERE w."Tahun" = %(year)s AND s."Void" = FALSE
        GROUP BY s."IDProduk"
    ),
    PenjualanKomersial AS (
        SELECT
            p."IDProduk",
            SUM(p."JumlahTerjual")::INT AS "StokKeluarPenjualan"
        FROM "Fact_Penjualan" p
        JOIN "Dim_Waktu" w ON p."IDWaktu" = w."IDWaktu"
        WHERE w."Tahun" = %(year)s AND p."Void" = FALSE
        GROUP BY p."IDProduk"
    ),
    TransaksiGabungan AS (
        SELECT
            m."IDProduk",
            m."Tanggal",
            m."SisaStok",
            ROW_NUMBER() OVER (
                PARTITION BY m."IDProduk", m."Tanggal"
                ORDER BY m."NoUrut" DESC, m."UrutanInternal" DESC
            ) AS rn_day,
            ROW_NUMBER() OVER (
                PARTITION BY m."IDProduk"
                ORDER BY m."Tanggal" DESC, m."NoUrut" DESC, m."UrutanInternal" DESC
            ) AS rn_last
        FROM "vw_riwayat_mutasi_stok" m
        WHERE m."Tahun" = %(year)s AND m."Void" = FALSE
    ),
    StokAkhirTahun AS (
        SELECT
            "IDProduk",
            "SisaStok"::INT AS "StokTutup"
        FROM TransaksiGabungan
        WHERE rn_last = 1
    ),
    PosisiHarian AS (
        SELECT
            "IDProduk",
            "Tanggal",
            "SisaStok",
            COALESCE(
                LEAD("Tanggal") OVER (PARTITION BY "IDProduk" ORDER BY "Tanggal"),
                MAKE_DATE(%(year)s + 1, 1, 1)
            ) AS "NextTanggal"
        FROM TransaksiGabungan
        WHERE rn_day = 1
    ),
    StockoutCalendar AS (
        SELECT
            "IDProduk",
            SUM(GREATEST(("NextTanggal" - "Tanggal"), 0))::INT AS "StockoutDays"
        FROM PosisiHarian
        WHERE "SisaStok" <= 0
        GROUP BY "IDProduk"
    )
    SELECT
        dp."IDProduk",
        dp."KodeProduk",
        dp."NamaProduk",
        dp."Kategori",
        dp."StatusDihapus",
        COALESCE(ms."StokBuka", 0)::INT AS "StokBuka",
        COALESCE(ms."StokMasuk", 0)::INT AS "StokMasuk",
        (COALESCE(ms."StokKeluarFisik", 0) + COALESCE(pk."StokKeluarPenjualan", 0))::INT AS "StokKeluar",
        COALESCE(sa."StokTutup", 0)::INT AS "StokTutup",
        COALESCE(sc."StockoutDays", 0)::INT AS "StockoutDays"
    FROM "Dim_Produk" dp
    LEFT JOIN MutasiStok ms ON dp."IDProduk" = ms."IDProduk"
    LEFT JOIN PenjualanKomersial pk ON dp."IDProduk" = pk."IDProduk"
    LEFT JOIN StokAkhirTahun sa ON dp."IDProduk" = sa."IDProduk"
    LEFT JOIN StockoutCalendar sc ON dp."IDProduk" = sc."IDProduk"
    WHERE dp."Aktif" = TRUE
      AND (ms."IDProduk" IS NOT NULL OR pk."IDProduk" IS NOT NULL OR sa."IDProduk" IS NOT NULL)
    ORDER BY dp."IDProduk";
    """

    with get_psycopg2_connection() as conn:
        with conn.cursor() as cur:
            cur.execute(query, {"year": int(year)})
            rows = cur.fetchall()
            columns = [desc[0] for desc in cur.description]

    return pd.DataFrame(rows, columns=columns)
