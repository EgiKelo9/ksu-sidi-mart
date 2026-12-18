from pathlib import Path
import unittest

import pandas as pd

from services.etl.data_enrichment import enrich_transaction_data
from services.etl.void_detector import detect_void_transactions


def _make_df(rows: list[dict]) -> pd.DataFrame:
    base_cols = [
        "KODE_ITEM",
        "NAMA_PRODUK",
        "KATEGORI",
        "SATUAN",
        "STATUS_DIHAPUS",
        "NO_URUT",
        "TANGGAL",
        "REF#",
        "KODE",
        "MASUK",
        "KELUAR",
        "HARGA",
        "QTY",
        "Void",
    ]
    defaults = {
        "KODE_ITEM": "8990000000001",
        "NAMA_PRODUK": "PRODUK UJI",
        "KATEGORI": "PANG",
        "SATUAN": "PCS",
        "STATUS_DIHAPUS": False,
        "NO_URUT": 1,
        "TANGGAL": "01-01-2024",
        "REF#": "REF-001",
        "KODE": "SALE",
        "MASUK": None,
        "KELUAR": None,
        "HARGA": None,
        "QTY": 10.0,
        "Void": False,
    }
    normalized_rows = [{**defaults, **r} for r in rows]
    return pd.DataFrame(normalized_rows, columns=base_cols)


class TestBundlePriceNormalization(unittest.TestCase):
    def test_tier1_single_bundle_exact_total_no_rounding_drift(self) -> None:
        df = _make_df([
            {"NO_URUT": 1, "TANGGAL": "01-01-2024", "KODE": "OPN", "MASUK": 48.0, "HARGA": 19000.0, "QTY": 48.0},
            {"NO_URUT": 2, "TANGGAL": "02-01-2024", "KODE": "SALE", "KELUAR": 1.0, "HARGA": 22500.0, "QTY": 47.0},
            {"NO_URUT": 3, "TANGGAL": "03-01-2024", "KODE": "SALE", "KELUAR": 2.0, "HARGA": 22500.0, "QTY": 45.0},
            {"NO_URUT": 4, "TANGGAL": "04-01-2024", "KODE": "SALE", "KELUAR": 24.0, "HARGA": 535000.0, "QTY": 21.0},
        ])
        out = enrich_transaction_data(df)
        bundle_row = out.iloc[3]

        self.assertTrue(bool(bundle_row["AnomaliHargaBundel"]))
        self.assertEqual(int(bundle_row["FaktorBundel"]), 24)
        self.assertAlmostEqual(float(bundle_row["HargaJualSatuan"]), 22291.67, places=2)
        self.assertAlmostEqual(float(bundle_row["TotalHargaJual"]), 535000.0, places=2)
        self.assertAlmostEqual(float(bundle_row["LabaKotor"]), 535000.0 - 24 * 19000.0, places=2)
        # HARGA_NUM mentah tidak diubah pada Fact_Stok maupun baris SALE
        self.assertAlmostEqual(float(out.iloc[0]["HARGA_NUM"]), 19000.0, places=2)
        self.assertAlmostEqual(float(bundle_row["HARGA_NUM"]), 535000.0, places=2)

    def test_tier1_multi_bundle_prefers_standard_pack_below_retail_median(self) -> None:
        # VIT AIR MINUM 550ML: KELUAR = 48 (2 dus) dan KELUAR = 72 (3 dus), keduanya harus d = 24 (bukan 18)
        df = _make_df([
            {"NO_URUT": 1, "TANGGAL": "01-01-2024", "KODE": "TRF+", "MASUK": 200.0, "HARGA": 1283.0, "QTY": 200.0},
            {"NO_URUT": 2, "TANGGAL": "02-01-2024", "KODE": "SALE", "KELUAR": 2.0, "HARGA": 1700.0, "QTY": 198.0},
            {"NO_URUT": 3, "TANGGAL": "03-01-2024", "KODE": "SALE", "KELUAR": 1.0, "HARGA": 1700.0, "QTY": 197.0},
            {"NO_URUT": 4, "TANGGAL": "04-01-2024", "KODE": "SALE", "KELUAR": 1.0, "HARGA": 1700.0, "QTY": 196.0},
            {"NO_URUT": 5, "TANGGAL": "05-01-2024", "KODE": "SALE", "KELUAR": 48.0, "HARGA": 34500.0, "QTY": 148.0},
            {"NO_URUT": 6, "TANGGAL": "06-01-2024", "KODE": "SALE", "KELUAR": 72.0, "HARGA": 34500.0, "QTY": 76.0},
        ])
        out = enrich_transaction_data(df)

        for row_idx, expected_total in [(4, 69000.0), (5, 103500.0)]:
            row = out.iloc[row_idx]
            self.assertTrue(bool(row["AnomaliHargaBundel"]))
            self.assertEqual(int(row["FaktorBundel"]), 24)
            self.assertAlmostEqual(float(row["HargaJualSatuan"]), 1437.5, places=2)
            self.assertAlmostEqual(float(row["TotalHargaJual"]), expected_total, places=2)

    def test_tier1_non_standard_pack_divisor(self) -> None:
        # Wafer Beng-Beng isi 17 per box: KELUAR = 34 (2 box) dan 119 (7 box)
        df = _make_df([
            {"NO_URUT": 1, "TANGGAL": "01-01-2024", "KODE": "TRF+", "MASUK": 200.0, "HARGA": 1822.0, "QTY": 200.0},
            {"NO_URUT": 2, "TANGGAL": "02-01-2024", "KODE": "SALE", "KELUAR": 1.0, "HARGA": 2200.0, "QTY": 199.0},
            {"NO_URUT": 3, "TANGGAL": "03-01-2024", "KODE": "SALE", "KELUAR": 2.0, "HARGA": 2200.0, "QTY": 197.0},
            {"NO_URUT": 4, "TANGGAL": "04-01-2024", "KODE": "SALE", "KELUAR": 1.0, "HARGA": 2200.0, "QTY": 196.0},
            {"NO_URUT": 5, "TANGGAL": "05-01-2024", "KODE": "SALE", "KELUAR": 34.0, "HARGA": 31900.0, "QTY": 162.0},
            {"NO_URUT": 6, "TANGGAL": "06-01-2024", "KODE": "SALE", "KELUAR": 119.0, "HARGA": 35800.0, "QTY": 43.0},
        ])
        out = enrich_transaction_data(df)

        self.assertEqual(int(out.iloc[4]["FaktorBundel"]), 17)
        self.assertAlmostEqual(float(out.iloc[4]["TotalHargaJual"]), 63800.0, places=2)
        self.assertEqual(int(out.iloc[5]["FaktorBundel"]), 17)
        self.assertAlmostEqual(float(out.iloc[5]["TotalHargaJual"]), 250600.0, places=2)

    def test_tier2_all_bundle_item_uses_real_cost(self) -> None:
        # Item 100% bundel (GLADE / CLEO): seluruh SALE menggunakan harga dus sehingga median_sale == harga dus
        df = _make_df([
            {"KODE_ITEM": "GLADE01", "NO_URUT": 1, "TANGGAL": "01-01-2024", "KODE": "TRF+", "MASUK": 24.0, "HARGA": 25587.0, "QTY": 24.0},
            {"KODE_ITEM": "GLADE01", "NO_URUT": 2, "TANGGAL": "02-01-2024", "KODE": "SALE", "KELUAR": 12.0, "HARGA": 359300.0, "QTY": 12.0},
            {"KODE_ITEM": "CLEO01", "NO_URUT": 1, "TANGGAL": "01-01-2024", "KODE": "TRF+", "MASUK": 96.0, "HARGA": 777.0, "QTY": 96.0},
            {"KODE_ITEM": "CLEO01", "NO_URUT": 2, "TANGGAL": "02-01-2024", "KODE": "SALE", "KELUAR": 72.0, "HARGA": 22300.0, "QTY": 24.0},
        ])
        out = enrich_transaction_data(df)

        glade = out.iloc[1]
        self.assertTrue(bool(glade["AnomaliHargaBundel"]))
        self.assertEqual(int(glade["FaktorBundel"]), 12)
        self.assertAlmostEqual(float(glade["TotalHargaJual"]), 359300.0, places=2)
        self.assertGreater(float(glade["LabaKotor"]), 0.0)

        cleo = out.iloc[3]
        self.assertTrue(bool(cleo["AnomaliHargaBundel"]))
        self.assertEqual(int(cleo["FaktorBundel"]), 24)
        self.assertAlmostEqual(float(cleo["TotalHargaJual"]), 66900.0, places=2)
        self.assertGreater(float(cleo["LabaKotor"]), 0.0)

    def test_no_false_positive_on_low_qty_low_ratio_or_void(self) -> None:
        df = _make_df([
            {"NO_URUT": 1, "TANGGAL": "01-01-2024", "KODE": "OPN", "MASUK": 50.0, "HARGA": 2500.0, "QTY": 50.0},
            {"NO_URUT": 2, "TANGGAL": "02-01-2024", "KODE": "SALE", "KELUAR": 1.0, "HARGA": 3100.0, "QTY": 49.0},
            {"NO_URUT": 3, "TANGGAL": "03-01-2024", "KODE": "SALE", "KELUAR": 1.0, "HARGA": 3100.0, "QTY": 48.0},
            # KELUAR < 4 meski rasio 5x -> tidak dinormalisasi
            {"NO_URUT": 4, "TANGGAL": "04-01-2024", "KODE": "SALE", "KELUAR": 2.0, "HARGA": 15500.0, "QTY": 46.0},
            # Rasio 3.29x (< 3.5x) meski KELUAR >= 4 -> tidak dinormalisasi
            {"NO_URUT": 5, "TANGGAL": "05-01-2024", "KODE": "SALE", "KELUAR": 5.0, "HARGA": 10200.0, "QTY": 41.0},
            # Baris Void=True -> tidak dinormalisasi dan tidak merusak median
            {"NO_URUT": 6, "TANGGAL": "06-01-2024", "KODE": "SALE", "KELUAR": 10.0, "HARGA": 31000.0, "QTY": 41.0, "Void": True},
        ])
        out = enrich_transaction_data(df)
        self.assertFalse(bool(out["AnomaliHargaBundel"].any()))
        self.assertAlmostEqual(float(out.iloc[3]["TotalHargaJual"]), 31000.0, places=2)
        self.assertAlmostEqual(float(out.iloc[4]["TotalHargaJual"]), 51000.0, places=2)

    def test_priority3_fallback_uses_normalized_price_and_zero_profit(self) -> None:
        # Tidak ada OPN/TRF+/ADJ+, namun SALE bundel tertangkap oleh Tier 1 median SALE
        df = _make_df([
            {"NO_URUT": 1, "TANGGAL": "01-01-2024", "KODE": "SALE", "KELUAR": 1.0, "HARGA": 22500.0, "QTY": -1.0},
            {"NO_URUT": 2, "TANGGAL": "02-01-2024", "KODE": "SALE", "KELUAR": 1.0, "HARGA": 22500.0, "QTY": -2.0},
            {"NO_URUT": 3, "TANGGAL": "03-01-2024", "KODE": "SALE", "KELUAR": 24.0, "HARGA": 535000.0, "QTY": -26.0},
        ])
        out = enrich_transaction_data(df)
        bundle_row = out.iloc[2]

        self.assertTrue(bool(bundle_row["AnomaliHargaBundel"]))
        self.assertAlmostEqual(float(bundle_row["HargaJualSatuan"]), 22291.67, places=2)
        self.assertAlmostEqual(float(bundle_row["HargaBeliSatuan"]), 22291.67, places=2)
        self.assertAlmostEqual(float(bundle_row["TotalHargaJual"]), 535000.0, places=2)
        self.assertEqual(float(bundle_row["LabaKotor"]), 0.0)

    def test_dataset_2024_integration(self) -> None:
        dataset_path = Path(__file__).resolve().parents[2] / "database" / "src" / "dataset.csv"
        if not dataset_path.exists():
            self.skipTest("database/src/dataset.csv tidak tersedia di workspace")

        df = pd.read_csv(dataset_path, dtype={"id_barcode": str, "ref": str}).rename(
            columns={
                "id_barcode": "KODE_ITEM",
                "nama_item": "NAMA_PRODUK",
                "kategori": "KATEGORI",
                "satuan": "SATUAN",
                "deleted": "STATUS_DIHAPUS",
                "no_urut": "NO_URUT",
                "tanggal": "TANGGAL",
                "ref": "REF#",
                "kode": "KODE",
                "masuk": "MASUK",
                "keluar": "KELUAR",
                "harga": "HARGA",
                "qty": "QTY",
            }
        )
        enriched = enrich_transaction_data(detect_void_transactions(df))
        norm_rows = enriched[enriched["AnomaliHargaBundel"]]
        active_sale = enriched[(enriched["KODE"] == "SALE") & (~enriched["Void"]) & (~enriched["StatusDihapus"])]

        self.assertEqual(len(norm_rows), 180)
        self.assertEqual(int(active_sale["AnomaliHargaBundel"].sum()), 160)
        self.assertEqual(int((norm_rows["LabaKotor"] < 0).sum()), 0)
        self.assertAlmostEqual(float(active_sale["TotalHargaJual"].sum()), 1520928800.0, places=2)
        self.assertAlmostEqual(float(active_sale["LabaKotor"].sum()), 202325661.0, places=2)


if __name__ == "__main__":
    unittest.main()
