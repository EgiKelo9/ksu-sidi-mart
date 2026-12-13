import os
import re
import hashlib
import logging
from concurrent.futures import ProcessPoolExecutor
from dataclasses import dataclass
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

import pandas as pd
import pdfplumber

from services.extractor.schema_validator import (
    validate_pdf_header_text,
    validate_pdf_magic_bytes,
    validate_schema,
)

logger = logging.getLogger(__name__)

COL_BOUNDS = {
    "no":      (35,   60),
    "tanggal": (65,  130),
    "ref":     (130,  210),
    "kode":    (210,  250),
    "masuk":   (285,  345),
    "keluar":  (355,  415),
    "harga":   (435,  480),
    "qty":     (510,  560),
}

Y_TOL = 3.0
VALID_CODE = {"OPN", "SALDO", "SALE", "TRF+", "TRF-", "ADJ+", "ADJ-"}

RE_DATE = re.compile(r"^\d{2}-\d{2}-\d{4}$")
RE_DATE_INLINE = re.compile(r"\b\d{2}-\d{2}-\d{4}\b")
RE_NUMBER = re.compile(r"^-?[\d\.]+(?:,\d+)?$")
RE_BARCODE = re.compile(r"^\d{10,15}$")
RE_ITEM_DETAIL = re.compile(r"^(?P<nama>.*?)\s*\(\s*(?P<kat>[^-\)]*?)\s*-\s*(?P<sat>[^\)]*?)\s*\)\s*$")

SKIP_RE = [
    re.compile(r"KOPMEN"),
    re.compile(r"STOCK\s+KONTROL"),
    re.compile(r"TANGGAL\s*:"),
    re.compile(r"Tgl\s+cetak"),
    re.compile(r"^\s*Hal\s*:"),
    re.compile(r"NO\.\s+TANGGAL"),
]


@dataclass
class ItemInfo:
    id_barcode: str
    item_name: str = ""
    category: str = ""
    unit: str = ""
    deleted: bool = False


def calculate_sha256(file_path: str) -> str:
    """Menghitung nilai hash SHA-256 dari berkas biner PDF untuk deduplikasi."""
    sha256 = hashlib.sha256()
    with open(file_path, "rb") as f:
        while chunk := f.read(65536):
            sha256.update(chunk)
    return sha256.hexdigest()


def parse_num_str(s: str) -> Optional[float]:
    """Konversi format numerik Indonesia (pemisah ribuan '.' dan desimal ',') ke float."""
    s = s.strip()
    if not s:
        return None
    if "," in s:
        s = s.replace(".", "").replace(",", ".")
    elif "." in s:
        s = s.replace(".", "")
    try:
        return float(s)
    except ValueError:
        return None


def word_in_col(word: dict, col: str) -> bool:
    """Cek apakah titik tengah x sebuah kata berada dalam rentang kolom tertentu."""
    x0_bound, x1_bound = COL_BOUNDS[col]
    cx = (word["x0"] + word["x1"]) / 2
    return x0_bound <= cx <= x1_bound


def get_col_words(line_words: list, col: str) -> list:
    """Ambil seluruh kata dalam satu baris yang berada dalam kolom tertentu."""
    return [w for w in line_words if word_in_col(w, col)]


def group_words_by_line(words: list) -> list:
    """Mengelompokkan kata pada satu halaman PDF berdasarkan koordinat y dengan toleransi Y_TOL."""
    if not words:
        return []

    words_sorted = sorted(words, key=lambda w: (w["top"], w["x0"]))
    lines = []
    current_line = [words_sorted[0]]
    current_top = words_sorted[0]["top"]

    for w in words_sorted[1:]:
        if abs(w["top"] - current_top) <= Y_TOL:
            current_line.append(w)
        else:
            lines.append(sorted(current_line, key=lambda item: item["x0"]))
            current_line = [w]
            current_top = w["top"]

    if current_line:
        lines.append(sorted(current_line, key=lambda item: item["x0"]))

    return lines


def is_skip_line(line_text: str) -> bool:
    """Memeriksa apakah baris merupakan header atau teks berulang yang harus diabaikan."""
    return any(pat.search(line_text) for pat in SKIP_RE)


def extract_col_number(line_words: list, col_name: str) -> Optional[float]:
    """Mengambil nilai numerik pertama yang valid dari kolom tertentu pada satu baris."""
    for w in get_col_words(line_words, col_name):
        if RE_NUMBER.match(w["text"]):
            return parse_num_str(w["text"])
    return None


def parse_item_header(line_words: list) -> Optional[ItemInfo]:
    """Mem-parsing baris header item produk yang diawali barcode 10-15 digit."""
    if not line_words:
        return None

    first_word = line_words[0]["text"]
    if not RE_BARCODE.match(first_word):
        return None

    barcode = first_word
    rest_text = " ".join(w["text"] for w in line_words[1:]).strip()
    if not rest_text:
        return None

    dm = RE_ITEM_DETAIL.match(rest_text)
    if dm:
        name = dm.group("nama").strip()
        cat = dm.group("kat").strip()
        unit = dm.group("sat").strip()
        is_del = not name and not cat and not unit
        return ItemInfo(id_barcode=barcode, item_name=name, category=cat, unit=unit, deleted=is_del)

    return ItemInfo(
        id_barcode=barcode,
        item_name=rest_text,
        deleted=(rest_text in ("( - )", "(-)")),
    )


def parse_transaction_row(line_words: list) -> Optional[Dict[str, Any]]:
    """Mem-parsing baris transaksi berdasarkan rentang koordinat x tiap kolom."""
    code_words = get_col_words(line_words, "kode")
    code_str = " ".join(w["text"] for w in code_words).strip()
    if code_str not in VALID_CODE:
        return None

    date_words = get_col_words(line_words, "tanggal")
    date_str = next((w["text"] for w in date_words if RE_DATE.match(w["text"])), "")
    if not date_str:
        return None

    no_words = get_col_words(line_words, "no")
    no_str = " ".join(w["text"] for w in no_words).strip().rstrip(".")
    try:
        order_no_val = int(no_str)
    except (ValueError, TypeError):
        order_no_val = None

    ref_words = get_col_words(line_words, "ref")
    ref_str = " ".join(w["text"] for w in ref_words).strip()
    ref_str = RE_DATE_INLINE.sub("", ref_str).strip()

    return {
        "NO_URUT": order_no_val,
        "TANGGAL": date_str,
        "REF#": ref_str,
        "KODE": code_str,
        "MASUK": extract_col_number(line_words, "masuk"),
        "KELUAR": extract_col_number(line_words, "keluar"),
        "HARGA": extract_col_number(line_words, "harga"),
        "QTY": extract_col_number(line_words, "qty"),
    }


def build_transaction_record(tx_data: Dict[str, Any], item: ItemInfo) -> Dict[str, Any]:
    """Menggabungkan kolom transaksi dengan metadata item produk yang sedang aktif."""
    return {
        **tx_data,
        "KODE_ITEM": item.id_barcode,
        "NAMA_PRODUK": item.item_name or None,
        "KATEGORI": item.category or None,
        "SATUAN": item.unit or None,
        "STATUS_DIHAPUS": item.deleted,
    }


def _extract_page_range_events(args: Tuple[str, int, int]) -> List[Tuple[str, Any]]:
    """
    Worker top-level (picklable di Windows spawn) untuk mengekstrak event berurutan
    ('item', ItemInfo) / ('tx', tx_dict) dari rentang halaman [start_idx, end_idx).
    """
    pdf_path, start_idx, end_idx = args
    events: List[Tuple[str, Any]] = []

    with pdfplumber.open(pdf_path) as pdf:
        for page_idx in range(start_idx, end_idx):
            words = pdf.pages[page_idx].extract_words(x_tolerance=3, y_tolerance=3)
            if not words:
                continue
            for line_words in group_words_by_line(words):
                line_text = " ".join(w["text"] for w in line_words).strip()
                if not line_text or is_skip_line(line_text):
                    continue
                tx_data = parse_transaction_row(line_words)
                if tx_data is not None:
                    events.append(("tx", tx_data))
                    continue
                item = parse_item_header(line_words)
                if item is not None:
                    events.append(("item", item))

    return events


def _stitch_events(event_chunks: List[List[Tuple[str, Any]]]) -> List[Dict[str, Any]]:
    """Menggabungkan event lintas halaman secara kronologis sambil mempertahankan current_item."""
    rows: List[Dict[str, Any]] = []
    current_item: Optional[ItemInfo] = None

    for events in event_chunks:
        for kind, payload in events:
            if kind == "item":
                current_item = payload
            elif kind == "tx" and current_item is not None:
                rows.append(build_transaction_record(payload, current_item))

    return rows


def extract_pdf_tables(
    pdf_path: str,
    max_pages: Optional[int] = None,
    use_multiprocessing: bool = True,
) -> Dict[str, Any]:
    """
    Mengekstrak data transaksi dari berkas PDF POS KSU SIDI Mart:
    1. Validasi ekstensi & magic bytes PDF (BBT-08)
    2. Validasi teks header 7 kolom wajib pada halaman awal (KF-01, BBT-05)
    3. Ekstraksi bounding-box (bounded untuk preview, multiprocessing untuk commit penuh)
    """
    is_pdf, magic_err = validate_pdf_magic_bytes(pdf_path)
    if not is_pdf:
        return {
            "success": False,
            "error": magic_err,
            "file_hash": "",
            "data": [],
        }

    path = Path(pdf_path)
    file_hash = calculate_sha256(str(path))

    try:
        with pdfplumber.open(path) as pdf:
            total_pages = len(pdf.pages)
            if total_pages == 0:
                return {
                    "success": False,
                    "error": "Dokumen PDF kosong (0 halaman).",
                    "file_hash": file_hash,
                    "data": [],
                }

            header_text_parts = []
            for idx in range(min(3, total_pages)):
                txt = pdf.pages[idx].extract_text() or ""
                header_text_parts.append(txt)

            header_valid, missing_cols = validate_pdf_header_text("\n".join(header_text_parts))
            if not header_valid:
                return {
                    "success": False,
                    "missing_columns": missing_cols,
                    "error": f"Format kolom tidak sesuai. Kolom wajib tidak ditemukan: {', '.join(missing_cols)}",
                    "file_hash": file_hash,
                    "data": [],
                }
    except Exception as exc:
        return {
            "success": False,
            "error": f"Gagal membuka atau membaca struktur PDF: {exc}",
            "file_hash": file_hash,
            "data": [],
        }

    pages_to_read = min(total_pages, max_pages) if max_pages is not None else total_pages
    is_sampled = max_pages is not None and total_pages > max_pages

    if use_multiprocessing and max_pages is None and pages_to_read > 40:
        max_workers = min(os.cpu_count() or 2, 4)
        chunk_size = max(100, (pages_to_read + max_workers * 4 - 1) // (max_workers * 4))
        ranges = [
            (str(path), start, min(start + chunk_size, pages_to_read))
            for start in range(0, pages_to_read, chunk_size)
        ]
        try:
            with ProcessPoolExecutor(max_workers=max_workers) as executor:
                event_chunks = list(executor.map(_extract_page_range_events, ranges))
        except Exception as exc:
            logger.warning(f"Multiprocessing gagal ({exc}), fallback ke mode single-process.")
            event_chunks = [_extract_page_range_events((str(path), 0, pages_to_read))]
    else:
        event_chunks = [_extract_page_range_events((str(path), 0, pages_to_read))]

    rows = _stitch_events(event_chunks)

    if not rows:
        return {
            "success": False,
            "error": "Tidak ditemukan baris transaksi yang valid pada dokumen PDF.",
            "file_hash": file_hash,
            "total_pages": total_pages,
            "sampled_pages": pages_to_read,
            "is_sampled": is_sampled,
            "data": [],
        }

    df = pd.DataFrame(rows)
    is_valid, missing_df_cols = validate_schema(list(df.columns))
    if not is_valid:
        return {
            "success": False,
            "missing_columns": missing_df_cols,
            "error": f"Format kolom tidak valid. Kolom hilang: {', '.join(missing_df_cols)}",
            "file_hash": file_hash,
            "data": [],
        }

    return {
        "success": True,
        "file_hash": file_hash,
        "total_pages": total_pages,
        "sampled_pages": pages_to_read,
        "is_sampled": is_sampled,
        "row_count": len(df),
        "dataframe": df,
    }
