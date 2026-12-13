import numpy as np
import pandas as pd
from typing import Any, Dict, Optional

CATEGORY_MAPPING: Dict[str, str] = {
    "AIR": "Air Mineral",
    "ART": "Alat Rumah Tangga",
    "ICE": "Es Krim",
    "LIST": "Alat Listrik",
    "LIS2": "Alat Listrik",
    "MIGO": "Minyak Goreng",
    "OBAT": "Obat-obatan",
    "PANG": "Pangan",
    "PAN2": "Pangan",
    "RAS": "Beras",
    "ROK": "Rokok",
    "RUPA": "Rupa-rupa",
    "RUP2": "Rupa-rupa",
    "SAND": "Sandang",
    "SAN2": "Sandang",
    "SUB": "Susu Bubuk",
    "TULS": "Alat Tulis",
    "TUL2": "Alat Tulis",
}

UNKNOWN_LABEL = "Tidak Diketahui"


def parse_id_number(val: Any) -> Optional[float]:
    """Konversi string format numerik Indonesia ('.' ribuan, ',' desimal) ke float."""
    if val is None or val == "" or pd.isna(val):
        return None
    if isinstance(val, (int, float)):
        return float(val)
    val_str = str(val).strip()
    if not val_str:
        return None
    if "," in val_str:
        val_str = val_str.replace(".", "").replace(",", ".")
    else:
        val_str = val_str.replace(".", "")
    try:
        return float(val_str)
    except ValueError:
        return None


def normalize_category(cat: Optional[Any]) -> Optional[str]:
    """Menormalisasi kode/singkatan kategori POS ke 13 kategori standar kanonikal."""
    if cat is None or pd.isna(cat):
        return None
    clean = str(cat).strip().upper()
    if not clean or clean in ("-", "NAN", "NONE"):
        return None
    return CATEGORY_MAPPING.get(clean, str(cat).strip())


def _parse_dates(series: pd.Series) -> pd.Series:
    """Parsing tanggal dari format DD-MM-YYYY (PDF) dengan fallback YYYY-MM-DD (ISO)."""
    parsed = pd.to_datetime(series, format="%d-%m-%Y", errors="coerce")
    if parsed.isna().any():
        fallback = pd.to_datetime(series, format="%Y-%m-%d", errors="coerce")
        parsed = parsed.fillna(fallback)
    return parsed


def reconcile_saldo_rows(df: pd.DataFrame) -> Dict[str, int]:
    """
    Memverifikasi baris SALDO terhadap QTY transaksi non-SALDO terakhir per item (KF-04, BBT-18).
    Baris SALDO tidak dimuat ke Fact_Stok, hanya direkonsiliasi di tahap staging/transformasi.
    """
    if df.empty or "KODE" not in df.columns:
        return {"total_saldo_rows": 0, "matched": 0, "mismatched": 0}

    item_col = "KODE_ITEM" if "KODE_ITEM" in df.columns else "KodeProduk"
    qty_col = "QTY_NUM" if "QTY_NUM" in df.columns else "QTY"
    codes = df["KODE"].fillna("").astype(str).str.strip().str.upper()

    saldo_df = df[codes == "SALDO"]
    if saldo_df.empty:
        return {"total_saldo_rows": 0, "matched": 0, "mismatched": 0}

    non_saldo_df = df[codes != "SALDO"]
    if non_saldo_df.empty:
        return {"total_saldo_rows": len(saldo_df), "matched": 0, "mismatched": len(saldo_df)}

    last_non_saldo = non_saldo_df.groupby(item_col)[qty_col].last()
    matched = 0
    mismatched = 0

    for item_key, saldo_qty in zip(saldo_df[item_col], saldo_df[qty_col]):
        expected_qty = last_non_saldo.get(item_key, np.nan)
        s_val = parse_id_number(saldo_qty)
        e_val = parse_id_number(expected_qty)
        if s_val is not None and e_val is not None and abs(s_val - e_val) < 1e-6:
            matched += 1
        else:
            mismatched += 1

    return {
        "total_saldo_rows": int(len(saldo_df)),
        "matched": matched,
        "mismatched": mismatched,
    }


def enrich_transaction_data(df: pd.DataFrame) -> pd.DataFrame:
    """
    Melakukan enrichment data transaksi POS secara vectorized (tanpa iterrows):
    1. Parsing numerik format Indonesia & tanggal
    2. Normalisasi 13 kategori barang dan pengisian 'Tidak Diketahui' untuk StatusDihapus=True
    3. Lookup HargaBeliSatuan (metode last cost: prioritas TRF+, fallback OPN/ADJ+)
    4. Prakalkulasi TotalHargaJual dan LabaKotor untuk transaksi SALE
    """
    if df.empty:
        return df.copy()

    df = df.copy()
    df["_orig_idx"] = np.arange(len(df))

    for col in ["MASUK", "KELUAR", "HARGA", "QTY"]:
        if col in df.columns:
            if pd.api.types.is_numeric_dtype(df[col]):
                df[col + "_NUM"] = df[col].astype(float)
            else:
                df[col + "_NUM"] = df[col].apply(parse_id_number)
        else:
            df[col + "_NUM"] = np.nan

    df["dt_parsed"] = _parse_dates(df["TANGGAL"]) if "TANGGAL" in df.columns else pd.NaT

    # StatusDihapus & atribut produk ('Tidak Diketahui' sesuai Bab 3.2.5.e)
    if "STATUS_DIHAPUS" in df.columns:
        df["StatusDihapus"] = df["STATUS_DIHAPUS"].fillna(False).astype(bool)
    elif "NAMA_PRODUK" in df.columns:
        df["StatusDihapus"] = df["NAMA_PRODUK"].isna() | (df["NAMA_PRODUK"].astype(str).str.strip() == "")
    else:
        df["StatusDihapus"] = False

    if "KATEGORI" in df.columns:
        df["KategoriNormalized"] = df["KATEGORI"].apply(normalize_category)
    else:
        df["KategoriNormalized"] = None

    for text_col in ["NAMA_PRODUK", "SATUAN"]:
        if text_col not in df.columns:
            df[text_col] = UNKNOWN_LABEL
        else:
            empty_mask = df[text_col].isna() | (df[text_col].astype(str).str.strip() == "")
            df.loc[empty_mask | df["StatusDihapus"], text_col] = UNKNOWN_LABEL

    cat_empty_mask = df["KategoriNormalized"].isna() | (df["KategoriNormalized"].astype(str).str.strip() == "")
    df.loc[cat_empty_mask | df["StatusDihapus"], "KategoriNormalized"] = UNKNOWN_LABEL

    # Vectorized Last Cost Lookup terurut kronologis per item
    item_col = "KODE_ITEM" if "KODE_ITEM" in df.columns else "KodeProduk"
    df["_item_key"] = df[item_col].fillna("").astype(str).str.strip()
    df["_no_urut_sort"] = pd.to_numeric(df["NO_URUT"], errors="coerce").fillna(0) if "NO_URUT" in df.columns else 0

    df_sorted = df.sort_values(
        by=["_item_key", "dt_parsed", "_no_urut_sort", "_orig_idx"],
        kind="mergesort",
    )

    kode_upper = df_sorted["KODE"].fillna("").astype(str).str.strip().str.upper()
    harga_pos = df_sorted["HARGA_NUM"].where(df_sorted["HARGA_NUM"].fillna(0.0) > 0.0)

    # Prioritas 1: last cost dari TRF+ terakhir sebelum tanggal SALE (Bab 3.2.4.e)
    trf_cost = harga_pos.where(kode_upper == "TRF+").groupby(df_sorted["_item_key"]).ffill()
    # Prioritas 2: fallback harga modal OPN / ADJ+ jika belum ada TRF+ sebelumnya
    init_cost = harga_pos.where(kode_upper.isin(["OPN", "TRF+", "ADJ+"])).groupby(df_sorted["_item_key"]).ffill()
    # Prioritas 3: fallback harga transaksi saat itu (0.0 jika kosong)
    df_sorted["HargaBeliSatuan"] = trf_cost.fillna(init_cost).fillna(df_sorted["HARGA_NUM"]).fillna(0.0)

    # Kembalikan ke urutan baris asli
    df = df_sorted.sort_values(by="_orig_idx", kind="mergesort")

    # Prakalkulasi TotalHargaJual dan LabaKotor untuk SALE
    df["TotalHargaJual"] = 0.0
    df["LabaKotor"] = 0.0

    if "KODE" in df.columns:
        is_sale = df["KODE"].fillna("").astype(str).str.strip().str.upper() == "SALE"
        qty_out = df.loc[is_sale, "KELUAR_NUM"].fillna(0.0)
        sell_price = df.loc[is_sale, "HARGA_NUM"].fillna(0.0)
        buy_price = df.loc[is_sale, "HargaBeliSatuan"].fillna(0.0)

        df.loc[is_sale, "TotalHargaJual"] = qty_out * sell_price
        df.loc[is_sale, "LabaKotor"] = qty_out * (sell_price - buy_price)

    df = df.drop(columns=["_orig_idx", "_item_key", "_no_urut_sort"])
    return df
