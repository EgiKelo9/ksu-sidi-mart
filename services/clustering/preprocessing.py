import numpy as np
import pandas as pd
from typing import Tuple, List

FEATURE_COLUMNS: List[str] = [
    "StokBuka",
    "StokMasuk",
    "StokKeluar",
    "StokTutup",
    "StockoutDays"
]


class MinMaxScaler:
    """
    Min-Max Scaler ke rentang [0, 1] — implementasi numpy murni.

    Attributes:
        data_min_  : nilai minimum tiap fitur, shape (n_features,)
        data_max_  : nilai maksimum tiap fitur, shape (n_features,)
        data_range_: data_max_ - data_min_
        scale_     : 1 / data_range_ untuk fitur non-konstan (0.0 untuk fitur konstan)
        min_       : -data_min_ * scale_
    """

    def __init__(self) -> None:
        self.data_min_: np.ndarray | None = None
        self.data_max_: np.ndarray | None = None
        self.data_range_: np.ndarray | None = None
        self.scale_: np.ndarray | None = None
        self.min_: np.ndarray | None = None


    def fit(self, X: np.ndarray) -> "MinMaxScaler":
        self.data_min_ = X.min(axis=0)
        self.data_max_ = X.max(axis=0)
        self.data_range_ = self.data_max_ - self.data_min_
        self.scale_ = np.divide(
            1.0, self.data_range_,
            out=np.zeros_like(self.data_range_, dtype=float),
            where=self.data_range_ != 0
        )
        self.min_ = -self.data_min_ * self.scale_
        return self


    def transform(self, X: np.ndarray) -> np.ndarray:
        if self.scale_ is None:
            raise RuntimeError("Scaler belum di-fit.")
        return X * self.scale_ + self.min_


    def fit_transform(self, X: np.ndarray) -> np.ndarray:
        return self.fit(X).transform(X)


    def inverse_transform(self, X_scaled: np.ndarray) -> np.ndarray:
        if self.scale_ is None:
            raise RuntimeError("Scaler belum di-fit.")
        # Fitur konstan (scale_ == 0) dikembalikan ke data_min_ (tidak ada info skala)
        safe_scale = np.where(self.scale_ == 0, 1.0, self.scale_)
        return (X_scaled - self.min_) / safe_scale


def clean_and_preprocess_features(df: pd.DataFrame) -> Tuple[pd.DataFrame, pd.DataFrame, MinMaxScaler]:
    """
    Menjalankan tahap pra-pemrosesan data segmentasi stok:
    1. Data Cleaning: eksklusi item non-master (StatusDihapus == True) dan item tanpa mutasi
    2. Feature Selection: 5 fitur m = [StokBuka, StokMasuk, StokKeluar, StokTutup, StockoutDays]
    3. Outlier Handling: Capping berdasarkan rentang IQR (Interquartile Range)
    4. Normalisasi Min-Max ke dalam rentang [0, 1]

    Returns:
        (df_cleaned, df_normalized, scaler)
    """
    # Cleaning
    df_clean = df.copy()
    if "StatusDihapus" in df_clean.columns:
        df_clean = df_clean[df_clean["StatusDihapus"] == False]

    # Eksklusi item yang sama sekali tidak memiliki pergerakan sepanjang tahun
    movement_mask = (df_clean["StokBuka"] != 0) | (df_clean["StokMasuk"] != 0) | (df_clean["StokKeluar"] != 0)
    df_clean = df_clean[movement_mask].reset_index(drop=True)

    # Feature Selection & Imputasi
    X = df_clean[FEATURE_COLUMNS].fillna(0).copy()

    # IQR Outlier Handling
    for col in FEATURE_COLUMNS:
        q1 = X[col].quantile(0.25)
        q3 = X[col].quantile(0.75)
        iqr = q3 - q1
        upper_bound = q3 + (1.5 * iqr)
        lower_bound = max(0, q1 - (1.5 * iqr))
        X[col] = X[col].clip(lower=lower_bound, upper=upper_bound)

    # Min-Max Normalization
    scaler = MinMaxScaler()
    X_normalized = scaler.fit_transform(X.to_numpy())
    df_normalized = pd.DataFrame(X_normalized, columns=FEATURE_COLUMNS, index=df_clean.index)

    return df_clean, df_normalized, scaler
