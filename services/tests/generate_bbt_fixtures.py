"""
Generator berkas fixture untuk pengujian Black Box (BBT-01 s.d. BBT-21).

Berkas keluaran ditulis ke `storage/bbt_fixtures/` (diabaikan oleh Git):
1. invalid_missing_columns.pdf : PDF valid tanpa kolom HARGA & QTY (BBT-05a)
2. invalid_empty_scan.pdf      : PDF valid tanpa lapisan teks / scan gambar (BBT-05b)
3. spoofed_extension.pdf       : Berkas non-PDF ber-ekstensi .pdf tanpa %PDF- (BBT-08c)
4. sample_7codes_void_neg.pdf  : PDF 1 halaman memuat 7 kode transaksi, 1 grup void (3 baris),
                                 dan 1 baris stok negatif QTY < 0 (BBT-04, BBT-06, BBT-18)
5. dataset_copy_renamed.pdf    : Salinan biner identik database/src/dataset.pdf dengan nama beda
                                 untuk uji deduplikasi SHA-256 (BBT-07b)
"""

from __future__ import annotations

import shutil
import sys
from pathlib import Path
from typing import Iterable, Tuple

ROOT_DIR = Path(__file__).resolve().parent.parent.parent
FIXTURE_DIR = ROOT_DIR / "storage" / "bbt_fixtures"
DATASET_PDF = ROOT_DIR / "database" / "src" / "dataset.pdf"


def _pdf_escape(text: str) -> str:
    return text.replace("\\", "\\\\").replace("(", "\\(").replace(")", "\\)")


def _build_minimal_pdf(text_items: Iterable[Tuple[float, float, str, int]]) -> bytes:
    """
    Membangun dokumen PDF 1.4 valid (1 halaman A4 portrait: 595 x 842 pt)
    menggunakan font built-in Helvetica tanpa dependensi eksternal.
    Setiap item adalah tuple (x, y_from_bottom, text, font_size).
    """
    stream_lines = ["BT"]
    for x, y, text, size in text_items:
        stream_lines.append(f"/F1 {size} Tf")
        stream_lines.append(f"1 0 0 1 {x:.1f} {y:.1f} Tm")
        stream_lines.append(f"({_pdf_escape(text)}) Tj")
    stream_lines.append("ET")
    stream_bytes = ("\n".join(stream_lines) + "\n").encode("latin-1")

    objects = [
        b"1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n",
        b"2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n",
        (
            b"3 0 obj\n"
            b"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] "
            b"/Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>\n"
            b"endobj\n"
        ),
        b"4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n",
        (
            f"5 0 obj\n<< /Length {len(stream_bytes)} >>\nstream\n".encode("ascii")
            + stream_bytes
            + b"endstream\nendobj\n"
        ),
    ]

    buf = bytearray(b"%PDF-1.4\n%\xe2\xe3\xcf\xd3\n")
    offsets = [0]
    for obj in objects:
        offsets.append(len(buf))
        buf.extend(obj)

    xref_pos = len(buf)
    buf.extend(f"xref\n0 {len(offsets)}\n".encode("ascii"))
    buf.extend(b"0000000000 65535 f \n")
    for off in offsets[1:]:
        buf.extend(f"{off:010d} 00000 n \n".encode("ascii"))

    buf.extend(
        (
            f"trailer\n<< /Size {len(offsets)} /Root 1 0 R >>\n"
            f"startxref\n{xref_pos}\n%%EOF\n"
        ).encode("ascii")
    )
    return bytes(buf)


def create_invalid_missing_columns_pdf(output_path: Path) -> None:
    """BBT-05a: PDF valid tetapi kolom wajib HARGA dan QTY hilang."""
    items = [
        (40, 790, "KOPMEN KSU SIDI MART", 10),
        (40, 774, "STOCK KONTROL (STRUKTUR TIDAK LENGKAP)", 9),
        # Sengaja hanya 5 kolom dari 7 kolom wajib (tanpa HARGA dan QTY)
        (40, 748, "NO.", 8),
        (72, 748, "TANGGAL", 8),
        (140, 748, "REF#", 8),
        (215, 748, "KODE", 8),
        (292, 748, "MASUK", 8),
        (362, 748, "KELUAR", 8),
        (40, 728, "8990000000001 MINYAK GORENG UJI (MIGO - PCS)", 8),
        (42, 712, "1", 8),
        (72, 712, "01-01-2024", 8),
        (140, 712, "OPN2024001", 8),
        (215, 712, "OPN", 8),
        (295, 712, "10,00", 8),
    ]
    output_path.write_bytes(_build_minimal_pdf(items))


def create_invalid_empty_scan_pdf(output_path: Path) -> None:
    """BBT-05b: PDF valid tanpa lapisan teks (simulasi dokumen hasil pindai gambar)."""
    output_path.write_bytes(_build_minimal_pdf([]))


def create_spoofed_extension_pdf(output_path: Path) -> None:
    """BBT-08c: Berkas CSV biasa yang diganti ekstensinya menjadi .pdf tanpa magic bytes %PDF-."""
    content = (
        "TANGGAL,REF#,KODE,MASUK,KELUAR,HARGA,QTY\n"
        "01-01-2024,C4019A0001,SALE,0,2,17500,16\n"
    )
    output_path.write_text(content, encoding="utf-8")


def create_sample_7codes_void_neg_pdf(output_path: Path) -> None:
    """
    Sampel PDF Stock Control 1 halaman yang mematuhi COL_BOUNDS pdf_parser.py:
    memuat seluruh 7 kode transaksi (OPN, TRF+, SALE, TRF-, ADJ+, ADJ-, SALDO),
    1 grup transaksi void (3 baris berurutan REF# sama), dan 1 baris stok negatif (QTY < 0).
    """
    items: list[Tuple[float, float, str, int]] = [
        (40, 800, "KOPMEN KSU SIDI MART", 10),
        (40, 786, "STOCK KONTROL", 9),
        (40, 772, "TANGGAL : 01-01-2024 s/d 31-12-2024", 8),
        (40, 756, "NO.", 8),
        (70, 756, "TANGGAL", 8),
        (140, 756, "REF#", 8),
        (215, 756, "KODE", 8),
        (295, 756, "MASUK", 8),
        (365, 756, "KELUAR", 8),
        (440, 756, "HARGA", 8),
        (518, 756, "QTY", 8),
        # Header item sesuai RE_BARCODE & RE_ITEM_DETAIL
        (40, 736, "8990000000001 MINYAK GORENG UJI (MIGO - PCS)", 8),
    ]

    # Format baris: (no, tanggal, ref, kode, masuk, keluar, harga, qty)
    tx_rows = [
        ("1",  "01-01-2024", "OPN240001",  "OPN",   "10,00", "",      "14.000", "10,00"),
        ("2",  "02-01-2024", "TRF240001",  "TRF+",  "5,00",  "",      "14.500", "15,00"),
        ("3",  "03-01-2024", "C4019A0001", "SALE",  "",      "3,00",  "17.500", "12,00"),
        # 3 baris berurutan dengan REF# sama -> terdeteksi sebagai Void (BBT-06)
        ("4",  "04-01-2024", "V4019A0002", "SALE",  "",      "2,00",  "17.500", "10,00"),
        ("5",  "04-01-2024", "V4019A0002", "SALE",  "",      "-2,00", "17.500", "12,00"),
        ("6",  "04-01-2024", "V4019A0002", "SALE",  "",      "",      "17.500", "12,00"),
        # Penjualan menyebabkan sisa stok negatif (BBT-14)
        ("7",  "05-01-2024", "C4019A0003", "SALE",  "",      "15,00", "17.500", "-3,00"),
        # Pemulihan & kode transaksi lainnya
        ("8",  "06-01-2024", "ADJ240001",  "ADJ+",  "8,00",  "",      "14.500", "5,00"),
        ("9",  "07-01-2024", "TRF240002",  "TRF-",  "",      "2,00",  "14.500", "3,00"),
        ("10", "08-01-2024", "ADJ240002",  "ADJ-",  "",      "1,00",  "14.500", "2,00"),
        # Baris rekonsiliasi SALDO (tidak dimuat ke Fact_Stok, BBT-18)
        ("11", "31-12-2024", "SLD240001",  "SALDO", "",      "",      "14.500", "2,00"),
    ]

    y = 718.0
    for no_val, tgl, ref, kode, masuk, keluar, harga, qty in tx_rows:
        items.append((42, y, no_val, 8))
        items.append((70, y, tgl, 8))
        items.append((136, y, ref, 8))
        items.append((216, y, kode, 8))
        if masuk:
            items.append((296, y, masuk, 8))
        if keluar:
            items.append((366, y, keluar, 8))
        if harga:
            items.append((440, y, harga, 8))
        if qty:
            items.append((518, y, qty, 8))
        y -= 16.0

    output_path.write_bytes(_build_minimal_pdf(items))


def create_renamed_dataset_copy(output_path: Path) -> bool:
    """BBT-07b: Salin database/src/dataset.pdf dengan nama berbeda jika tersedia."""
    if not DATASET_PDF.exists():
        return False
    if output_path.exists() and output_path.stat().st_size == DATASET_PDF.stat().st_size:
        return True
    shutil.copyfile(DATASET_PDF, output_path)
    return True


def generate_all(include_dataset_copy: bool = True) -> dict[str, Path]:
    FIXTURE_DIR.mkdir(parents=True, exist_ok=True)
    generated: dict[str, Path] = {}

    f_missing = FIXTURE_DIR / "invalid_missing_columns.pdf"
    create_invalid_missing_columns_pdf(f_missing)
    generated["invalid_missing_columns"] = f_missing

    f_empty = FIXTURE_DIR / "invalid_empty_scan.pdf"
    create_invalid_empty_scan_pdf(f_empty)
    generated["invalid_empty_scan"] = f_empty

    f_spoof = FIXTURE_DIR / "spoofed_extension.pdf"
    create_spoofed_extension_pdf(f_spoof)
    generated["spoofed_extension"] = f_spoof

    f_sample = FIXTURE_DIR / "sample_7codes_void_neg.pdf"
    create_sample_7codes_void_neg_pdf(f_sample)
    generated["sample_7codes_void_neg"] = f_sample

    if include_dataset_copy:
        f_copy = FIXTURE_DIR / "dataset_copy_renamed.pdf"
        if create_renamed_dataset_copy(f_copy):
            generated["dataset_copy_renamed"] = f_copy

    return generated


def main() -> None:
    skip_copy = "--no-dataset-copy" in sys.argv
    generated = generate_all(include_dataset_copy=not skip_copy)
    print(f"Fixture BBT berhasil dibangkitkan di: {FIXTURE_DIR}")
    for key, path in generated.items():
        print(f"  - {key}: {path.name} ({path.stat().st_size:,} bytes)")


if __name__ == "__main__":
    main()
