import pandas as pd


def detect_void_transactions(df: pd.DataFrame, ref_col: str = "REF#", item_col: str = "KODE_ITEM") -> pd.DataFrame:
    """
    Mendeteksi transaksi batal (void) berdasarkan pola 3 baris berurutan dengan nomor REF# yang sama pada satu item.
    Menambahkan kolom Boolean 'Void' (True jika teridentifikasi void).
    """
    df = df.copy()
    df["Void"] = False

    if ref_col not in df.columns:
        return df

    # Identifikasi baris dengan REF# yang valid (bukan string kosong / whitespace)
    ref_series = df[ref_col].fillna("").astype(str).str.strip()
    item_series = df[item_col].fillna("").astype(str).str.strip() if item_col in df.columns else pd.Series([""] * len(df))
    
    has_ref = ref_series != ""

    # Tandai perubahan kombinasi (item, ref#) berurutan
    consecutive_mask = (ref_series != ref_series.shift(1)) | (item_series != item_series.shift(1))
    group_ids = consecutive_mask.cumsum()
    
    # Hitung jumlah baris berturut-turut untuk setiap grup
    group_sizes = df.groupby(group_ids)[ref_col].transform("count")
    
    # Void = True hanya jika REF# tidak kosong dan muncul tepat 3 kali berturut-turut pada item yang sama
    df.loc[has_ref & (group_sizes == 3), "Void"] = True
    
    return df
