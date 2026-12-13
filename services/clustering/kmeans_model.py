import json
from typing import Any, Dict, List, Optional, Tuple

import numpy as np
import pandas as pd
from psycopg2.extras import execute_values

from services.clustering.preprocessing import FEATURE_COLUMNS, MinMaxScaler
from services.config.db_connection import get_psycopg2_connection

FSN_DISPLAY_ORDER = ["Fast-Moving", "Slow-Moving", "Non-Moving"]


class KMeans:
    """
    K-Means Clustering — implementasi NumPy murni merujuk pada referensi kode
    sklearn.cluster.KMeans:
    - init         : 'k-means++'
    - algorithm    : 'lloyd' (iterasi penuh tervectorisasi)
    - n_init       : 10 (multi-run independen, pilih inertia / WCSS terendah)
    - max_iter     : 300
    - tol          : 1e-4 (toleransi relatif terhadap varians data)
    - random_state : 42
    """

    def __init__(
        self,
        n_clusters: int = 3,
        n_init: int = 10,
        max_iter: int = 300,
        tol: float = 1e-4,
        random_state: int = 42,
    ) -> None:
        self.n_clusters = n_clusters
        self.n_init = n_init
        self.max_iter = max_iter
        self.tol = tol
        self.random_state = random_state

        self.cluster_centers_: np.ndarray | None = None
        self.labels_: np.ndarray | None = None
        self.inertia_: float | None = None
        self.n_iter_: int | None = None

    def _init_centroids_pp(self, X: np.ndarray, rng: np.random.Generator) -> np.ndarray:
        n_samples = len(X)
        first_idx = int(rng.integers(0, n_samples))
        centroids = [X[first_idx].copy()]

        for _ in range(1, self.n_clusters):
            dists_sq = np.sum(
                (X[:, np.newaxis, :] - np.array(centroids)[np.newaxis, :, :]) ** 2,
                axis=2,
            ).min(axis=1)

            total = float(dists_sq.sum())
            probs = dists_sq / total if total > 0.0 else np.ones(n_samples) / n_samples
            idx = int(rng.choice(n_samples, p=probs))
            centroids.append(X[idx].copy())

        return np.array(centroids, dtype=float)

    def _assign(self, X: np.ndarray, centroids: np.ndarray) -> np.ndarray:
        dists_sq = np.sum(
            (X[:, np.newaxis, :] - centroids[np.newaxis, :, :]) ** 2,
            axis=2,
        )
        return np.argmin(dists_sq, axis=1)

    def _update(self, X: np.ndarray, labels: np.ndarray, centroids: np.ndarray) -> np.ndarray:
        new_centroids = np.empty_like(centroids)
        for k in range(self.n_clusters):
            mask = labels == k
            if int(mask.sum()) == 0:
                dists_sq = np.sum(
                    (X[:, np.newaxis, :] - centroids[np.newaxis, :, :]) ** 2,
                    axis=2,
                ).min(axis=1)
                new_centroids[k] = X[int(np.argmax(dists_sq))].copy()
            else:
                new_centroids[k] = X[mask].mean(axis=0)
        return new_centroids

    def _inertia(self, X: np.ndarray, labels: np.ndarray, centroids: np.ndarray) -> float:
        total = 0.0
        for k in range(self.n_clusters):
            mask = labels == k
            if int(mask.sum()) > 0:
                total += float(np.sum((X[mask] - centroids[k]) ** 2))
        return total

    def _single_run(
        self,
        X: np.ndarray,
        rng: np.random.Generator,
        abs_tol: float,
    ) -> Tuple[np.ndarray, np.ndarray, float, int]:
        centroids = self._init_centroids_pp(X, rng)
        n_iter = 0
        for i in range(self.max_iter):
            n_iter = i + 1
            labels = self._assign(X, centroids)
            new_centroids = self._update(X, labels, centroids)

            shift = float(np.linalg.norm(new_centroids - centroids, ord="fro"))
            centroids = new_centroids
            if shift <= abs_tol:
                break
        labels = self._assign(X, centroids)
        return centroids, labels, self._inertia(X, labels, centroids), n_iter

    def fit_predict(self, X: np.ndarray) -> np.ndarray:
        """Jalankan n_init run k-means++, simpan konfigurasi dengan WCSS (inertia) terendah."""
        X_arr = np.asarray(X, dtype=float)
        if len(X_arr) < self.n_clusters:
            raise ValueError(
                f"Jumlah sampel ({len(X_arr)}) lebih kecil dari jumlah klaster ({self.n_clusters})."
            )

        abs_tol = float(self.tol * np.var(X_arr) * X_arr.shape[1])
        rng = np.random.default_rng(self.random_state)

        best_inertia = np.inf
        best_centroids = None
        best_labels = None
        best_n_iter = 0

        for _ in range(self.n_init):
            centroids, labels, inertia, n_iter = self._single_run(X_arr, rng, abs_tol)
            if inertia < best_inertia:
                best_inertia = inertia
                best_centroids = centroids.copy()
                best_labels = labels.copy()
                best_n_iter = n_iter

        self.cluster_centers_ = best_centroids
        self.labels_ = best_labels
        self.inertia_ = float(best_inertia)
        self.n_iter_ = int(best_n_iter)
        return best_labels


def extract_centroids(
    kmeans: KMeans,
    cluster_mapping: Dict[int, str],
    scaler: Optional[MinMaxScaler] = None,
) -> Tuple[List[Dict[str, Any]], List[Dict[str, Any]]]:
    """Menyusun koordinat sentroid 5 fitur dalam skala ternormalisasi (0-1) dan skala asli."""
    assert kmeans.cluster_centers_ is not None
    centers_norm = kmeans.cluster_centers_
    centers_orig = scaler.inverse_transform(centers_norm) if scaler is not None else centers_norm

    label_to_idx = {label: idx for idx, label in cluster_mapping.items()}

    def _build_rows(matrix: np.ndarray, decimals: int) -> List[Dict[str, Any]]:
        rows = []
        for label in FSN_DISPLAY_ORDER:
            idx = label_to_idx.get(label)
            if idx is None:
                continue
            vec = matrix[idx]
            rows.append({
                "klaster": label,
                "stokBuka": round(float(vec[0]), decimals),
                "stokMasuk": round(float(vec[1]), decimals),
                "stokKeluar": round(float(vec[2]), decimals),
                "stokTutup": round(float(vec[3]), decimals),
                "stockoutDays": round(float(vec[4]), decimals),
            })
        return rows

    return _build_rows(centers_norm, 4), _build_rows(centers_orig, 2)


def run_fsn_kmeans(
    df_normalized: pd.DataFrame,
    scaler: Optional[MinMaxScaler] = None,
    n_clusters: int = 3,
    n_init: int = 10,
) -> Tuple[KMeans, pd.Series, Dict[int, str], List[Dict[str, Any]], List[Dict[str, Any]]]:
    """
    Menjalankan Multi-Run K-Means Clustering (k=3, n_init=10) secara manual NumPy
    dan memetakan ketiga klaster ke label FSN berdasarkan nilai sentroid StokKeluar:
    - Non-Moving  : sentroid StokKeluar terendah
    - Slow-Moving : sentroid StokKeluar menengah
    - Fast-Moving : sentroid StokKeluar tertinggi
    """
    if len(df_normalized) < n_clusters:
        raise ValueError(
            f"Data belum cukup untuk klasterisasi FSN (ditemukan {len(df_normalized)} item aktif, minimal {n_clusters} item)."
        )

    kmeans = KMeans(n_clusters=n_clusters, n_init=n_init, random_state=42)
    raw_labels = kmeans.fit_predict(df_normalized[FEATURE_COLUMNS].to_numpy(dtype=float))

    stok_keluar_idx = FEATURE_COLUMNS.index("StokKeluar")
    centroids = kmeans.cluster_centers_
    assert centroids is not None

    centroid_scores = [(idx, float(centroids[idx][stok_keluar_idx])) for idx in range(n_clusters)]
    centroid_scores.sort(key=lambda pair: pair[1])

    cluster_mapping: Dict[int, str] = {
        centroid_scores[0][0]: "Non-Moving",
        centroid_scores[1][0]: "Slow-Moving",
        centroid_scores[2][0]: "Fast-Moving",
    }

    mapped_labels = pd.Series(
        [cluster_mapping[int(label)] for label in raw_labels],
        index=df_normalized.index,
        name="Klaster",
    )

    sentroid_norm, sentroid_orig = extract_centroids(kmeans, cluster_mapping, scaler)
    return kmeans, mapped_labels, cluster_mapping, sentroid_norm, sentroid_orig


def save_clustering_results(
    df_clean: pd.DataFrame,
    mapped_labels: pd.Series,
    kmeans: KMeans,
    eval_metrics: Dict[str, Any],
    sentroid_normalized: List[Dict[str, Any]],
    sentroid_original: List[Dict[str, Any]],
    year: int,
) -> Dict[str, Any]:
    """
    Menyimpan hasil segmentasi per item ke tabel segmentasi_stok serta metrik
    evaluasi dan sentroid ke tabel evaluasi_klaster dalam satu transaksi atomik.
    """
    counts = eval_metrics.get("cluster_counts", {})
    fast_cnt = int(counts.get("Fast-Moving", 0))
    slow_cnt = int(counts.get("Slow-Moving", 0))
    non_cnt = int(counts.get("Non-Moving", 0))

    seg_records = [
        (
            int(id_prod),
            int(year),
            int(round(float(sb))),
            int(round(float(sm))),
            int(round(float(sk))),
            int(round(float(st))),
            int(round(float(so))),
            str(klaster),
        )
        for id_prod, sb, sm, sk, st, so, klaster in zip(
            df_clean["IDProduk"],
            df_clean["StokBuka"],
            df_clean["StokMasuk"],
            df_clean["StokKeluar"],
            df_clean["StokTutup"],
            df_clean["StockoutDays"],
            mapped_labels,
        )
    ]

    conn = None
    try:
        conn = get_psycopg2_connection()
        with conn.cursor() as cur:
            cur.execute('DELETE FROM "segmentasi_stok" WHERE "Tahun" = %s;', (int(year),))

            if seg_records:
                execute_values(
                    cur,
                    """
                    INSERT INTO "segmentasi_stok" (
                        "IDProduk", "Tahun", "StokBuka", "StokMasuk",
                        "StokKeluar", "StokTutup", "StockoutDays", "Klaster"
                    )
                    VALUES %s;
                    """,
                    seg_records,
                    page_size=2000,
                )

            cur.execute(
                """
                INSERT INTO "evaluasi_klaster" (
                    "Tahun", "TotalItemAktif", "JumlahFastMoving", "JumlahSlowMoving",
                    "JumlahNonMoving", "SilhouetteScore", "DaviesBouldinIndex", "Wcss",
                    "NInit", "IsValid", "SentroidNormalized", "SentroidOriginal", "EvaluatedAt"
                )
                VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s::jsonb, %s::jsonb, CURRENT_TIMESTAMP)
                ON CONFLICT ("Tahun") DO UPDATE
                SET "TotalItemAktif" = EXCLUDED."TotalItemAktif",
                    "JumlahFastMoving" = EXCLUDED."JumlahFastMoving",
                    "JumlahSlowMoving" = EXCLUDED."JumlahSlowMoving",
                    "JumlahNonMoving" = EXCLUDED."JumlahNonMoving",
                    "SilhouetteScore" = EXCLUDED."SilhouetteScore",
                    "DaviesBouldinIndex" = EXCLUDED."DaviesBouldinIndex",
                    "Wcss" = EXCLUDED."Wcss",
                    "NInit" = EXCLUDED."NInit",
                    "IsValid" = EXCLUDED."IsValid",
                    "SentroidNormalized" = EXCLUDED."SentroidNormalized",
                    "SentroidOriginal" = EXCLUDED."SentroidOriginal",
                    "EvaluatedAt" = CURRENT_TIMESTAMP;
                """,
                (
                    int(year),
                    int(len(df_clean)),
                    fast_cnt,
                    slow_cnt,
                    non_cnt,
                    eval_metrics.get("silhouette_score"),
                    eval_metrics.get("davies_bouldin_index"),
                    round(float(kmeans.inertia_ or 0.0), 6),
                    int(kmeans.n_init),
                    bool(eval_metrics.get("is_valid", False)),
                    json.dumps(sentroid_normalized),
                    json.dumps(sentroid_original),
                ),
            )

        conn.commit()
        return {
            "saved_rows": len(seg_records),
            "year": int(year),
        }
    except Exception:
        if conn is not None:
            conn.rollback()
        raise
    finally:
        if conn is not None:
            conn.close()
