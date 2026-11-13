import re
import hashlib
import logging
import pdfplumber
import pandas as pd
from pathlib import Path
from dataclasses import dataclass
from typing import Dict, Any, List, Optional
from services.extractor.schema_validator import validate_schema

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
    item_name:  str = ""
    category:   str = ""
    unit:       str = ""
    deleted:    bool = False


def calculate_sha256(file_path: str) -> str:
    """Menghitung nilai hash SHA-256 dari berkas biner PDF untuk deduplikasi."""
    sha256 = hashlib.sha256()
    with open(file_path, "rb") as f:
        while chunk := f.read(8192):
            sha256.update(chunk)
    return sha256.hexdigest()


def parse_num_str(s: str) -> Optional[float]:
    """Konversi format numerik Indonesia (pemisah ribuan '.' dan desimal ',') ke float."""
    s = s.strip()
    if not s:
        return None
    if "," in s:
        s = s.replace(".", "").replace(",", ".")
    else:
        if s.count(".") > 0:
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
    """Mengelompokkan kata-kata pada satu halaman PDF berdasarkan koordinat y (top) dengan toleransi Y_TOL, diurutkan dari atas ke bawah dan kiri ke kanan."""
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
            lines.append(sorted(current_line, key=lambda w: w["x0"]))
            current_line = [w]
            current_top = w["top"]

    if current_line:
        lines.append(sorted(current_line, key=lambda w: w["x0"]))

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
    """Mencoba mem-parsing baris sebagai header item produk yang diawali barcode 10-15 digit."""
    if not line_words:
        return None

    first_word = line_words[0]["text"]
    if not RE_BARCODE.match(first_word):
        return None

    barcode = first_word
    rest_text = " ".join(w["text"] for w in line_words[1:]).strip()
    if not rest_text:
        logger.debug(f"Barcode tanpa detail diabaikan: {barcode}")
        return None

    dm = RE_ITEM_DETAIL.match(rest_text)
    if dm:
        name = dm.group("nama").strip()
        cat = dm.group("kat").strip()
        unit = dm.group("sat").strip()
        is_del = not name and not cat and not unit
        return ItemInfo(id_barcode=barcode, item_name=name, category=cat, unit=unit, deleted=is_del)

    logger.debug(f"Header item tidak terparse penuh: barcode={barcode}, rest='{rest_text}'")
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


def process_line(line_words: list, current_item: Optional[ItemInfo], rows: List[Dict[str, Any]]) -> Optional[ItemInfo]:
    """Memproses satu baris kata sebagai baris skip, transaksi, atau header item."""
    line_text = " ".join(w["text"] for w in line_words).strip()
    if not line_text or is_skip_line(line_text):
        return current_item

    # Prioritaskan parsing transaksi sebelum header item karena polanya lebih spesifik.
    tx_data = parse_transaction_row(line_words)
    if tx_data and current_item:
        rows.append(build_transaction_record(tx_data, current_item))
        return current_item

    item = parse_item_header(line_words)
    if item:
        logger.debug(f"Item: {item.id_barcode} | {item.item_name} | {item.category} | {item.unit}")
        return item

    logger.debug(f"Baris tidak dikenali: {repr(line_text[:80])}")
    return current_item


def extract_rows_from_pdf(path: Path) -> List[Dict[str, Any]]:
    """Membaca seluruh halaman PDF dan mengekstrak baris transaksi yang valid."""
    rows: List[Dict[str, Any]] = []
    current_item: Optional[ItemInfo] = None

    logger.info(f"Membuka PDF: {path}")
    with pdfplumber.open(path) as pdf:
        total_pages = len(pdf.pages)
        logger.info(f"Total halaman: {total_pages}")

        for page_num, page in enumerate(pdf.pages, start=1):
            if page_num == 1 or page_num % 100 == 0:
                logger.info(f"Memproses halaman {page_num}/{total_pages} ...")

            words = page.extract_words(x_tolerance=3, y_tolerance=3)
            if not words:
                continue

            for line_words in group_words_by_line(words):
                current_item = process_line(line_words, current_item, rows)

    logger.info(f"Total baris transaksi diekstrak: {len(rows)}")
    return rows


def extract_pdf_tables(pdf_path: str) -> Dict[str, Any]:
    """Mengekstrak data transaksi dari berkas PDF POS SIDI MART menggunakan word-bounding-box."""
    path = Path(pdf_path)
    if not path.exists():
        raise FileNotFoundError(f"File PDF tidak ditemukan: {pdf_path}")

    file_hash = calculate_sha256(str(path))
    rows = extract_rows_from_pdf(path)

    if not rows:
        return {
            "success": False,
            "error": "Tidak ditemukan baris transaksi yang valid pada dokumen PDF.",
            "file_hash": file_hash,
            "data": [],
        }

    df = pd.DataFrame(rows)
    is_valid, missing_cols = validate_schema(list(df.columns))

    if not is_valid:
        return {
            "success": False,
            "error": f"Format kolom tidak valid. Kolom hilang: {', '.join(missing_cols)}",
            "file_hash": file_hash,
            "data": [],
        }

    return {
        "success": True,
        "file_hash": file_hash,
        "row_count": len(df),
        "dataframe": df,
    }
