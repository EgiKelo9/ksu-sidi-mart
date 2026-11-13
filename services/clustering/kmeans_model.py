import numpy as np
import pandas as pd
from typing import Tuple, Dict


class KMeans:
    """
    K-Means Clustering — implementasi numpy murni.
    - init         : 'k-means++'
    - algorithm    : 'lloyd' (full iteration, vectorized)
    - n_init       : 10 (jumlah run independen, pilih inertia terendah)
    - max_iter     : 300
    - tol          : 1e-4 (relative tolerance terhadap variance data, identik sklearn)
    - random_state : 42

    Atribut publik:
        cluster_centers_ : ndarray (n_clusters, n_features)
        labels_          : ndarray (n_samples,)
        inertia_         : float — sum of squared distances ke sentroid terdekat
        n_iter_          : int   — jumlah iterasi pada run terbaik
    """

    def __init__(self,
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
            # Hitung min-squared-distance setiap titik ke sentroid terdekat yang ada
            # Shape centroids saat ini: (c, d) → broadcast ke (n, c, d)
            dists_sq = np.sum(
                (X[:, np.newaxis, :] - np.array(centroids)[np.newaxis, :, :]) ** 2,
                axis=2
            ).min(axis=1)   # (n_samples,)

            total = dists_sq.sum()
            probs = dists_sq / total if total > 0 else np.ones(n_samples) / n_samples
            idx = int(rng.choice(n_samples, p=probs))
            centroids.append(X[idx].copy())

        return np.array(centroids)   # (n_clusters, n_features)


    def _assign(self, X: np.ndarray, centroids: np.ndarray) -> np.ndarray:
        # (n, k): squared Euclidean distance ke setiap sentroid
        dists_sq = np.sum(
            (X[:, np.newaxis, :] - centroids[np.newaxis, :, :]) ** 2,
            axis=2
        )
        return np.argmin(dists_sq, axis=1)   # (n_samples,)


    def _update(self, X: np.ndarray, labels: np.ndarray, centroids: np.ndarray, rng: np.random.Generator) -> np.ndarray:
        new_centroids = np.empty_like(centroids)
        for k in range(self.n_clusters):
            mask = labels == k
            if mask.sum() == 0:
                dists_sq = np.sum(
                    (X[:, np.newaxis, :] - centroids[np.newaxis, :, :]) ** 2,
                    axis=2
                ).min(axis=1)
                new_centroids[k] = X[np.argmax(dists_sq)].copy()
            else:
                new_centroids[k] = X[mask].mean(axis=0)
        return new_centroids


    def _inertia(self, X: np.ndarray, labels: np.ndarray, centroids: np.ndarray) -> float:
        total = 0.0
        for k in range(self.n_clusters):
            mask = labels == k
            if mask.sum() > 0:
                total += float(np.sum((X[mask] - centroids[k]) ** 2))
        return total


    def _single_run(
        self, X: np.ndarray, rng: np.random.Generator, abs_tol: float
    ) -> Tuple[np.ndarray, np.ndarray, float, int]:
        centroids = self._init_centroids_pp(X, rng)
        n_iter = 0
        for i in range(self.max_iter):
            n_iter = i + 1
            labels = self._assign(X, centroids)
            new_centroids = self._update(X, labels, centroids, rng)

            # Konvergensi: Frobenius norm pergeseran sentroid
            shift = np.linalg.norm(new_centroids - centroids, ord="fro")
            centroids = new_centroids
            if shift < abs_tol:
                break
        labels = self._assign(X, centroids)
        return centroids, labels, self._inertia(X, labels, centroids), n_iter


    def fit_predict(self, X: np.ndarray) -> np.ndarray:
        """
        Jalankan n_init run k-means++, simpan run dengan inertia terendah.
        Return: label klaster integer, shape (n_samples,).
        """
        abs_tol = self.tol * np.var(X) * X.shape[1]

        rng = np.random.default_rng(self.random_state)
        best_inertia = np.inf
        best_centroids = best_labels = best_n_iter = None

        for _ in range(self.n_init):
            centroids, labels, inertia, n_iter = self._single_run(X, rng, abs_tol)
            if inertia < best_inertia:
                best_inertia = inertia
                best_centroids = centroids.copy()
                best_labels = labels.copy()
                best_n_iter = n_iter

        self.cluster_centers_ = best_centroids
        self.labels_ = best_labels
        self.inertia_ = best_inertia
        self.n_iter_ = best_n_iter
        return best_labels


def run_fsn_kmeans(df_normalized: pd.DataFrame, n_clusters: int = 3, n_init: int = 10) -> Tuple[KMeans, pd.Series, Dict[int, str]]:
    """
    Menjalankan Multi-Run K-Means Clustering (k=3, n_init=10)
    dan memetakan ketiga klaster secara otomatis ke label bisnis FSN:
    - Fast-Moving: Sentroid StokKeluar dan StokMasuk tertinggi
    - Slow-Moving: Sentroid pergerakan moderat
    - Non-Moving: Sentroid StokKeluar terendah / mendekati nol
    """
    kmeans = KMeans(n_clusters=n_clusters, n_init=n_init, random_state=42)
    labels = kmeans.fit_predict(df_normalized.to_numpy())

    # Indeks fitur StokKeluar pada array fitur
    stok_keluar_idx = df_normalized.columns.get_loc("StokKeluar")
    centroids = kmeans.cluster_centers_

    # Urutkan klaster berdasarkan nilai sentroid StokKeluar
    centroid_scores = [(idx, centroids[idx][stok_keluar_idx]) for idx in range(n_clusters)]
    centroid_scores.sort(key=lambda x: x[1])  # Ascending: terendah → tertinggi

    # Pemetaan label FSN:
    # Terendah = Non-Moving, Tengah = Slow-Moving, Tertinggi = Fast-Moving
    cluster_mapping: Dict[int, str] = {
        centroid_scores[0][0]: "Non-Moving",
        centroid_scores[1][0]: "Slow-Moving",
        centroid_scores[2][0]: "Fast-Moving",
    }

    mapped_labels = pd.Series(
        [cluster_mapping[label] for label in labels], index=df_normalized.index
    )
    return kmeans, mapped_labels, cluster_mapping
