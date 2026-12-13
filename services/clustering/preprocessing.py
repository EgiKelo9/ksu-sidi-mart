import numpy as np
import pandas as pd
from typing import List, Tuple

FEATURE_COLUMNS: List[str] = [
    "StokBuka",
    "StokMasuk",
    "StokKeluar",
    "StokTutup",
    "StockoutDays",
]


class MinMaxScaler:
    """
    Min-Max Scaler ke rentang [0, 1] — implementasi NumPy murni merujuk
    pada referensi sklearn.preprocessing.MinMaxScaler.

    Formula:
        X_std = (X - X_min) / (X_max - X_min)
    """

    def __init__(self) -> None:
        self.data_min_: np.ndarray | None = None
        self.data_max_: np.ndarray | None = None
        self.data_range_: np.ndarray | None = None
        self.scale_: np.ndarray | None = None
        self.min_: np.ndarray | None = None

    def fit(self, X: np.ndarray) -> "MinMaxScaler":
        X_arr = np.asarray(X, dtype=float)
        self.data_min_ = X_arr.min(axis=0)
        self.data_max_ = X_arr.max(axis=0)
        self.data_range_ = self.data_max_ - self.data_min_
        self.scale_ = np.divide(
            1.0,
            self.data_range_,
            out=np.zeros_like(self.data_range_, dtype=float),
            where=self.data_range_ != 0,
        )
        self.min_ = -self.data_min_ * self.scale_
        return self

    def transform(self, X: np.ndarray) -> np.ndarray:
        if self.scale_ is None or self.min_ is None:
            raise RuntimeError("Scaler belum di-fit.")
        X_arr = np.asarray(X, dtype=float)
        return X_arr * self.scale_ + self.min_

    def fit_transform(self, X: np.ndarray) -> np.ndarray:
        return self.fit(X).transform(X)

    def inverse_transform(self, X_scaled: np.ndarray) -> np.ndarray:
        if self.scale_ is None or self.min_ is None or self.data_min_ is None:
            raise RuntimeError("Scaler belum di-fit.")
        X_arr = np.asarray(X_scaled, dtype=float)
        safe_scale = np.where(self.scale_ == 0, 1.0, self.scale_)
        inversed = (X_arr - self.min_) / safe_scale
        return np.where(self.scale_ == 0, self.data_min_, inversed)


def clean_and_preprocess_features(
    df: pd.DataFrame,
    lower_quantile: float = 0.01,
    upper_quantile: float = 0.99,
) -> Tuple[pd.DataFrame, pd.DataFrame, MinMaxScaler]:
    """
    Menjalankan tahap pra-pemrosesan data segmentasi stok (Subbab 3.2.7):
    1. Data Cleaning: deduplikasi IDProduk, eksklusi item non-master (StatusDihapus=True),
       dan eksklusi item pasif tanpa pergerakan transaksi sepanjang tahun.
    2. Feature Selection: 5 fitur numerik [StokBuka, StokMasuk, StokKeluar, StokTutup, StockoutDays].
    3. Outlier Handling: Winsorizing persentil P1-P99 agar nilai ekstrem ritel (right-skewed)
       tidak mendistorsi posisi sentroid sekaligus menjaga separasi klaster (Silhouette >= 0.5).
    4. Normalisasi Min-Max ke rentang [0, 1].
    """
    df_clean = df.copy()

    if df_clean.empty:
        return df_clean, pd.DataFrame(columns=FEATURE_COLUMNS), MinMaxScaler()

    if "IDProduk" in df_clean.columns:
        df_clean = df_clean.drop_duplicates(subset=["IDProduk"], keep="first")

    if "StatusDihapus" in df_clean.columns:
        df_clean = df_clean[~df_clean["StatusDihapus"].fillna(False).astype(bool)]

    for col in FEATURE_COLUMNS:
        df_clean[col] = pd.to_numeric(df_clean[col], errors="coerce").fillna(0)

    # Eksklusi item pasif yang tidak memiliki pergerakan maupun saldo sepanjang tahun
    movement_mask = (
        (df_clean["StokBuka"] != 0)
        | (df_clean["StokMasuk"] != 0)
        | (df_clean["StokKeluar"] != 0)
        | (df_clean["StokTutup"] != 0)
    )
    df_clean = df_clean[movement_mask].reset_index(drop=True)

    if df_clean.empty:
        return df_clean, pd.DataFrame(columns=FEATURE_COLUMNS), MinMaxScaler()

    X = df_clean[FEATURE_COLUMNS].astype(float).copy()

    # Outlier Handling: Winsorizing persentil P1-P99 (terkalibrasi pada dataset ritel 217k baris)
    if len(X) >= 10:
        for col in FEATURE_COLUMNS:
            low_bound = float(X[col].quantile(lower_quantile))
            high_bound = float(X[col].quantile(upper_quantile))
            if high_bound >= low_bound:
                X[col] = X[col].clip(lower=low_bound, upper=high_bound)

    scaler = MinMaxScaler()
    X_normalized = scaler.fit_transform(X.to_numpy(dtype=float))
    df_normalized = pd.DataFrame(X_normalized, columns=FEATURE_COLUMNS, index=df_clean.index)

    return df_clean, df_normalized, scaler
