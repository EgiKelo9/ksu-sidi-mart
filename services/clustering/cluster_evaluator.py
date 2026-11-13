import numpy as np
import pandas as pd
from typing import Dict, Any


def silhouette_score(X: np.ndarray, labels: np.ndarray, sample_size: int = 10_000, random_state: int = 42) -> float:
    """
    Silhouette Coefficient — implementasi numpy murni.

    Jika n_samples > sample_size, lakukan random sub-sampling untuk efisiensi
    (mengikuti perilaku sklearn dengan parameter sample_size).
    Kompleksitas setelah sampling: O(sample_size² × n_features).

    Formula per sampel:
        s(i) = (b(i) - a(i)) / max(a(i), b(i))
    di mana:
        a(i) = rata-rata jarak intra-cluster (ke sesama anggota klaster i)
        b(i) = rata-rata jarak minimum ke klaster tetangga terdekat
    """
    n = len(X)
    if n > sample_size:
        rng = np.random.default_rng(random_state)
        idx = rng.choice(n, size=sample_size, replace=False)
        X = X[idx]
        labels = labels[idx]
        n = sample_size

    unique_labels = np.unique(labels)
    sil = np.empty(n, dtype=float)

    for i in range(n):
        same_mask = labels == labels[i]
        same_mask[i] = False   # exclude self
        n_same = same_mask.sum()

        if n_same == 0:
            sil[i] = 0.0
            continue

        a_i = np.sum(np.linalg.norm(X[same_mask] - X[i], axis=1)) / n_same

        b_i = np.inf
        for c in unique_labels:
            if c == labels[i]:
                continue
            other = X[labels == c]
            mean_dist = np.mean(np.linalg.norm(other - X[i], axis=1))
            if mean_dist < b_i:
                b_i = mean_dist

        denom = max(a_i, b_i)
        sil[i] = (b_i - a_i) / denom if denom > 0 else 0.0

    return float(np.mean(sil))


def davies_bouldin_score(X: np.ndarray, labels: np.ndarray) -> float:
    """
    Davies-Bouldin Index — implementasi numpy murni.
    Setara dengan sklearn.metrics.davies_bouldin_score.

    Formula:
        DB = (1/k) × Σ_i max_{j≠i} [ (s_i + s_j) / d(c_i, c_j) ]
    di mana:
        s_i       = rata-rata jarak Euclidean intra-cluster ke sentroid i
        d(c_i, c_j) = jarak Euclidean antar sentroid i dan j
    """
    unique_labels = np.unique(labels)
    k = len(unique_labels)

    centroids = np.array([X[labels == c].mean(axis=0) for c in unique_labels])
    s = np.array([
        np.mean(np.linalg.norm(X[labels == unique_labels[i]] - centroids[i], axis=1))
        for i in range(k)
    ])

    db_per_cluster = []
    for i in range(k):
        max_ratio = 0.0
        for j in range(k):
            if i == j:
                continue
            d_ij = np.linalg.norm(centroids[i] - centroids[j])
            if d_ij == 0:
                continue
            ratio = (s[i] + s[j]) / d_ij
            if ratio > max_ratio:
                max_ratio = ratio
        db_per_cluster.append(max_ratio)

    return float(np.mean(db_per_cluster))


def evaluate_clustering_quality(
    X_normalized: pd.DataFrame, cluster_labels: pd.Series
) -> Dict[str, Any]:
    """
    Menghitung metrik validitas internal kualitas klasterisasi:
    1. Silhouette Coefficient (S): range [-1, 1], semakin mendekati +1 semakin baik
    2. Davies-Bouldin Index (DBI): range [0, inf), semakin mendekati 0 semakin optimal
    """
    n_labels = cluster_labels.nunique()
    if n_labels < 2:
        return {
            "silhouette_score": None,
            "davies_bouldin_index": None,
            "error": "Klasterisasi menghasilkan kurang dari 2 kelompok.",
        }

    X_arr = X_normalized.to_numpy() if hasattr(X_normalized, "to_numpy") else np.array(X_normalized)
    labels_arr = cluster_labels.to_numpy() if hasattr(cluster_labels, "to_numpy") else np.array(cluster_labels)

    s_score = silhouette_score(X_arr, labels_arr)
    dbi_score = davies_bouldin_score(X_arr, labels_arr)

    return {
        "silhouette_score": round(s_score, 4),
        "davies_bouldin_index": round(dbi_score, 4),
        "cluster_counts": cluster_labels.value_counts().to_dict(),
    }
