import logging
import math
from datetime import date, timedelta
from typing import Any, Dict, List, Optional

import pandas as pd
from psycopg2.extras import execute_values

from services.config.db_connection import get_psycopg2_connection
from services.etl.data_enrichment import UNKNOWN_LABEL, reconcile_saldo_rows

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
    12: "Desember",
}

STOCK_TX_CODES = {"OPN", "TRF+", "TRF-", "ADJ+", "ADJ-"}


def safe_int(val: Any, default: int = 0) -> int:
    """Konversi nilai ke int dengan aman (NaN/None fallback ke default)."""
    if val is None or pd.isna(val):
        return default
    try:
        f = float(val)
        return default if math.isnan(f) else int(round(f))
    except (ValueError, TypeError):
        return default


def safe_float(val: Any, default: float = 0.0) -> float:
    """Konversi nilai ke float dengan aman (NaN/None fallback ke default)."""
    if val is None or pd.isna(val):
        return default
    try:
        f = float(val)
        return default if math.isnan(f) else f
    except (ValueError, TypeError):
        return default


def _format_category_scope(df: pd.DataFrame) -> str:
    """Menyusun label CakupanKategori untuk kolom tabel Riwayat File Diunggah."""
    if "KategoriNormalized" not in df.columns:
        return UNKNOWN_LABEL

    active_cats = (
        df.loc[~df["StatusDihapus"].fillna(False).astype(bool), "KategoriNormalized"]
        .dropna()
        .astype(str)
        .str.strip()
    )
    unique_cats = sorted({c for c in active_cats if c and c != UNKNOWN_LABEL})
    if not unique_cats:
        return UNKNOWN_LABEL
    if len(unique_cats) <= 3:
        return ", ".join(unique_cats)
    return f"{len(unique_cats)} Kategori"


def check_file_duplicate(file_hash: str) -> Optional[Dict[str, Any]]:
    """Memeriksa apakah FileHash sudah tercatat di log_unggah_dokumen (BBT-07)."""
    if not file_hash:
        return None
    try:
        with get_psycopg2_connection() as conn:
            with conn.cursor() as cur:
                cur.execute(
                    """
                    SELECT "IDLog", "NamaFile", "TanggalUnggah", "Status"
                    FROM "log_unggah_dokumen"
                    WHERE "FileHash" = %s
                    LIMIT 1;
                    """,
                    (file_hash,),
                )
                row = cur.fetchone()
                if row:
                    return {
                        "id_log": row[0],
                        "nama_file": row[1],
                        "tanggal_unggah": row[2].isoformat() if row[2] else None,
                        "status": row[3],
                    }
    except Exception as exc:
        logger.warning(f"Gagal memeriksa duplikasi berkas di DB: {exc}")
    return None


def load_to_data_warehouse(df: pd.DataFrame, file_metadata: Dict[str, Any]) -> Dict[str, Any]:
    """
    Memuat data bersih ke Galaxy Schema PostgreSQL secara atomik:
    1. Strict deduplication berbasis SHA-256 FileHash (BBT-07)
    2. Rekonsiliasi baris SALDO tanpa memuatnya ke Fact_Stok (KF-04, BBT-18)
    3. Bulk upsert Dim_Waktu
    4. SCD Tipe 2 pada Dim_Produk (anti-duplikat via uq_dim_produk_kode_aktif)
    5. Bulk insert Fact_Penjualan & Fact_Stok dengan psycopg2.extras.execute_values
    6. Pencatatan riwayat unggahan beserta CakupanKategori
    """
    if df.empty:
        return {
            "success": False,
            "error": "DataFrame kosong, tidak ada data untuk dimuat.",
        }

    df = df.copy()
    file_hash = str(file_metadata.get("file_hash", "")).strip()
    filename = str(file_metadata.get("filename", "unknown.pdf")).strip()
    size_bytes = int(file_metadata.get("size_bytes", 0))

    if "dt_parsed" not in df.columns:
        df["dt_parsed"] = pd.to_datetime(df["TANGGAL"], format="%d-%m-%Y", errors="coerce")
        if df["dt_parsed"].isna().any():
            df["dt_parsed"] = df["dt_parsed"].fillna(
                pd.to_datetime(df["TANGGAL"], format="%Y-%m-%d", errors="coerce")
            )

    reconciliation = reconcile_saldo_rows(df)
    cakupan_kategori = _format_category_scope(df)
    item_col = "KODE_ITEM" if "KODE_ITEM" in df.columns else "KodeProduk"

    conn = None
    try:
        conn = get_psycopg2_connection()
        with conn.cursor() as cur:
            # 1. Strict deduplication berbasis FileHash
            if file_hash:
                cur.execute(
                    'SELECT "IDLog", "NamaFile" FROM "log_unggah_dokumen" WHERE "FileHash" = %s LIMIT 1;',
                    (file_hash,),
                )
                dup = cur.fetchone()
                if dup:
                    conn.rollback()
                    return {
                        "success": False,
                        "is_duplicate": True,
                        "error": f"Berkas '{filename}' sudah pernah diunggah dan tersimpan sebelumnya sebagai '{dup[1]}'. Duplikasi dicegah.",
                    }

            # 2. Bulk upsert Dim_Waktu
            valid_dates = df["dt_parsed"].dropna().dt.date.unique()
            years_affected = sorted({d.year for d in valid_dates})
            date_records = [
                (
                    d_val,
                    d_val.day,
                    d_val.month,
                    INDONESIA_MONTHS.get(d_val.month, f"Bulan-{d_val.month}"),
                    (d_val.month - 1) // 3 + 1,
                    d_val.year,
                )
                for d_val in valid_dates
            ]

            if date_records:
                execute_values(
                    cur,
                    """
                    INSERT INTO "Dim_Waktu" ("Tanggal", "Hari", "Bulan", "NamaBulan", "Kuartal", "Tahun")
                    VALUES %s
                    ON CONFLICT ("Tanggal") DO NOTHING;
                    """,
                    date_records,
                    page_size=2000,
                )

            cur.execute('SELECT "Tanggal", "IDWaktu" FROM "Dim_Waktu";')
            time_map: Dict[date, int] = {row[0]: row[1] for row in cur.fetchall()}

            # 3. SCD Tipe 2 pada Dim_Produk
            cur.execute(
                """
                SELECT "IDProduk", "KodeProduk", "NamaProduk", "Kategori", "Satuan", "StatusDihapus"
                FROM "Dim_Produk"
                WHERE "Aktif" = TRUE;
                """
            )
            existing_products: Dict[str, tuple] = {
                row[1]: (row[0], row[2], row[3], row[4], bool(row[5]))
                for row in cur.fetchall()
            }

            df["_kode_clean"] = df[item_col].fillna("").astype(str).str.strip()
            min_dates_per_item = df.groupby("_kode_clean")["dt_parsed"].min()
            prod_summary = df.drop_duplicates(subset=["_kode_clean"], keep="last")

            new_products = []
            scd_updates = []
            scd_inserts = []

            for kode_p, nama_p, kat_p, sat_p, is_del in zip(
                prod_summary["_kode_clean"],
                prod_summary["NAMA_PRODUK"],
                prod_summary["KategoriNormalized"],
                prod_summary["SATUAN"],
                prod_summary["StatusDihapus"],
            ):
                if not kode_p:
                    continue
                is_del_bool = bool(is_del)
                nama_clean = UNKNOWN_LABEL if (is_del_bool or not nama_p or pd.isna(nama_p)) else str(nama_p).strip()
                kat_clean = UNKNOWN_LABEL if (is_del_bool or not kat_p or pd.isna(kat_p)) else str(kat_p).strip()
                sat_clean = UNKNOWN_LABEL if (is_del_bool or not sat_p or pd.isna(sat_p)) else str(sat_p).strip()

                min_dt = min_dates_per_item.get(kode_p)
                valid_dari = min_dt.date() if pd.notnull(min_dt) else date.today()

                if kode_p not in existing_products:
                    new_products.append((kode_p, nama_clean, kat_clean, sat_clean, is_del_bool, valid_dari, None, True))
                else:
                    old_id, old_nama, old_kat, old_sat, old_del = existing_products[kode_p]
                    if (old_nama, old_kat, old_sat, old_del) != (nama_clean, kat_clean, sat_clean, is_del_bool):
                        valid_hingga = valid_dari - timedelta(days=1)
                        scd_updates.append((valid_hingga, old_id))
                        scd_inserts.append((kode_p, nama_clean, kat_clean, sat_clean, is_del_bool, valid_dari, None, True))

            if scd_updates:
                for valid_hingga_val, old_id in scd_updates:
                    cur.execute(
                        'UPDATE "Dim_Produk" SET "ValidHingga" = %s, "Aktif" = FALSE WHERE "IDProduk" = %s;',
                        (valid_hingga_val, old_id),
                    )

            all_prod_inserts = new_products + scd_inserts
            if all_prod_inserts:
                execute_values(
                    cur,
                    """
                    INSERT INTO "Dim_Produk" (
                        "KodeProduk", "NamaProduk", "Kategori", "Satuan",
                        "StatusDihapus", "ValidDari", "ValidHingga", "Aktif"
                    )
                    VALUES %s;
                    """,
                    all_prod_inserts,
                    page_size=2000,
                )

            cur.execute('SELECT "KodeProduk", "IDProduk" FROM "Dim_Produk" WHERE "Aktif" = TRUE;')
            prod_map: Dict[str, int] = {row[0]: row[1] for row in cur.fetchall()}

            cur.execute('SELECT "KodeTransaksi", "IDJenisTransaksi" FROM "Dim_Transaksi_Stok";')
            tx_type_map: Dict[str, int] = {row[0]: row[1] for row in cur.fetchall()}

            # 4. Bulk Insert Fact_Penjualan (SALE)
            kode_upper = df["KODE"].fillna("").astype(str).str.strip().str.upper()
            sale_df = df[kode_upper == "SALE"]

            sale_records = []
            if not sale_df.empty:
                no_urut_series = sale_df["NO_URUT"] if "NO_URUT" in sale_df.columns else pd.Series([0] * len(sale_df))
                sell_price_series = (
                    sale_df["HargaJualSatuan"]
                    if "HargaJualSatuan" in sale_df.columns
                    else sale_df["HARGA_NUM"]
                )
                for dt_val, kode_p, ref_val, no_urut, qty_out, h_jual, h_beli, tot_jual, laba, qty_end, is_void in zip(
                    sale_df["dt_parsed"],
                    sale_df["_kode_clean"],
                    sale_df["REF#"],
                    no_urut_series,
                    sale_df["KELUAR_NUM"],
                    sell_price_series,
                    sale_df["HargaBeliSatuan"],
                    sale_df["TotalHargaJual"],
                    sale_df["LabaKotor"],
                    sale_df["QTY_NUM"],
                    sale_df["Void"],
                ):
                    if pd.isna(dt_val):
                        continue
                    id_time = time_map.get(dt_val.date())
                    id_prod = prod_map.get(kode_p)
                    if id_time and id_prod:
                        sale_records.append((
                            id_time,
                            id_prod,
                            "" if (ref_val is None or pd.isna(ref_val)) else str(ref_val).strip(),
                            safe_int(no_urut),
                            safe_int(qty_out),
                            safe_float(h_jual),
                            safe_float(h_beli),
                            safe_float(tot_jual),
                            safe_float(laba),
                            safe_int(qty_end),
                            bool(is_void),
                        ))

            if sale_records:
                execute_values(
                    cur,
                    """
                    INSERT INTO "Fact_Penjualan" (
                        "IDWaktu", "IDProduk", "NoReferensi", "NoUrut",
                        "JumlahTerjual", "HargaJualSatuan", "HargaBeliSatuan",
                        "TotalHargaJual", "LabaKotor", "SaldoAkhir", "Void"
                    )
                    VALUES %s;
                    """,
                    sale_records,
                    page_size=5000,
                )

            # 5. Bulk Insert Fact_Stok (OPN, TRF+, TRF-, ADJ+, ADJ-; SALDO dikecualikan)
            stok_df = df[kode_upper.isin(STOCK_TX_CODES)]
            stok_records = []
            if not stok_df.empty:
                no_urut_series = stok_df["NO_URUT"] if "NO_URUT" in stok_df.columns else pd.Series([0] * len(stok_df))
                for dt_val, kode_p, tx_code, ref_val, no_urut, masuk_v, keluar_v, h_modal, qty_end, is_void in zip(
                    stok_df["dt_parsed"],
                    stok_df["_kode_clean"],
                    stok_df["KODE"],
                    stok_df["REF#"],
                    no_urut_series,
                    stok_df["MASUK_NUM"],
                    stok_df["KELUAR_NUM"],
                    stok_df["HARGA_NUM"],
                    stok_df["QTY_NUM"],
                    stok_df["Void"],
                ):
                    if pd.isna(dt_val):
                        continue
                    code_clean = str(tx_code).strip().upper()
                    id_time = time_map.get(dt_val.date())
                    id_prod = prod_map.get(kode_p)
                    id_tx_type = tx_type_map.get(code_clean)
                    if not (id_time and id_prod and id_tx_type):
                        continue

                    if code_clean == "OPN":
                        jumlah_val = safe_int(masuk_v) if (masuk_v is not None and not pd.isna(masuk_v)) else safe_int(qty_end)
                    elif code_clean in ("TRF+", "ADJ+"):
                        jumlah_val = safe_int(masuk_v)
                    else:
                        jumlah_val = safe_int(keluar_v)

                    stok_records.append((
                        id_time,
                        id_prod,
                        id_tx_type,
                        "" if (ref_val is None or pd.isna(ref_val)) else str(ref_val).strip(),
                        safe_int(no_urut),
                        jumlah_val,
                        safe_float(h_modal),
                        safe_int(qty_end),
                        bool(is_void),
                    ))

            if stok_records:
                execute_values(
                    cur,
                    """
                    INSERT INTO "Fact_Stok" (
                        "IDWaktu", "IDProduk", "IDJenisTransaksi", "NoReferensi",
                        "NoUrut", "Jumlah", "HargaModalSatuan", "QtyBerjalan", "Void"
                    )
                    VALUES %s;
                    """,
                    stok_records,
                    page_size=5000,
                )

            # 6. Catat riwayat unggahan dokumen
            bundle_normalized_count = (
                int(df["AnomaliHargaBundel"].fillna(False).astype(bool).sum())
                if "AnomaliHargaBundel" in df.columns
                else 0
            )
            cur.execute(
                """
                INSERT INTO "log_unggah_dokumen" (
                    "NamaFile", "FileHash", "UkuranBytes", "JumlahBaris",
                    "CakupanKategori", "Status", "Pesan"
                )
                VALUES (%s, %s, %s, %s, %s, %s, %s);
                """,
                (
                    filename,
                    file_hash,
                    size_bytes,
                    len(df),
                    cakupan_kategori,
                    "Tersimpan",
                    f"Sale: {len(sale_records)}, Stok: {len(stok_records)}, Normalisasi harga bundel: {bundle_normalized_count}, Rekonsiliasi SALDO cocok: {reconciliation['matched']}/{reconciliation['total_saldo_rows']}",
                ),
            )

        conn.commit()
        logger.info(f"Berhasil memuat {len(df)} baris ({len(sale_records)} penjualan, {len(stok_records)} stok, {bundle_normalized_count} normalisasi bundel) ke DW.")
        return {
            "success": True,
            "is_duplicate": False,
            "filename": filename,
            "file_hash": file_hash,
            "rows_extracted": int(len(df)),
            "sale_rows_loaded": int(len(sale_records)),
            "stock_rows_loaded": int(len(stok_records)),
            "bundle_normalized_rows": bundle_normalized_count,
            "products_inserted": int(len(new_products)),
            "products_scd2_updated": int(len(scd_inserts)),
            "cakupan_kategori": cakupan_kategori,
            "reconciliation": reconciliation,
            "years_affected": years_affected,
            "message": "Data berhasil ditransformasi dan dimuat ke Galaxy Schema PostgreSQL.",
        }

    except Exception as exc:
        if conn is not None:
            conn.rollback()
        logger.error(f"Gagal memuat data ke Data Warehouse: {exc}")
        return {
            "success": False,
            "error": str(exc),
        }
    finally:
        if conn is not None:
            conn.close()
