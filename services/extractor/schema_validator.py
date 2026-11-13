from typing import List, Tuple, Set

REQUIRED_COLUMNS: Set[str] = {
    "TANGGAL",
    "REF#",
    "KODE",
    "MASUK",
    "KELUAR",
    "HARGA",
    "QTY"
}


def validate_schema(columns: List[str]) -> Tuple[bool, List[str]]:
    """Memvalidasi keberadaan 7 kolom wajib pada tabel hasil ekstraksi PDF."""
    cleaned_cols = {str(col).strip().upper() for col in columns if col is not None}
    missing = [req for req in REQUIRED_COLUMNS if req not in cleaned_cols]
    return (len(missing) == 0, sorted(missing))


def clean_row_data(row: List[str]) -> List[str]:
    """Membersihkan whitespace dan normalisasi data baris tabel."""
    return [str(cell).strip() if cell is not None else "" for cell in row]