import pandas as pd
from typing import Any, Optional


def _to_float(val: Any) -> Optional[float]:
    if val is None or pd.isna(val):
        return None
    if isinstance(val, (int, float)):
        return float(val)
    s = str(val).strip()
    if not s:
        return None
    if "," in s:
        s = s.replace(".", "").replace(",", ".")
    else:
        s = s.replace(".", "")
    try:
        return float(s)
    except ValueError:
        return None


def detect_void_transactions(
    df: pd.DataFrame,
    ref_col: str = "REF#",
    item_col: str = "KODE_ITEM",
) -> pd.DataFrame:
    """
    Mendeteksi transaksi batal (void):
    1. Pola utama (Bab III / BBT-06): 3 baris berurutan dengan (item, REF#) sama.
    2. Edge case pembatalan ganda pada dataset aktual: grup berurutan ukuran > 3
       dengan (item, REF#) sama yang memuat baris pembalik KELUAR < 0.
    3. Pengaman akhir: memastikan tidak ada baris SALE non-void dengan KELUAR < 0.
    """
    df = df.copy()
    df["Void"] = False

    if df.empty or ref_col not in df.columns:
        return df

    ref_series = df[ref_col].fillna("").astype(str).str.strip()
    if item_col in df.columns:
        item_series = df[item_col].fillna("").astype(str).str.strip()
    else:
        item_series = pd.Series([""] * len(df), index=df.index)

    has_ref = ref_series != ""

    consecutive_mask = (ref_series != ref_series.shift(1)) | (item_series != item_series.shift(1))
    group_ids = consecutive_mask.cumsum()
    group_sizes = df.groupby(group_ids)[ref_col].transform("count")

    # 1. Pola baku 3 baris berurutan dengan REF# sama
    df.loc[has_ref & (group_sizes == 3), "Void"] = True

    # 2. Edge case grup berurutan > 3 yang mengandung baris pembalik KELUAR < 0
    if "KELUAR" in df.columns:
        keluar_num = df["KELUAR"].apply(_to_float)
        neg_mask = keluar_num.notna() & (keluar_num < 0)

        large_neg_groups = group_ids[has_ref & (group_sizes > 3) & neg_mask].unique()
        for gid in large_neg_groups:
            idxs = df.index[group_ids == gid].tolist()
            vals = [keluar_num.loc[i] for i in idxs]
            total_net = sum(v for v in vals if v is not None)

            if abs(total_net) < 1e-9:
                df.loc[idxs, "Void"] = True
                continue

            void_flags = [False] * len(idxs)
            for pos, v in enumerate(vals):
                if v is not None and v < 0:
                    void_flags[pos] = True
                    # Tandai baris penutup NaN/0 tepat setelah baris pembalik
                    if pos + 1 < len(idxs) and (vals[pos + 1] is None or vals[pos + 1] == 0):
                        void_flags[pos + 1] = True
                    # Cari pasangan baris positif terdekat sebelumnya dengan nilai setara
                    target = abs(v)
                    matched_pos = None
                    for prev in range(pos - 1, -1, -1):
                        if not void_flags[prev] and vals[prev] is not None and abs(vals[prev] - target) < 1e-9:
                            matched_pos = prev
                            break
                    if matched_pos is None:
                        for prev in range(pos - 1, -1, -1):
                            if not void_flags[prev] and vals[prev] is not None and vals[prev] > 0:
                                matched_pos = prev
                                break
                    if matched_pos is not None:
                        void_flags[matched_pos] = True

            for idx, is_v in zip(idxs, void_flags):
                if is_v:
                    df.at[idx, "Void"] = True

        # 3. Pengaman akhir untuk mencegah pelanggaran CHECK constraint Fact_Penjualan
        if "KODE" in df.columns:
            is_sale = df["KODE"].fillna("").astype(str).str.strip().str.upper() == "SALE"
            df.loc[is_sale & neg_mask, "Void"] = True

    return df
