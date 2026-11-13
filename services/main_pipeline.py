import sys
import math
from pathlib import Path

root_dir = Path(__file__).resolve().parent.parent
if str(root_dir) not in sys.path:
    sys.path.insert(0, str(root_dir))\

import json
import argparse
from services.extractor.pdf_parser import extract_pdf_tables
from services.etl.void_detector import detect_void_transactions
from services.etl.data_enrichment import enrich_transaction_data
from services.etl.warehouse_loader import load_to_data_warehouse
from services.clustering.cross_fact_aggregator import execute_cross_fact_aggregation
from services.clustering.preprocessing import clean_and_preprocess_features
from services.clustering.kmeans_model import run_fsn_kmeans
from services.clustering.cluster_evaluator import evaluate_clustering_quality


def sanitize_records(records: list) -> list:
    """Mengubah seluruh float('nan') menjadi None agar valid JSON RFC 8259 (null)."""
    for r in records:
        for k, v in r.items():
            if isinstance(v, float) and math.isnan(v):
                r[k] = None
    return records


def handle_preview(file_path: str):
    """Menangani ekstraksi pratinjau tabel PDF dan deteksi awal baris void."""
    res = extract_pdf_tables(file_path)
    if not res["success"]:
        print(json.dumps(res))
        sys.exit(1)
        
    df = res["dataframe"]
    df = detect_void_transactions(df)
    
    # Ambil sampel pratinjau maksimal 100 baris pertama untuk respons cepat
    preview_records = df.head(100).to_dict(orient="records")
    clean_records = sanitize_records(preview_records)

    output = {
        "success": True,
        "file_hash": res["file_hash"],
        "total_rows": len(df),
        "preview_rows": clean_records
    }
    print(json.dumps(output))


def handle_commit(file_path: str):
    """Menjalankan alur penuh ETL dan memuat data ke Data Warehouse."""
    res = extract_pdf_tables(file_path)
    if not res["success"]:
        print(json.dumps(res))
        sys.exit(1)
        
    df = res["dataframe"]
    df = detect_void_transactions(df)
    df = enrich_transaction_data(df)
    
    file_metadata = {
        "filename": Path(file_path).name,
        "file_hash": res["file_hash"],
        "size_bytes": Path(file_path).stat().st_size
    }
    
    load_res = load_to_data_warehouse(df, file_metadata)
    print(json.dumps(load_res))


def handle_clustering(year: int = 2024):
    """Menjalankan pipeline clustering K-Means dan evaluasi kualitas klaster."""
    df_raw = execute_cross_fact_aggregation(year)
    if df_raw.empty:
        print(json.dumps({"success": False, "error": f"Tidak ada data transaksi untuk tahun {year}."}))
        sys.exit(1)
        
    df_clean, df_norm, _ = clean_and_preprocess_features(df_raw)
    kmeans, labels, mapping = run_fsn_kmeans(df_norm)
    eval_metrics = evaluate_clustering_quality(df_norm, labels)
    
    output = {
        "success": True,
        "year": year,
        "total_items_clustered": len(df_clean),
        "evaluation": eval_metrics,
        "cluster_mapping": mapping
    }
    print(json.dumps(output))


def main():
    parser = argparse.ArgumentParser(description="KSU SIDI Mart BI Data Processing & ML CLI Engine")
    subparsers = parser.add_subparsers(dest="command", required=True)
    
    # Subcommand: preview
    preview_p = subparsers.add_parser("preview", help="Ekstraksi pratinjau PDF")
    preview_p.add_argument("--file", required=True, help="Path ke file PDF")
    
    # Subcommand: commit
    commit_p = subparsers.add_parser("commit", help="Commit data PDF ke Data Warehouse")
    commit_p.add_argument("--file", required=True, help="Path ke file PDF")
    
    # Subcommand: cluster
    cluster_p = subparsers.add_parser("cluster", help="Jalankan K-Means Clustering")
    cluster_p.add_argument("--year", type=int, default=2024, help="Tahun kalender agregasi")
    
    args = parser.parse_args()
    
    if args.command == "preview":
        handle_preview(args.file)
    elif args.command == "commit":
        handle_commit(args.file)
    elif args.command == "cluster":
        handle_clustering(args.year)


if __name__ == "__main__":
    main()
