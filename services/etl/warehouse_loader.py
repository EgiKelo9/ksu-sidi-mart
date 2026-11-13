import math
import logging
import pandas as pd
from typing import Dict, Any
from datetime import datetime
from services.config.db_connection import get_psycopg2_connection

logger = logging.getLogger(__name__)

INDONESIA_MONTHS = {
    1: "Januari",
    2: "Februari",
    3: "Maret",
    4: "April",
    5: "Mei",
    6: "Juni",
    7: "Juli",
    8: "Agustus",
    9: "September",
    10: "Oktober",
    11: "November",
    12: "Desember"
}


def safe_int(val, default: int = 0) -> int:
    """Konversi nilai ke int dengan aman — NaN/None fallback ke default."""
    if val is None or pd.isna(val):
        return default
    try:
        f = float(val)
        return default if math.isnan(f) else int(round(f))
    except (ValueError, TypeError):
        return default


def safe_float(val, default: float = 0.0) -> float:
    """Konversi nilai ke float dengan aman — NaN/None fallback ke default."""
    if val is None or pd.isna(val):
        return default
    try:
        f = float(val)
        return default if math.isnan(f) else f
    except (ValueError, TypeError):
        return default

def load_to_data_warehouse(df: pd.DataFrame, file_metadata: Dict[str, Any]) -> Dict[str, Any]:
    """Melakukan pemuatan data (bulk insert) ke dalam tabel Dimensi dan Fakta Galaxy Schema PostgreSQL."""
    if df.empty:
        return {
            "success": False,
            "error": "DataFrame kosong, tidak ada data untuk dimuat."
        }

    df = df.copy()

    try:
        with get_psycopg2_connection() as conn:
            with conn.cursor() as cur:
                # Catat log unggahan dokumen untuk mencegah duplikasi
                cur.execute(
                    """
                    INSERT INTO "log_unggah_dokumen" ("NamaFile", "FileHash", "UkuranBytes", "JumlahBaris", "Status")
                    VALUES (%s, %s, %s, %s, %s)
                    ON CONFLICT ("FileHash") DO NOTHING;
                    """,
                    (
                        file_metadata.get("filename", "unknown.pdf"),
                        file_metadata.get("file_hash", ""),
                        file_metadata.get("size_bytes", 0),
                        len(df),
                        "Success"
                    )
                )

                # Inisialisasi / Update Dim_Waktu
                df["dt_parsed"] = pd.to_datetime(df["TANGGAL"], format="%d-%m-%Y", errors="coerce")
                valid_dates_df = df.dropna(subset=["dt_parsed"])

                unique_dates = valid_dates_df["dt_parsed"].drop_duplicates()
                date_records = []
                for dt in unique_dates:
                    d_val = dt.date()
                    date_records.append((
                        d_val,
                        d_val.day,
                        d_val.month,
                        INDONESIA_MONTHS.get(d_val.month, f"Bulan-{d_val.month}"),
                        (d_val.month - 1) // 3 + 1,
                        d_val.year
                    ))

                if date_records:
                    cur.executemany(
                        """
                        INSERT INTO "Dim_Waktu" ("Tanggal", "Hari", "Bulan", "NamaBulan", "Kuartal", "Tahun")
                        VALUES (%s, %s, %s, %s, %s, %s)
                        ON CONFLICT ("Tanggal") DO NOTHING;
                        """,
                        date_records
                    )

                # Ambil pemetaan Tanggal -> IDWaktu
                cur.execute('SELECT "Tanggal", "IDWaktu" FROM "Dim_Waktu";')
                time_map = {row[0]: row[1] for row in cur.fetchall()}

                # Inisialisasi / Update Dim_Produk
                item_col = "KODE_ITEM" if "KODE_ITEM" in df.columns else "KodeProduk"
                prod_df = df.drop_duplicates(subset=[item_col])

                prod_records = []
                for _, r in prod_df.iterrows():
                    code_p = str(r[item_col]).strip()
                    name_p = r.get("NAMA_PRODUK") or None
                    cat_p = r.get("KategoriNormalized") or r.get("KATEGORI") or None
                    unit_p = r.get("SATUAN") or None
                    is_del = bool(r.get("StatusDihapus", False))

                    prod_records.append((code_p, name_p, cat_p, unit_p, is_del))

                for p_rec in prod_records:
                    cur.execute(
                        """
                        INSERT INTO "Dim_Produk" ("KodeProduk", "NamaProduk", "Kategori", "Satuan", "StatusDihapus")
                        VALUES (%s, %s, %s, %s, %s)
                        ON CONFLICT DO NOTHING;
                        """,
                        p_rec
                    )

                # Ambil pemetaan KodeProduk -> IDProduk
                cur.execute('SELECT "KodeProduk", "IDProduk" FROM "Dim_Produk";')
                prod_map = {row[0]: row[1] for row in cur.fetchall()}

                # Ambil pemetaan KodeTransaksi -> IDJenisTransaksi
                cur.execute('SELECT "KodeTransaksi", "IDJenisTransaksi" FROM "Dim_Transaksi_Stok";')
                tx_type_map = {row[0]: row[1] for row in cur.fetchall()}

                # Load Fact_Penjualan
                sale_df = df[df["KODE"].astype(str).str.strip().str.upper() == "SALE"]
                sale_records = []

                for _, r in sale_df.iterrows():
                    dt_val = r["dt_parsed"].date() if pd.notnull(r["dt_parsed"]) else None
                    id_time = time_map.get(dt_val)
                    id_prod = prod_map.get(str(r[item_col]).strip())

                    if id_time and id_prod:
                        sale_records.append((
                            id_time,
                            id_prod,
                            str(r.get("REF#", "")).strip(),
                            safe_int(r.get("KELUAR_NUM")),
                            safe_float(r.get("HARGA_NUM")),
                            safe_float(r.get("HargaBeliSatuan")),
                            safe_float(r.get("TotalHargaJual")),
                            safe_float(r.get("LabaKotor")),
                            safe_int(r.get("QTY_NUM")),
                            bool(r.get("Void", False))
                        ))

                if sale_records:
                    cur.executemany(
                        """
                        INSERT INTO "Fact_Penjualan" (
                            "IDWaktu", "IDProduk", "NoReferensi", "JumlahTerjual",
                            "HargaJualSatuan", "HargaBeliSatuan", "TotalHargaJual",
                            "LabaKotor", "SaldoAkhir", "Void"
                        )
                        VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s);
                        """,
                        sale_records
                    )

                # Load Fact_Stok
                stock_tx_codes = {"OPN", "TRF+", "TRF-", "ADJ+", "ADJ-"}
                stok_df = df[df["KODE"].astype(str).str.strip().str.upper().isin(stock_tx_codes)]
                stok_records = []

                for _, r in stok_df.iterrows():
                    dt_val = r["dt_parsed"].date() if pd.notnull(r["dt_parsed"]) else None
                    id_time = time_map.get(dt_val)
                    id_prod = prod_map.get(str(r[item_col]).strip())
                    id_tx_type = tx_type_map.get(str(r.get("KODE", "")).strip().upper())

                    code_val = str(r.get("KODE", "")).strip().upper()
                    sum_val = safe_int(r.get("MASUK_NUM")) if code_val in ("OPN", "TRF+", "ADJ+") else safe_int(r.get("KELUAR_NUM"))

                    if id_time and id_prod and id_tx_type:
                        stok_records.append((
                            id_time,
                            id_prod,
                            id_tx_type,
                            str(r.get("REF#", "")).strip(),
                            sum_val,
                            safe_float(r.get("HARGA_NUM")),
                            safe_int(r.get("QTY_NUM")),
                            bool(r.get("Void", False))
                        ))

                if stok_records:
                    cur.executemany(
                        """
                        INSERT INTO "Fact_Stok" (
                            "IDWaktu", "IDProduk", "IDJenisTransaksi", "NoReferensi",
                            "Jumlah", "HargaModalSatuan", "QtyBerjalan", "Void"
                        )
                        VALUES (%s, %s, %s, %s, %s, %s, %s, %s);
                        """,
                        stok_records
                    )

            conn.commit()

        logger.info(f"Berhasil memuat {len(df)} baris ke Data Warehouse.")
        return {
            "success": True,
            "rows_extracted": len(df),
            "sale_rows_loaded": len(sale_records),
            "stock_rows_loaded": len(stok_records),
            "message": "Data berhasil ditransformasi dan dimuat ke Galaxy Schema PostgreSQL."
        }

    except Exception as e:
        logger.error(f"Gagal memuat data ke Data Warehouse: {str(e)}")
        return {
            "success": False,
            "error": str(e)
        }
