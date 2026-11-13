import numpy as np
import pandas as pd
from typing import Dict, Any, Optional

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


def parse_id_number(val: Any) -> Optional[float]:
    """
    Mengonversi string format numerik Indonesia ke float:
    - Ribuan dengan pemisah titik (.) e.g. '51.263' -> 51263.0
    - Desimal dengan pemisah koma (,) e.g. '2,00' -> 2.0, '-1,00' -> -1.0
    """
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
    return CATEGORY_MAPPING.get(clean, clean.lower())


def enrich_transaction_data(df: pd.DataFrame) -> pd.DataFrame:
    """
    Melakukan enrichment data transaksi POS dari hasil ekstraksi dokumen PDF:
    1. Parsing numerik format Indonesia (HARGA, MASUK, KELUAR, QTY)
    2. Normalisasi 13 kategori barang dan flag item terhapus (StatusDihapus)
    3. Pelacakan harga beli (modal) per item dari transaksi OPN / TRF+
    4. Perhitungan pre-calculated facts: TotalHargaJual dan LabaKotor untuk transaksi SALE
    """
    df = df.copy()

    # Konversi numerik
    for col in ["MASUK", "KELUAR", "HARGA", "QTY"]:
        if col in df.columns:
            df[col + "_NUM"] = df[col].apply(parse_id_number)

    # Status Dihapus & Kategori
    if "STATUS_DIHAPUS" in df.columns:
        df["StatusDihapus"] = df["STATUS_DIHAPUS"].astype(bool)
    elif "NAMA_PRODUK" in df.columns:
        df["StatusDihapus"] = df["NAMA_PRODUK"].isna() | (df["NAMA_PRODUK"].astype(str).str.strip() == "")
    else:
        df["StatusDihapus"] = False

    if "KATEGORI" in df.columns:
        df["KategoriNormalized"] = df["KATEGORI"].apply(normalize_category)
    else:
        df["KategoriNormalized"] = None

    # Lacak running Harga Beli Modal per item dari mutasi masuk (OPN, TRF+, ADJ+)
    latest_cost_map: Dict[str, float] = {}
    price_per_unit_list = []
    
    item_col = "KODE_ITEM" if "KODE_ITEM" in df.columns else "KodeProduk"
    
    for idx, row in df.iterrows():
        code_item = str(row.get(item_col, "")).strip()
        code_tx = str(row.get("KODE", "")).strip().upper()
        price_raw = row.get("HARGA_NUM")
        price_val = float(price_raw) if price_raw is not None and not pd.isna(price_raw) else 0.0

        # Jika transaksi mencerminkan harga modal masuk
        if code_tx in ("OPN", "TRF+", "ADJ+") and price_val > 0:
            latest_cost_map[code_item] = price_val

        # Ambil harga modal terakhir untuk item ini (fallback ke harga jual jika belum ada riwayat modal)
        cost_price = latest_cost_map.get(code_item, price_val)
        price_per_unit_list.append(cost_price)

    df["HargaBeliSatuan"] = price_per_unit_list

    # Kalkulasi TotalHargaJual dan LabaKotor untuk SALE
    df["TotalHargaJual"] = 0.0
    df["LabaKotor"] = 0.0

    if "KODE" in df.columns:
        is_sale = df["KODE"].astype(str).str.strip().str.upper() == "SALE"
        qty_out = df.loc[is_sale, "KELUAR_NUM"].fillna(0.0)
        sell_price = df.loc[is_sale, "HARGA_NUM"].fillna(0.0)
        buy_price = df.loc[is_sale, "HargaBeliSatuan"].fillna(0.0)

        df.loc[is_sale, "TotalHargaJual"] = qty_out * sell_price
        df.loc[is_sale, "LabaKotor"] = qty_out * (sell_price - buy_price)

    return df
