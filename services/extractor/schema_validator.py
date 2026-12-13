import re
from pathlib import Path
from typing import List, Optional, Set, Tuple

REQUIRED_COLUMNS: Set[str] = {
    "TANGGAL",
    "REF#",
    "KODE",
    "MASUK",
    "KELUAR",
    "HARGA",
    "QTY",
}


def validate_pdf_magic_bytes(file_path: str) -> Tuple[bool, Optional[str]]:
    """Memvalidasi ekstensi .pdf dan header biner %PDF- (BBT-08)."""
    path = Path(file_path)
    if not path.exists():
        return False, f"File tidak ditemukan: {file_path}"

    if path.suffix.lower() != ".pdf":
        return False, "Format file tidak didukung. Gunakan file PDF"

    try:
        with open(path, "rb") as f:
            header = f.read(5)
    except OSError as exc:
        return False, f"Gagal membaca berkas PDF: {exc}"

    if header != b"%PDF-":
        return False, "Format file tidak didukung. Gunakan file PDF"

    return True, None


def validate_pdf_header_text(text: str) -> Tuple[bool, List[str]]:
    """
    Memvalidasi keberadaan 7 kolom wajib pada teks header halaman PDF aktual (KF-01, BBT-05).
    Memindai setiap baris teks untuk mencari baris header yang mengandung token kolom wajib.
    """
    if not text or not text.strip():
        return False, sorted(REQUIRED_COLUMNS)

    best_missing: List[str] = sorted(REQUIRED_COLUMNS)
    all_tokens: Set[str] = set()

    for line in text.splitlines():
        tokens = {tok.strip().upper().rstrip(".") for tok in re.split(r"\s+", line.strip()) if tok.strip()}
        all_tokens.update(tokens)
        line_missing = [req for req in REQUIRED_COLUMNS if req not in tokens]
        if len(line_missing) < len(best_missing):
            best_missing = sorted(line_missing)
            if not best_missing:
                return True, []

    overall_missing = sorted(req for req in REQUIRED_COLUMNS if req not in all_tokens)
    if not overall_missing:
        return True, []

    return False, best_missing if len(best_missing) <= len(overall_missing) else overall_missing


def validate_schema(columns: List[str]) -> Tuple[bool, List[str]]:
    """Memvalidasi keberadaan 7 kolom wajib pada daftar kolom DataFrame hasil ekstraksi."""
    cleaned_cols = {str(col).strip().upper() for col in columns if col is not None}
    missing = [req for req in REQUIRED_COLUMNS if req not in cleaned_cols]
    return (len(missing) == 0, sorted(missing))


def clean_row_data(row: List[str]) -> List[str]:
    """Membersihkan whitespace dan normalisasi data baris tabel."""
    return [str(cell).strip() if cell is not None else "" for cell in row]
