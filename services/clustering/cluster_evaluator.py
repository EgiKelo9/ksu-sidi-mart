import numpy as np
import pandas as pd
from typing import Any, Dict


def silhouette_score(
    X: np.ndarray,
    labels: np.ndarray,
    sample_size: int = 5_000,
    random_state: int = 42,
) -> float:
    """
    Silhouette Coefficient — implementasi NumPy murni tervectorisasi merujuk
    pada referensi sklearn.metrics.silhouette_score (_silhouette_reduce).

    Formula per sampel:
        s(i) = (b(i) - a(i)) / max(a(i), b(i))
    di mana:
        a(i) = rata-rata jarak intra-cluster (ke sesama anggota klaster i)
        b(i) = rata-rata jarak minimum ke klaster tetangga terdekat
    """
    X_arr = np.asarray(X, dtype=float)
    labels_arr = np.asarray(labels)
    n = len(X_arr)

    if n < 2:
        return 0.0

    if n > sample_size:
        rng = np.random.default_rng(random_state)
        idx = rng.choice(n, size=sample_size, replace=False)
        X_arr = X_arr[idx]
        labels_arr = labels_arr[idx]
        n = sample_size

    unique_labels = np.unique(labels_arr)
    if len(unique_labels) < 2:
        return 0.0

    # Pairwise Euclidean distance matrix: ||x - y||^2 = ||x||^2 + ||y||^2 - 2 x.y^T
    sq_norms = np.sum(X_arr ** 2, axis=1, keepdims=True)
    dist_sq = np.maximum(sq_norms + sq_norms.T - 2.0 * (X_arr @ X_arr.T), 0.0)
    dist_matrix = np.sqrt(dist_sq)
    np.fill_diagonal(dist_matrix, 0.0)

    sil = np.zeros(n, dtype=float)
    for c in unique_labels:
        same_mask = labels_arr == c
        count_c = int(same_mask.sum())
        if count_c <= 1:
            sil[same_mask] = 0.0
            continue

        a_vals = dist_matrix[np.ix_(same_mask, same_mask)].sum(axis=1) / (count_c - 1)
        b_vals = np.full(count_c, np.inf, dtype=float)

        for other_c in unique_labels:
            if other_c == c:
                continue
            other_mask = labels_arr == other_c
            mean_other = dist_matrix[np.ix_(same_mask, other_mask)].mean(axis=1)
            b_vals = np.minimum(b_vals, mean_other)

        denom = np.maximum(a_vals, b_vals)
        sil[same_mask] = np.where(denom > 0.0, (b_vals - a_vals) / denom, 0.0)

    return float(np.mean(sil))


def davies_bouldin_score(X: np.ndarray, labels: np.ndarray) -> float:
    """
    Davies-Bouldin Index — implementasi NumPy murni merujuk pada referensi
    sklearn.metrics.davies_bouldin_score.

    Formula:
        DBI = (1/k) * sum_i max_{j != i} [ (S_i + S_j) / d(c_i, c_j) ]
    """
    X_arr = np.asarray(X, dtype=float)
    labels_arr = np.asarray(labels)
    unique_labels = np.unique(labels_arr)
    k = len(unique_labels)

    if k < 2:
        return 0.0

    centroids = np.array([X_arr[labels_arr == c].mean(axis=0) for c in unique_labels])
    dispersions = np.array([
        np.mean(np.linalg.norm(X_arr[labels_arr == unique_labels[i]] - centroids[i], axis=1))
        for i in range(k)
    ])

    centroid_dists = np.linalg.norm(
        centroids[:, np.newaxis, :] - centroids[np.newaxis, :, :],
        axis=2,
    )

    db_per_cluster = []
    for i in range(k):
        max_ratio = 0.0
        for j in range(k):
            if i == j:
                continue
            d_ij = centroid_dists[i, j]
            if d_ij > 0.0:
                ratio = (dispersions[i] + dispersions[j]) / d_ij
                if ratio > max_ratio:
                    max_ratio = ratio
        db_per_cluster.append(max_ratio)

    return float(np.mean(db_per_cluster))


def evaluate_clustering_quality(
    X_normalized: pd.DataFrame,
    cluster_labels: pd.Series,
) -> Dict[str, Any]:
    """
    Menghitung metrik validitas internal kualitas klasterisasi (Subbab 3.3.1):
    1. Silhouette Coefficient (S): target global >= 0.5 (> 0.7 kuat)
    2. Davies-Bouldin Index (DBI): semakin mendekati 0 semakin baik
    """
    n_labels = int(cluster_labels.nunique())
    if n_labels < 2:
        return {
            "silhouette_score": None,
            "davies_bouldin_index": None,
            "is_valid": False,
            "cluster_counts": cluster_labels.value_counts().to_dict(),
            "error": "Klasterisasi menghasilkan kurang dari 2 kelompok.",
        }

    X_arr = X_normalized.to_numpy(dtype=float) if hasattr(X_normalized, "to_numpy") else np.asarray(X_normalized, dtype=float)
    labels_arr = cluster_labels.to_numpy() if hasattr(cluster_labels, "to_numpy") else np.asarray(cluster_labels)

    s_score = silhouette_score(X_arr, labels_arr)
    dbi_score = davies_bouldin_score(X_arr, labels_arr)

    return {
        "silhouette_score": round(s_score, 4),
        "davies_bouldin_index": round(dbi_score, 4),
        "is_valid": bool(s_score >= 0.5),
        "cluster_counts": {str(k): int(v) for k, v in cluster_labels.value_counts().items()},
    }
