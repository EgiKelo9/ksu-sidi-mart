import argparse
import json
import math
import sys
import time
from pathlib import Path
from typing import Any, Dict, List

root_dir = Path(__file__).resolve().parent.parent
if str(root_dir) not in sys.path:
    sys.path.insert(0, str(root_dir))

import numpy as np
import pandas as pd

from services.clustering.cluster_evaluator import evaluate_clustering_quality
from services.clustering.cross_fact_aggregator import execute_cross_fact_aggregation
from services.clustering.kmeans_model import run_fsn_kmeans, save_clustering_results
from services.clustering.preprocessing import clean_and_preprocess_features
from services.etl.data_enrichment import enrich_transaction_data, parse_id_number
from services.etl.void_detector import detect_void_transactions
from services.etl.warehouse_loader import check_file_duplicate, load_to_data_warehouse
from services.extractor.pdf_parser import calculate_sha256, extract_pdf_tables
from services.extractor.schema_validator import validate_pdf_magic_bytes


def sanitize_value(v: Any) -> Any:
    """Mengubah nilai NaN/NaT/NumPy scalar ke tipe Python standar agar valid JSON RFC 8259."""
    if v is None:
        return None
    if isinstance(v, (np.bool_, bool)):
        return bool(v)
    if isinstance(v, (np.integer, int)):
        return int(v)
    if isinstance(v, (np.floating, float)):
        f = float(v)
        return None if (math.isnan(f) or math.isinf(f)) else f
    if pd.isna(v):
        return None
    return v


def sanitize_records(records: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
    """Membersihkan seluruh nilai dalam daftar record menjadi JSON-safe."""
    return [{k: sanitize_value(v) for k, v in r.items()} for r in records]


def _select_preview_rows(df: pd.DataFrame, limit: int = 100) -> pd.DataFrame:
    """
    Memilih hingga `limit` baris pratinjau dengan memprioritaskan tampilan sampel
    baris normal, baris Void, dan baris stok negatif (QTY < 0) agar anomali terlihat di UI.
    """
    if len(df) <= limit:
        return df

    qty_num = df["QTY"].apply(parse_id_number) if "QTY" in df.columns else pd.Series([None] * len(df))
    void_idx = df.index[df["Void"].fillna(False).astype(bool)].tolist()[:20]
    neg_idx = df.index[qty_num.notna() & (qty_num < 0)].tolist()[:20]

    chosen = set(void_idx) | set(neg_idx)
    remaining = limit - len(chosen)
    if remaining > 0:
        for idx in df.index:
            if idx not in chosen:
                chosen.add(idx)
                remaining -= 1
                if remaining <= 0:
                    break

    return df.loc[sorted(chosen)]


def _extract_sample_item_label(df: pd.DataFrame) -> str:
    """Menyusun label item sampel pertama yang aktif untuk tampilan pratinjau."""
    if df.empty:
        return ""
    active = df[~df["STATUS_DIHAPUS"].fillna(False).astype(bool)] if "STATUS_DIHAPUS" in df.columns else df
    row = active.iloc[0] if not active.empty else df.iloc[0]
    barcode = str(row.get("KODE_ITEM") or "").strip()
    nama = str(row.get("NAMA_PRODUK") or "Tidak Diketahui").strip()
    kat = str(row.get("KATEGORI") or "-").strip()
    sat = str(row.get("SATUAN") or "-").strip()
    return f"Item: {barcode} - {nama} ({kat} - {sat})"


def _build_preview_items_and_anomalies(
    df: pd.DataFrame,
    max_items: int = 60,
    max_rows_per_item: int = 50,
    max_anomalies: int = 120,
) -> Dict[str, Any]:
    """Mengelompokkan baris pratinjau per produk unik dan menyusun daftar baris anomali."""
    if df.empty:
        return {"items": [], "total_items": 0, "anomaly_rows": []}

    qty_series = df["QTY"].apply(parse_id_number) if "QTY" in df.columns else pd.Series([None] * len(df))
    void_series = df["Void"].fillna(False).astype(bool) if "Void" in df.columns else pd.Series([False] * len(df))
    neg_series = (~void_series) & qty_series.notna() & (qty_series < 0)

    anomaly_mask = void_series | neg_series
    anomaly_df = df.loc[anomaly_mask].head(max_anomalies)
    anomaly_rows = sanitize_records(anomaly_df.to_dict(orient="records"))

    key_col = df["KODE_ITEM"].fillna("").astype(str).str.strip() if "KODE_ITEM" in df.columns else pd.Series(["ITEM"] * len(df))
    unique_keys = list(dict.fromkeys(key_col.tolist()))
    total_items = len(unique_keys)

    grouped_items: List[Dict[str, Any]] = []
    for key in unique_keys[:max_items]:
        sub_mask = key_col == key
        sub_df = df.loc[sub_mask]
        first = sub_df.iloc[0]
        barcode = str(first.get("KODE_ITEM") or "").strip()
        nama = str(first.get("NAMA_PRODUK") or "Tidak Diketahui").strip()
        kat = str(first.get("KATEGORI") or "-").strip()
        sat = str(first.get("SATUAN") or "-").strip()
        label = f"{barcode} - {nama} ({kat} - {sat})" if barcode else f"{nama} ({kat} - {sat})"

        sub_void = int(void_series.loc[sub_mask].sum())
        sub_neg = int(neg_series.loc[sub_mask].sum())

        grouped_items.append({
            "key": barcode or nama,
            "label": label,
            "kode_item": barcode,
            "nama_produk": nama,
            "kategori": kat,
            "satuan": sat,
            "row_count": int(len(sub_df)),
            "void_count": sub_void,
            "negative_qty_count": sub_neg,
            "rows": sanitize_records(sub_df.head(max_rows_per_item).to_dict(orient="records")),
        })

    return {
        "items": grouped_items,
        "total_items": total_items,
        "anomaly_rows": anomaly_rows,
    }


def handle_preview(file_paths: List[str], max_pages: int = 25) -> None:
    """Menangani ekstraksi pratinjau PDF (tunggal/batch), cek deduplikasi, dan deteksi anomali."""
    file_summaries: List[Dict[str, Any]] = []
    duplicate_files: List[str] = []
    preview_dfs: List[pd.DataFrame] = []
    total_pages_all = 0
    sampled_pages_all = 0
    is_sampled_any = False
    total_rows_all = 0
    total_void = 0
    total_negative_qty = 0

    for fp in file_paths:
        res = extract_pdf_tables(fp, max_pages=max_pages, use_multiprocessing=False)
        if not res["success"]:
            error_payload = {
                "success": False,
                "file_name": Path(fp).name,
                "error": res.get("error", "Gagal mengekstrak berkas PDF."),
            }
            if res.get("missing_columns"):
                error_payload["missing_columns"] = res["missing_columns"]
            print(json.dumps(error_payload))
            sys.exit(1)

        df = detect_void_transactions(res["dataframe"])
        file_hash = res["file_hash"]
        dup_info = check_file_duplicate(file_hash)
        is_dup = dup_info is not None
        if is_dup:
            duplicate_files.append(Path(fp).name)

        qty_num = df["QTY"].apply(parse_id_number) if "QTY" in df.columns else pd.Series([None] * len(df))
        void_cnt = int(df["Void"].fillna(False).astype(bool).sum())
        neg_cnt = int((qty_num.notna() & (qty_num < 0)).sum())

        total_pages_all += int(res.get("total_pages", 0))
        sampled_pages_all += int(res.get("sampled_pages", 0))
        is_sampled_any = is_sampled_any or bool(res.get("is_sampled", False))
        total_rows_all += len(df)
        total_void += void_cnt
        total_negative_qty += neg_cnt

        file_summaries.append({
            "file_name": Path(fp).name,
            "file_hash": file_hash,
            "size_bytes": int(Path(fp).stat().st_size),
            "total_pages": int(res.get("total_pages", 0)),
            "sampled_pages": int(res.get("sampled_pages", 0)),
            "rows_previewed": len(df),
            "void_count": void_cnt,
            "negative_qty_count": neg_cnt,
            "is_duplicate": is_dup,
            "duplicate_existing_name": dup_info["nama_file"] if dup_info else None,
            "duplicate_uploaded_at": dup_info["tanggal_unggah"] if dup_info else None,
        })
        preview_dfs.append(df)

    combined_df = pd.concat(preview_dfs, ignore_index=True) if preview_dfs else pd.DataFrame()
    selected_df = _select_preview_rows(combined_df, limit=100)
    clean_records = sanitize_records(selected_df.to_dict(orient="records"))
    grouped_meta = _build_preview_items_and_anomalies(combined_df)

    output = {
        "success": True,
        "file_hash": file_summaries[0]["file_hash"] if len(file_summaries) == 1 else "",
        "is_duplicate": len(duplicate_files) > 0,
        "duplicate_files": duplicate_files,
        "files": file_summaries,
        "total_pages": total_pages_all,
        "sampled_pages": sampled_pages_all,
        "is_sampled": is_sampled_any,
        "total_rows": total_rows_all,
        "total_items": grouped_meta["total_items"],
        "failed_count": 0,
        "void_count": total_void,
        "negative_qty_count": total_negative_qty,
        "sample_item_label": _extract_sample_item_label(combined_df),
        "preview_rows": clean_records,
        "preview_items": grouped_meta["items"],
        "anomaly_rows": grouped_meta["anomaly_rows"],
    }
    print(json.dumps(output))


def run_clustering_pipeline(year: int = 2024) -> Dict[str, Any]:
    """
    Menjalankan agregasi 5 fitur lintas fakta, pra-pemrosesan, Multi-Run K-Means manual NumPy,
    evaluasi Silhouette & DBI, serta penyimpanan atomik ke segmentasi_stok & evaluasi_klaster.
    """
    df_raw = execute_cross_fact_aggregation(year)
    if df_raw.empty:
        return {
            "success": True,
            "clustering_status": "insufficient_data",
            "year": int(year),
            "total_items_clustered": 0,
            "message": f"Belum ada data transaksi aktif pada tahun {year} untuk klasterisasi.",
        }

    df_clean, df_norm, scaler = clean_and_preprocess_features(df_raw)
    if len(df_clean) < 3:
        return {
            "success": True,
            "clustering_status": "insufficient_data",
            "year": int(year),
            "total_items_clustered": int(len(df_clean)),
            "message": (
                f"Data transaksi tersimpan di Data Warehouse, namun hanya ditemukan {len(df_clean)} item aktif "
                f"pada tahun {year} (minimal 3 item untuk membentuk 3 klaster FSN)."
            ),
        }

    kmeans, mapped_labels, cluster_mapping, sentroid_norm, sentroid_orig = run_fsn_kmeans(
        df_norm,
        scaler=scaler,
        n_clusters=3,
        n_init=10,
    )
    eval_metrics = evaluate_clustering_quality(df_norm, mapped_labels)

    save_clustering_results(
        df_clean=df_clean,
        mapped_labels=mapped_labels,
        kmeans=kmeans,
        eval_metrics=eval_metrics,
        sentroid_normalized=sentroid_norm,
        sentroid_original=sentroid_orig,
        year=year,
    )

    return {
        "success": True,
        "clustering_status": "completed",
        "year": int(year),
        "total_items_clustered": int(len(df_clean)),
        "wcss": round(float(kmeans.inertia_ or 0.0), 6),
        "evaluation": eval_metrics,
        "cluster_mapping": {str(k): v for k, v in cluster_mapping.items()},
        "sentroid_normalized": sentroid_norm,
        "sentroid_original": sentroid_orig,
    }


def handle_commit(file_paths: List[str], skip_clustering: bool = False) -> None:
    """Menjalankan ETL penuh untuk satu/banyak PDF ke DW, lalu otomatis memicu K-Means Clustering."""
    t_start = time.perf_counter()
    file_results: List[Dict[str, Any]] = []
    years_affected_set = set()
    total_extracted = 0
    total_sales = 0
    total_stocks = 0

    for fp in file_paths:
        is_pdf, magic_err = validate_pdf_magic_bytes(fp)
        if not is_pdf:
            print(json.dumps({"success": False, "file_name": Path(fp).name, "error": magic_err}))
            sys.exit(1)

        early_hash = calculate_sha256(fp)
        dup_info = check_file_duplicate(early_hash)
        if dup_info is not None:
            print(json.dumps({
                "success": False,
                "is_duplicate": True,
                "file_name": Path(fp).name,
                "error": f"Berkas '{Path(fp).name}' sudah pernah diunggah dan tersimpan sebelumnya sebagai '{dup_info['nama_file']}'. Duplikasi dicegah.",
            }))
            sys.exit(1)

        res = extract_pdf_tables(fp, max_pages=None, use_multiprocessing=True)
        if not res["success"]:
            error_payload = {
                "success": False,
                "file_name": Path(fp).name,
                "error": res.get("error", "Gagal mengekstrak berkas PDF."),
            }
            if res.get("missing_columns"):
                error_payload["missing_columns"] = res["missing_columns"]
            print(json.dumps(error_payload))
            sys.exit(1)

        df = res["dataframe"]
        df = detect_void_transactions(df)
        df = enrich_transaction_data(df)

        file_metadata = {
            "filename": Path(fp).name,
            "file_hash": res["file_hash"],
            "size_bytes": int(Path(fp).stat().st_size),
        }

        load_res = load_to_data_warehouse(df, file_metadata)
        if not load_res.get("success"):
            print(json.dumps(load_res))
            sys.exit(1)

        file_results.append(load_res)
        total_extracted += int(load_res.get("rows_extracted", 0))
        total_sales += int(load_res.get("sale_rows_loaded", 0))
        total_stocks += int(load_res.get("stock_rows_loaded", 0))
        for y in load_res.get("years_affected", []):
            years_affected_set.add(int(y))

    years_affected = sorted(years_affected_set)
    clustering_results: List[Dict[str, Any]] = []

    if not skip_clustering:
        for y in years_affected:
            clustering_results.append(run_clustering_pipeline(y))

    elapsed = round(time.perf_counter() - t_start, 2)
    output = {
        "success": True,
        "files": file_results,
        "rows_extracted": total_extracted,
        "sale_rows_loaded": total_sales,
        "stock_rows_loaded": total_stocks,
        "years_affected": years_affected,
        "clustering_results": clustering_results,
        "elapsed_seconds": elapsed,
        "message": "Pipeline ETL dan segmentasi stok K-Means berhasil dijalankan.",
    }
    print(json.dumps(output))


def handle_clustering(year: int = 2024) -> None:
    """Menjalankan pipeline clustering K-Means dan menyimpannya ke PostgreSQL."""
    try:
        result = run_clustering_pipeline(year)
        print(json.dumps(result))
    except Exception as exc:
        print(json.dumps({"success": False, "error": str(exc)}))
        sys.exit(1)


def _resolve_file_args(args: argparse.Namespace) -> List[str]:
    paths: List[str] = []
    if getattr(args, "file", None):
        paths.append(args.file)
    if getattr(args, "files", None):
        paths.extend(args.files)
    if not paths:
        print(json.dumps({"success": False, "error": "Argumen --file atau --files wajib diberikan."}))
        sys.exit(1)
    return paths


def main() -> None:
    parser = argparse.ArgumentParser(description="KSU SIDI Mart BI Data Processing & ML CLI Engine")
    subparsers = parser.add_subparsers(dest="command", required=True)

    preview_p = subparsers.add_parser("preview", help="Ekstraksi pratinjau PDF (tunggal/batch)")
    preview_p.add_argument("--file", help="Path ke 1 file PDF")
    preview_p.add_argument("--files", nargs="+", help="Daftar path file PDF (batch)")
    preview_p.add_argument("--max-pages", type=int, default=25, help="Batas halaman sampel pratinjau")

    commit_p = subparsers.add_parser("commit", help="Commit data PDF ke Data Warehouse & jalankan K-Means")
    commit_p.add_argument("--file", help="Path ke 1 file PDF")
    commit_p.add_argument("--files", nargs="+", help="Daftar path file PDF (batch)")
    commit_p.add_argument("--skip-clustering", action="store_true", help="Lewati pemicu K-Means otomatis")

    cluster_p = subparsers.add_parser("cluster", help="Jalankan K-Means Clustering & simpan ke PostgreSQL")
    cluster_p.add_argument("--year", type=int, default=2024, help="Tahun kalender agregasi")

    args = parser.parse_args()

    if args.command == "preview":
        handle_preview(_resolve_file_args(args), max_pages=args.max_pages)
    elif args.command == "commit":
        handle_commit(_resolve_file_args(args), skip_clustering=args.skip_clustering)
    elif args.command == "cluster":
        handle_clustering(args.year)


if __name__ == "__main__":
    main()
