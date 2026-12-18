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

BUNDLE_MIN_QTY = 4
BUNDLE_RATIO_THRESHOLD = 3.5
BUNDLE_MEDIAN_TOLERANCE = 0.30
BUNDLE_ABOVE_MEDIAN_GRACE = 1.05
BUNDLE_COST_RATIO_MIN = 0.95
BUNDLE_COST_RATIO_MAX = 1.80
BUNDLE_COST_TARGET_RATIO = 1.15
STANDARD_BUNDLE_PACKS = frozenset({4, 5, 6, 8, 10, 12, 16, 20, 24, 30, 36, 40, 48, 50, 60, 72, 100})


def _find_bundle_divisor(
    qty: Any,
    price: Any,
    ref_price: Any,
    *,
    is_cost_ref: bool = False,
) -> Optional[int]:
    """
    Mencari faktor isi kemasan (pembagi bulat d >= 4 yang membagi KELUAR secara eksak)
    sehingga harga satuan hasil normalisasi (price / d) jatuh dalam rentang kewajaran
    terhadap harga acuan (median harga jual SALE pada Tier 1, atau harga modal riil pada Tier 2).
    """
    if pd.isna(qty) or pd.isna(price) or pd.isna(ref_price):
        return None
    qty_f = float(qty)
    price_f = float(price)
    ref_f = float(ref_price)
    if qty_f < BUNDLE_MIN_QTY or price_f <= 0.0 or ref_f <= 0.0:
        return None

    q_int = int(round(qty_f))
    if abs(qty_f - q_int) > 1e-6:
        return None

    divisors = [d for d in range(BUNDLE_MIN_QTY, q_int + 1) if q_int % d == 0]
    if not divisors:
        return None

    candidates = []
    for d in divisors:
        unit_p = price_f / d
        if is_cost_ref:
            ratio_c = unit_p / ref_f
            if BUNDLE_COST_RATIO_MIN <= ratio_c <= BUNDLE_COST_RATIO_MAX:
                is_non_std = 0 if d in STANDARD_BUNDLE_PACKS else 1
                err = abs(ratio_c - BUNDLE_COST_TARGET_RATIO)
                candidates.append((is_non_std, err, d))
        else:
            rel_err = abs(unit_p - ref_f) / ref_f
            if rel_err <= BUNDLE_MEDIAN_TOLERANCE:
                above_retail = 1 if unit_p > ref_f * BUNDLE_ABOVE_MEDIAN_GRACE else 0
                is_non_std = 0 if (d == q_int or d in STANDARD_BUNDLE_PACKS) else 1
                candidates.append((above_retail, is_non_std, rel_err, d))

    if not candidates:
        return None

    candidates.sort()
    return int(candidates[0][-1])


def normalize_bundle_sale_prices(df: pd.DataFrame, real_cost: pd.Series) -> pd.DataFrame:
    """
    Menormalkan harga jual bundel (dus/kerat/slof/box) pada baris SALE non-void yang mencatat
    KELUAR dalam satuan eceran namun HARGA dalam satuan bundel:
    - Tier 1 (Median SALE): KELUAR >= 4 dan HARGA >= 3,5 * median_sale
      -> cari pembagi bulat d >= 4 dari KELUAR sehingga HARGA / d dalam +-30% median_sale.
    - Tier 2 (Item 100% Bundel): Tier 1 tidak aktif, real_cost > 0, HARGA >= 3,5 * real_cost,
      dan median_sale >= 3,5 * median_cost -> cari pembagi bulat d >= 4 sehingga
      HARGA / d berada dalam rentang margin wajar [0,95x, 1,80x] real_cost.

    Kolom HARGA_NUM asli dipertahankan utuh agar Fact_Stok tidak terpengaruh.
    """
    df["HargaJualSatuan"] = df["HARGA_NUM"].fillna(0.0).astype(float)
    df["AnomaliHargaBundel"] = False
    df["FaktorBundel"] = 1

    if df.empty or "KODE" not in df.columns:
        return df

    kode_upper = df["KODE"].fillna("").astype(str).str.strip().str.upper()
    is_void = df["Void"].fillna(False).astype(bool) if "Void" in df.columns else pd.Series(False, index=df.index)
    harga_num = df["HARGA_NUM"]
    keluar_num = df["KELUAR_NUM"]

    valid_sale_mask = (kode_upper == "SALE") & (~is_void) & harga_num.notna() & (harga_num > 0.0) & keluar_num.notna() & (keluar_num > 0.0)
    if not valid_sale_mask.any():
        return df

    med_sale_map = df.loc[valid_sale_mask].groupby("_item_key")["HARGA_NUM"].median()

    valid_cost_mask = kode_upper.isin(["OPN", "TRF+", "ADJ+"]) & (~is_void) & harga_num.notna() & (harga_num > 0.0)
    med_cost_map = df.loc[valid_cost_mask].groupby("_item_key")["HARGA_NUM"].median() if valid_cost_mask.any() else pd.Series(dtype=float)

    cand_mask = valid_sale_mask & (keluar_num >= BUNDLE_MIN_QTY)
    if not cand_mask.any():
        return df

    cand_items = df.loc[cand_mask, "_item_key"]
    cand_prices = harga_num.loc[cand_mask]
    cand_qtys = keluar_num.loc[cand_mask]
    cand_med_sale = cand_items.map(med_sale_map)
    cand_med_cost = cand_items.map(med_cost_map)
    cand_real_cost = real_cost.loc[cand_mask]

    tier1_mask = cand_med_sale.notna() & (cand_med_sale > 0.0) & (cand_prices >= BUNDLE_RATIO_THRESHOLD * cand_med_sale)
    tier2_mask = (
        (~tier1_mask)
        & cand_real_cost.notna()
        & (cand_real_cost > 0.0)
        & (cand_prices >= BUNDLE_RATIO_THRESHOLD * cand_real_cost)
        & cand_med_sale.notna()
        & cand_med_cost.notna()
        & (cand_med_cost > 0.0)
        & (cand_med_sale >= BUNDLE_RATIO_THRESHOLD * cand_med_cost)
    )

    eval_mask = tier1_mask | tier2_mask
    if not eval_mask.any():
        return df

    for idx in eval_mask.index[eval_mask]:
        qty_val = cand_qtys.at[idx]
        price_val = cand_prices.at[idx]
        if bool(tier1_mask.at[idx]):
            divisor = _find_bundle_divisor(qty_val, price_val, cand_med_sale.at[idx], is_cost_ref=False)
        else:
            divisor = _find_bundle_divisor(qty_val, price_val, cand_real_cost.at[idx], is_cost_ref=True)

        if divisor is not None:
            df.at[idx, "HargaJualSatuan"] = round(float(price_val) / divisor, 2)
            df.at[idx, "AnomaliHargaBundel"] = True
            df.at[idx, "FaktorBundel"] = int(divisor)

    return df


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
    3. Lookup HargaBeliSatuan riil (prioritas TRF+, fallback OPN/ADJ+)
    4. Normalisasi anomali harga bundel (dus/kerat/slof/box) pada baris SALE non-void (Tier 1 & Tier 2)
    5. Fallback HargaBeliSatuan Prioritas 3 memakai HargaJualSatuan ternormalisasi & prakalkulasi TotalHargaJual/LabaKotor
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
    df_sorted["_real_cost"] = trf_cost.fillna(init_cost)

    # Kembalikan ke urutan baris asli sebelum normalisasi bundel & fallback Prioritas 3
    df = df_sorted.sort_values(by="_orig_idx", kind="mergesort")

    # Normalisasi anomali harga bundel pada transaksi SALE non-void (Tier 1 & Tier 2)
    df = normalize_bundle_sale_prices(df, df["_real_cost"])

    # Prioritas 3: fallback harga transaksi ternormalisasi (0.0 jika kosong) agar laba tetap 0
    has_real_cost = df["_real_cost"].notna()
    df["HargaBeliSatuan"] = df["_real_cost"].fillna(df["HargaJualSatuan"]).fillna(0.0)

    # Prakalkulasi TotalHargaJual dan LabaKotor untuk SALE
    df["TotalHargaJual"] = 0.0
    df["LabaKotor"] = 0.0

    if "KODE" in df.columns:
        is_sale = df["KODE"].fillna("").astype(str).str.strip().str.upper() == "SALE"
        qty_out = df.loc[is_sale, "KELUAR_NUM"].fillna(0.0)
        raw_price = df.loc[is_sale, "HARGA_NUM"].fillna(0.0)
        sell_price = df.loc[is_sale, "HargaJualSatuan"].fillna(0.0)
        buy_price = df.loc[is_sale, "HargaBeliSatuan"].fillna(0.0)
        is_bundle = df.loc[is_sale, "AnomaliHargaBundel"].fillna(False).astype(bool)
        divisor = df.loc[is_sale, "FaktorBundel"].fillna(1).astype(float)
        sale_has_real_cost = has_real_cost.loc[is_sale]

        # Untuk baris bundel, gunakan (qty / divisor) * harga_bundel agar bebas rounding drift
        total_jual = np.where(is_bundle, (qty_out / divisor) * raw_price, qty_out * sell_price)
        total_jual = np.round(total_jual, 2)
        laba_kotor = np.where(sale_has_real_cost, total_jual - (qty_out * buy_price), 0.0)
        laba_kotor = np.round(laba_kotor, 2)

        df.loc[is_sale, "TotalHargaJual"] = total_jual
        df.loc[is_sale, "LabaKotor"] = laba_kotor

    df = df.drop(columns=["_orig_idx", "_item_key", "_no_urut_sort", "_real_cost"])
    return df
