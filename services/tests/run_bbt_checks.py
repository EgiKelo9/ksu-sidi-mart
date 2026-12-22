"""
Skrip verifikasi otomatis Pengujian Black Box (BBT-01 s.d. BBT-21)
untuk Sistem Business Intelligence KSU SIDI Mart.

Mode eksekusi:
1. --mode non-destructive (default, aman terhadap data DW yang sudah ada):
   Menjalankan uji autentikasi, validasi tolak, pratinjau sampel, deduplikasi (jika dataset.pdf
   sudah termuat), OLAP, segmentasi K-Means, 7 kode transaksi, benchmark KNF-01 (< 5 detik),
   dan kedaluwarsa sesi sisi server. Melewati BBT-10 & BBT-19.
2. --mode full --confirm-clear (urutan lengkap 6 tahap sesuai docs/blackbox.md):
   Tahap 0 : TRUNCATE tabel DW (mempertahankan users & Dim_Transaksi_Stok) + generate fixtures
   Tahap 1 : BBT-01, BBT-02 (a-d), BBT-10 (DB kosong)
   Tahap 2 : BBT-05 (a-b), BBT-08 (a-c)
   Tahap 3 : BBT-04, BBT-06, BBT-19 (commit dataset.pdf <= 15 menit), BBT-18, BBT-21
   Tahap 4 : BBT-07 (a-b, deduplikasi SHA-256)
   Tahap 5 : BBT-09, BBT-11 (a-c), BBT-12 (a-c), BBT-13, BBT-14, BBT-15, BBT-16 (a-b), BBT-17, BBT-20 (a-d)
   Tahap 6 : BBT-03 (BBT-03b validasi sisi server + catatan uji durasi riil BBT-03a)

Aturan pelaporan:
- Log konsol & JSON memuat ID sub-kasus edge case (BBT-02a, BBT-08c, dst.).
- Tabel rekapitulasi Markdown (--report-out) ketat hanya 21 baris (BBT-01 s.d. BBT-21)
  TANPA sufiks huruf sesuai format laporan Bab IV Skripsi.
"""

from __future__ import annotations

import argparse
import base64
import hashlib
import hmac
import http.cookiejar
import json
import os
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
import uuid
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

ROOT_DIR = Path(__file__).resolve().parent.parent.parent
if str(ROOT_DIR) not in sys.path:
    sys.path.insert(0, str(ROOT_DIR))

from dotenv import load_dotenv

load_dotenv(ROOT_DIR / ".env.local")
load_dotenv(ROOT_DIR / ".env")

from services.config.db_connection import get_psycopg2_connection
from services.tests.generate_bbt_fixtures import FIXTURE_DIR, DATASET_PDF, generate_all

DATASET_XLSX = ROOT_DIR / "database" / "src" / "dataset.xlsx"
DATASET_CSV = ROOT_DIR / "database" / "src" / "dataset.csv"

BBT_CATALOG: List[Tuple[str, str, str]] = [
    ("BBT-01", "KF-06", "Login dengan kredensial valid"),
    ("BBT-02", "KF-06", "Login dengan kredensial tidak valid"),
    ("BBT-03", "KNF-02", "Kedaluwarsa sesi otomatis (> 30 menit tidak aktif)"),
    ("BBT-04", "KF-01", "Unggah berkas PDF berformat valid (7 kolom lengkap)"),
    ("BBT-05", "KF-01, KF-03", "Unggah berkas dengan struktur kolom tidak sesuai"),
    ("BBT-06", "KF-02, KF-05", "Unggah berkas yang mengandung transaksi void"),
    ("BBT-07", "KF-01, KF-03", "Unggah berkas duplikat (deduplikasi)"),
    ("BBT-08", "KF-01, KF-03", "Unggah berkas non-PDF (.xlsx, .csv, .docx)"),
    ("BBT-09", "KF-07", "Tampilan dashboard penjualan saat data tersedia"),
    ("BBT-10", "KF-07", "Tampilan kondisi kosong sebelum data diunggah"),
    ("BBT-11", "KF-07", "Filter penjualan berdasarkan bulan, tahun, dan kategori"),
    ("BBT-12", "KF-07", "Pencarian produk pada tabel transaksi penjualan"),
    ("BBT-13", "KF-08", "Tampilan hasil segmentasi klaster"),
    ("BBT-14", "KF-05", "Tampilan indikator peringatan stok negatif (QTY < 0)"),
    ("BBT-15", "KF-08", "Filter riwayat stok berdasarkan bulan, tahun, dan kategori"),
    ("BBT-16", "KF-08", "Pencarian produk pada tabel riwayat stok"),
    ("BBT-17", "KF-08", "Filter berdasarkan segmen klaster FSN"),
    ("BBT-18", "KF-04", "Pemrosesan tujuh kode transaksi valid"),
    ("BBT-19", "KF-02", "Durasi pemrosesan ETL dalam batas waktu"),
    ("BBT-20", "KNF-01", "Kecepatan respons kueri OLAP"),
    ("BBT-21", "KF-08", "Pembentukan 3 klaster K-Means dan metrik evaluasi"),
]


@dataclass
class CheckResult:
    parent_id: str
    case_id: str
    status: str  # PASS | FAIL | SKIP
    detail: str
    elapsed_ms: Optional[float] = None


class _NoRedirectHandler(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


class HttpClient:
    """Klien HTTP ringan berbasis stdlib dengan manajemen cookie sesi."""

    def __init__(self, base_url: str, timeout: float = 960.0) -> None:
        self.base_url = base_url.rstrip("/")
        self.timeout = timeout
        self.jar = http.cookiejar.CookieJar()
        self.opener = urllib.request.build_opener(
            urllib.request.HTTPCookieProcessor(self.jar),
            _NoRedirectHandler(),
        )

    def clear_cookies(self) -> None:
        self.jar.clear()

    def request(
        self,
        method: str,
        path: str,
        json_body: Optional[Dict[str, Any]] = None,
        raw_body: Optional[bytes] = None,
        headers: Optional[Dict[str, str]] = None,
        use_jar: bool = True,
    ) -> Tuple[int, Dict[str, str], bytes, float]:
        url = f"{self.base_url}{path}"
        req_headers = dict(headers or {})
        data = raw_body
        if json_body is not None:
            data = json.dumps(json_body).encode("utf-8")
            req_headers.setdefault("Content-Type", "application/json")

        req = urllib.request.Request(url, data=data, headers=req_headers, method=method)
        opener = (
            self.opener
            if use_jar
            else urllib.request.build_opener(_NoRedirectHandler())
        )
        t0 = time.perf_counter()
        try:
            with opener.open(req, timeout=self.timeout) as resp:
                body = resp.read()
                elapsed_ms = (time.perf_counter() - t0) * 1000.0
                return resp.status, dict(resp.headers.items()), body, elapsed_ms
        except urllib.error.HTTPError as err:
            body = err.read()
            elapsed_ms = (time.perf_counter() - t0) * 1000.0
            return err.code, dict(err.headers.items()), body, elapsed_ms

    def get_json(
        self, path: str, headers: Optional[Dict[str, str]] = None, use_jar: bool = True
    ) -> Tuple[int, Dict[str, Any], float]:
        status, _, raw, ms = self.request("GET", path, headers=headers, use_jar=use_jar)
        try:
            parsed = json.loads(raw.decode("utf-8")) if raw else {}
        except json.JSONDecodeError:
            parsed = {"_raw": raw.decode("utf-8", errors="replace")[:300]}
        return status, parsed, ms

    def post_json(
        self,
        path: str,
        payload: Dict[str, Any],
        headers: Optional[Dict[str, str]] = None,
        use_jar: bool = True,
    ) -> Tuple[int, Dict[str, Any], float]:
        status, _, raw, ms = self.request(
            "POST", path, json_body=payload, headers=headers, use_jar=use_jar
        )
        try:
            parsed = json.loads(raw.decode("utf-8")) if raw else {}
        except json.JSONDecodeError:
            parsed = {"_raw": raw.decode("utf-8", errors="replace")[:300]}
        return status, parsed, ms

    def post_multipart_file(
        self, path: str, field_name: str, file_path: Path, filename_override: Optional[str] = None
    ) -> Tuple[int, Dict[str, Any], float]:
        boundary = f"----BBTBoundary{uuid.uuid4().hex}"
        fname = filename_override or file_path.name
        file_bytes = file_path.read_bytes()
        mime = "application/pdf" if fname.lower().endswith(".pdf") else "application/octet-stream"

        body = (
            f"--{boundary}\r\n"
            f'Content-Disposition: form-data; name="{field_name}"; filename="{fname}"\r\n'
            f"Content-Type: {mime}\r\n\r\n"
        ).encode("utf-8") + file_bytes + f"\r\n--{boundary}--\r\n".encode("utf-8")

        headers = {"Content-Type": f"multipart/form-data; boundary={boundary}"}
        status, _, raw, ms = self.request("POST", path, raw_body=body, headers=headers)
        try:
            parsed = json.loads(raw.decode("utf-8")) if raw else {}
        except json.JSONDecodeError:
            parsed = {"_raw": raw.decode("utf-8", errors="replace")[:300]}
        return status, parsed, ms


def build_expired_session_cookie() -> str:
    """Membuat signed cookie ksu_session_token yang sah secara HMAC namun idle > SESSION_MAX_AGE."""
    secret = os.getenv("SESSION_SECRET") or "rahasia_sesi_internal_ksu_sidi_mart_2026"
    max_age_sec = int(os.getenv("SESSION_MAX_AGE_SECONDS") or "1800")
    old_ms = int((time.time() - max_age_sec - 120) * 1000)
    payload = {
        "idUser": 1,
        "username": "admin",
        "namaLengkap": "Staff KSU SIDI Mart",
        "role": "Staff",
        "createdAt": old_ms,
        "lastActivity": old_ms,
    }
    payload_b64 = (
        base64.urlsafe_b64encode(json.dumps(payload, separators=(",", ":")).encode("utf-8"))
        .decode("ascii")
        .rstrip("=")
    )
    sig = hmac.new(secret.encode("utf-8"), payload_b64.encode("utf-8"), hashlib.sha256).hexdigest()
    return f"ksu_session_token={payload_b64}.{sig}"


def clear_data_warehouse() -> None:
    """Tahap 0: Membersihkan seluruh tabel DW & log tanpa menyentuh users & Dim_Transaksi_Stok."""
    with get_psycopg2_connection() as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                TRUNCATE TABLE
                    "Fact_Penjualan",
                    "Fact_Stok",
                    "segmentasi_stok",
                    "evaluasi_klaster",
                    "log_unggah_dokumen",
                    "Dim_Produk",
                    "Dim_Waktu"
                RESTART IDENTITY;
                """
            )
            cur.execute('SELECT COUNT(*) FROM "users";')
            users_cnt = cur.fetchone()[0]
            cur.execute('SELECT COUNT(*) FROM "Dim_Transaksi_Stok";')
            tx_cnt = cur.fetchone()[0]
        conn.commit()
    if users_cnt < 1 or tx_cnt != 7:
        raise RuntimeError(
            f"Prasyarat referensi pasca-clear gagal: users={users_cnt}, Dim_Transaksi_Stok={tx_cnt}"
        )


def query_db_counts() -> Dict[str, Any]:
    with get_psycopg2_connection() as conn:
        with conn.cursor() as cur:
            cur.execute('SELECT COUNT(*) FROM "Fact_Penjualan";')
            sales_total = int(cur.fetchone()[0])
            cur.execute(
                'SELECT COUNT(*) FROM "Fact_Penjualan" WHERE "Void" = FALSE AND "JumlahTerjual" < 0;'
            )
            neg_non_void_sales = int(cur.fetchone()[0])
            cur.execute('SELECT COUNT(*) FROM "Fact_Stok";')
            stock_total = int(cur.fetchone()[0])
            cur.execute(
                """
                SELECT d."KodeTransaksi", COUNT(*)
                FROM "Fact_Stok" fs
                JOIN "Dim_Transaksi_Stok" d ON fs."IDJenisTransaksi" = d."IDJenisTransaksi"
                GROUP BY d."KodeTransaksi"
                ORDER BY d."KodeTransaksi";
                """
            )
            stock_codes = {row[0]: int(row[1]) for row in cur.fetchall()}
            cur.execute(
                """
                SELECT "Klaster", COUNT(*)
                FROM "segmentasi_stok"
                WHERE "Tahun" = 2024
                GROUP BY "Klaster"
                ORDER BY "Klaster";
                """
            )
            cluster_counts = {row[0]: int(row[1]) for row in cur.fetchall()}
            cur.execute(
                """
                SELECT COUNT(*)
                FROM "segmentasi_stok" s
                JOIN "Dim_Produk" p ON s."IDProduk" = p."IDProduk"
                WHERE p."StatusDihapus" = TRUE;
                """
            )
            deleted_in_clusters = int(cur.fetchone()[0])
            cur.execute(
                """
                SELECT "TotalItemAktif", "SilhouetteScore", "DaviesBouldinIndex", "IsValid"
                FROM "evaluasi_klaster"
                WHERE "Tahun" = 2024
                LIMIT 1;
                """
            )
            eval_row = cur.fetchone()
    return {
        "sales_total": sales_total,
        "neg_non_void_sales": neg_non_void_sales,
        "stock_total": stock_total,
        "stock_codes": stock_codes,
        "cluster_counts": cluster_counts,
        "deleted_in_clusters": deleted_in_clusters,
        "eval_row": eval_row,
    }


class BbtRunner:
    def __init__(self, base_url: str, username: str, password: str) -> None:
        self.client = HttpClient(base_url)
        self.username = username
        self.password = password
        self.results: List[CheckResult] = []
        self.preview_batch_id: Optional[str] = None

    def record(
        self, parent_id: str, case_id: str, ok: bool, detail: str, elapsed_ms: Optional[float] = None
    ) -> None:
        status = "PASS" if ok else "FAIL"
        self.results.append(CheckResult(parent_id, case_id, status, detail, elapsed_ms))
        ms_note = f" [{elapsed_ms:.0f} ms]" if elapsed_ms is not None else ""
        print(f"[{status}] {case_id:<8} ({parent_id}): {detail}{ms_note}")

    def skip(self, parent_id: str, case_id: str, reason: str) -> None:
        self.results.append(CheckResult(parent_id, case_id, "SKIP", reason))
        print(f"[SKIP] {case_id:<8} ({parent_id}): {reason}")

    def ensure_logged_in(self) -> bool:
        status, data, _ = self.client.post_json(
            "/api/auth/login", {"username": self.username, "password": self.password}
        )
        return status == 200 and bool(data.get("success"))

    # --- KELOMPOK A: Autentikasi & Sesi ---
    def run_auth_stage(self) -> None:
        self.client.clear_cookies()

        # BBT-02a: Password salah
        st, d, ms = self.client.post_json(
            "/api/auth/login", {"username": self.username, "password": "wrong_password_bbt"}, use_jar=False
        )
        self.record(
            "BBT-02",
            "BBT-02a",
            st == 401 and d.get("error") == "Kredensial tidak valid",
            f"Password salah -> HTTP {st}, error='{d.get('error')}'",
            ms,
        )

        # BBT-02b: Username tidak terdaftar
        st, d, ms = self.client.post_json(
            "/api/auth/login", {"username": "user_tidak_ada_bbt", "password": self.password}, use_jar=False
        )
        self.record(
            "BBT-02",
            "BBT-02b",
            st == 401 and d.get("error") == "Kredensial tidak valid",
            f"Username tidak ada -> HTTP {st}, error='{d.get('error')}'",
            ms,
        )

        # BBT-02c: Akses internal tanpa sesi
        st_page, hdr_page, _, ms1 = self.client.request("GET", "/penjualan", use_jar=False)
        loc = hdr_page.get("Location") or hdr_page.get("location") or ""
        st_api, d_api, ms2 = self.client.get_json("/api/olap/sales", use_jar=False)
        self.record(
            "BBT-02",
            "BBT-02c",
            st_page in (302, 307, 308) and "/login" in loc and st_api == 401,
            f"Tanpa sesi -> /penjualan HTTP {st_page} ({loc}), /api/olap/sales HTTP {st_api} ({d_api.get('code')})",
            ms1 + ms2,
        )

        # BBT-02d: Input kosong (400) + Login -> Logout -> Cek 401
        st_empty, d_empty, _ = self.client.post_json(
            "/api/auth/login", {"username": "", "password": ""}, use_jar=False
        )
        ok_login = self.ensure_logged_in()
        st_out, d_out, _ = self.client.post_json("/api/auth/logout", {})
        st_after, _, _ = self.client.get_json("/api/auth/me")
        self.record(
            "BBT-02",
            "BBT-02d",
            st_empty == 400 and ok_login and st_out == 200 and bool(d_out.get("success")) and st_after == 401,
            f"Empty payload HTTP {st_empty}; Logout HTTP {st_out}; /api/auth/me pasca-logout HTTP {st_after}",
        )

        # BBT-01: Login kredensial valid
        st, d, ms = self.client.post_json(
            "/api/auth/login", {"username": self.username, "password": self.password}
        )
        has_cookie = any(c.name == "ksu_session_token" for c in self.client.jar)
        st_me, d_me, _ = self.client.get_json("/api/auth/me")
        self.record(
            "BBT-01",
            "BBT-01",
            st == 200 and bool(d.get("success")) and has_cookie and st_me == 200 and d_me.get("user", {}).get("role") == "Staff",
            f"Login valid -> HTTP {st}, cookie={has_cookie}, role='{d_me.get('user', {}).get('role')}'",
            ms,
        )

    # --- TAHAP 1 (DB Kosong): BBT-10 ---
    def run_empty_state_stage(self) -> None:
        st1, d1, ms1 = self.client.get_json("/api/dashboard/summary")
        st2, d2, ms2 = self.client.get_json("/api/olap/sales")
        st3, d3, ms3 = self.client.get_json("/api/clustering/stock")
        ok = (
            st1 == 200 and d1.get("hasData") is False
            and st2 == 200 and d2.get("hasData") is False
            and st3 == 200 and d3.get("hasData") is False
        )
        self.record(
            "BBT-10",
            "BBT-10",
            ok,
            f"DB kosong -> summary.hasData={d1.get('hasData')}, sales.hasData={d2.get('hasData')}, stock.hasData={d3.get('hasData')}",
            ms1 + ms2 + ms3,
        )

    # --- TAHAP 2: Validasi Tolak (BBT-05 & BBT-08) ---
    def run_rejection_stage(self) -> None:
        f_missing = FIXTURE_DIR / "invalid_missing_columns.pdf"
        st, d, ms = self.client.post_multipart_file("/api/upload/preview", "files", f_missing)
        missing = d.get("missingColumns") or []
        self.record(
            "BBT-05",
            "BBT-05a",
            st == 400 and d.get("success") is False and set(missing) == {"HARGA", "QTY"},
            f"Kolom hilang -> HTTP {st}, missingColumns={missing}",
            ms,
        )

        f_empty = FIXTURE_DIR / "invalid_empty_scan.pdf"
        st, d, ms = self.client.post_multipart_file("/api/upload/preview", "files", f_empty)
        self.record(
            "BBT-05",
            "BBT-05b",
            st == 400 and d.get("success") is False and len(d.get("missingColumns") or []) == 7,
            f"PDF tanpa teks -> HTTP {st}, missingColumns={len(d.get('missingColumns') or [])}/7",
            ms,
        )

        expected_msg = "Format file tidak didukung. Gunakan file PDF"
        if DATASET_XLSX.exists():
            st, d, ms = self.client.post_multipart_file("/api/upload/preview", "files", DATASET_XLSX)
            self.record(
                "BBT-08",
                "BBT-08a",
                st == 400 and d.get("error") == expected_msg,
                f"Upload .xlsx -> HTTP {st}, error='{d.get('error')}'",
                ms,
            )
        else:
            self.skip("BBT-08", "BBT-08a", "database/src/dataset.xlsx tidak ditemukan")

        if DATASET_CSV.exists():
            st, d, ms = self.client.post_multipart_file("/api/upload/preview", "files", DATASET_CSV)
            self.record(
                "BBT-08",
                "BBT-08b",
                st == 400 and d.get("error") == expected_msg,
                f"Upload .csv -> HTTP {st}, error='{d.get('error')}'",
                ms,
            )
        else:
            self.skip("BBT-08", "BBT-08b", "database/src/dataset.csv tidak ditemukan")

        f_spoof = FIXTURE_DIR / "spoofed_extension.pdf"
        st, d, ms = self.client.post_multipart_file("/api/upload/preview", "files", f_spoof)
        self.record(
            "BBT-08",
            "BBT-08c",
            st == 400 and d.get("error") == expected_msg,
            f"Spoofing ekstensi .pdf -> HTTP {st}, error='{d.get('error')}'",
            ms,
        )

    # --- TAHAP 3: Pratinjau & Commit ETL + K-Means (BBT-04, BBT-06, BBT-19, BBT-18, BBT-21) ---
    def run_preview_and_commit_stage(self, full_mode: bool) -> None:
        target_pdf = DATASET_PDF if full_mode else (FIXTURE_DIR / "sample_7codes_void_neg.pdf")
        st, d, ms = self.client.post_multipart_file("/api/upload/preview", "files", target_pdf)
        preview_rows = d.get("previewRows") or []
        req_cols = {"TANGGAL", "REF#", "KODE", "MASUK", "KELUAR", "HARGA", "QTY"}
        cols_ok = bool(preview_rows) and req_cols.issubset(set(preview_rows[0].keys()))
        self.preview_batch_id = d.get("batchId")
        self.record(
            "BBT-04",
            "BBT-04",
            st == 200 and bool(d.get("success")) and bool(self.preview_batch_id) and cols_ok and d.get("isDuplicate") is False,
            f"Preview {target_pdf.name} -> HTTP {st}, rows={d.get('totalRows')}, batchId={bool(self.preview_batch_id)}, isDuplicate={d.get('isDuplicate')}",
            ms,
        )

        # BBT-06: Deteksi void pada pratinjau (uji dengan sample_7codes_void_neg.pdf jika 25 hal pertama dataset.pdf kebetulan 0 void)
        void_count = int(d.get("voidCount") or 0)
        anomaly_rows = d.get("anomalyRows") or []
        void_in_anomalies = sum(1 for r in anomaly_rows if r.get("Void") is True)
        if void_count == 0 and target_pdf == DATASET_PDF:
            st_s, d_s, ms_s = self.client.post_multipart_file(
                "/api/upload/preview", "files", FIXTURE_DIR / "sample_7codes_void_neg.pdf"
            )
            void_count = int(d_s.get("voidCount") or 0)
            void_in_anomalies = sum(1 for r in (d_s.get("anomalyRows") or []) if r.get("Void") is True)
            self.record(
                "BBT-06",
                "BBT-06",
                st_s == 200 and void_count == 3 and void_in_anomalies == 3,
                f"Deteksi void (sample_7codes_void_neg.pdf) -> voidCount={void_count}, anomalyVoid={void_in_anomalies}",
                ms_s,
            )
        else:
            self.record(
                "BBT-06",
                "BBT-06",
                st == 200 and void_count >= 3 and void_in_anomalies >= 3,
                f"Deteksi void ({target_pdf.name}) -> voidCount={void_count}, anomalyVoid={void_in_anomalies}",
                ms,
            )

        if full_mode:
            if not self.preview_batch_id:
                self.record("BBT-19", "BBT-19", False, "Batch ID tidak tersedia dari tahap preview.")
                return
            st_c, d_c, ms_c = self.client.post_json("/api/upload/commit", {"batchId": self.preview_batch_id})
            elapsed_sec = float(d_c.get("elapsedSeconds") or (ms_c / 1000.0))
            rows_ext = int(d_c.get("rowsExtracted") or 0)
            self.record(
                "BBT-19",
                "BBT-19",
                st_c == 200 and bool(d_c.get("success")) and rows_ext >= 200_000 and elapsed_sec <= 900.0,
                f"Commit dataset.pdf -> HTTP {st_c}, rowsExtracted={rows_ext:,}, elapsed={elapsed_sec:.2f}s (batas <= 900s)",
                ms_c,
            )
        else:
            self.skip("BBT-19", "BBT-19", "Mode non-destructive; jalankan --mode full --confirm-clear untuk benchmark commit 217.036 baris.")

    # --- TAHAP 4: Deduplikasi (BBT-07) ---
    def run_deduplication_stage(self) -> None:
        before = query_db_counts()
        if not DATASET_PDF.exists():
            self.skip("BBT-07", "BBT-07a", "database/src/dataset.pdf tidak ditemukan")
            return

        st_a, d_a, ms_a = self.client.post_multipart_file("/api/upload/preview", "files", DATASET_PDF)
        is_dup_a = bool(d_a.get("isDuplicate"))
        self.record(
            "BBT-07",
            "BBT-07a",
            st_a == 200 and is_dup_a,
            f"Upload ulang dataset.pdf -> HTTP {st_a}, isDuplicate={is_dup_a}, duplicateFiles={d_a.get('duplicateFiles')}",
            ms_a,
        )

        f_copy = FIXTURE_DIR / "dataset_copy_renamed.pdf"
        if f_copy.exists():
            st_b, d_b, ms_b = self.client.post_multipart_file("/api/upload/preview", "files", f_copy)
            dup_batch_id = d_b.get("batchId")
            st_commit_dup = None
            if dup_batch_id:
                st_commit_dup, _, _ = self.client.post_json("/api/upload/commit", {"batchId": dup_batch_id})
            after = query_db_counts()
            counts_unchanged = (
                before["sales_total"] == after["sales_total"]
                and before["stock_total"] == after["stock_total"]
            )
            self.record(
                "BBT-07",
                "BBT-07b",
                st_b == 200 and bool(d_b.get("isDuplicate")) and st_commit_dup == 409 and counts_unchanged,
                f"Salinan nama beda -> preview isDuplicate={d_b.get('isDuplicate')}, direct commit HTTP {st_commit_dup}, DW unchanged={counts_unchanged}",
                ms_b,
            )
        else:
            self.skip("BBT-07", "BBT-07b", "storage/bbt_fixtures/dataset_copy_renamed.pdf tidak tersedia")

    # --- TAHAP 5: Analitik OLAP, Segmentasi, Anomali, 7 Kode & Benchmark ---
    def run_analytics_and_db_stage(self) -> None:
        db = query_db_counts()

        # BBT-18: 7 kode transaksi (5 mutasi di Fact_Stok, 0 SALDO di Fact_Stok, SALE di Fact_Penjualan)
        expected_stock_codes = {"OPN", "TRF+", "TRF-", "ADJ+", "ADJ-"}
        actual_stock_codes = set(db["stock_codes"].keys())
        ok_18 = (
            expected_stock_codes.issubset(actual_stock_codes)
            and "SALDO" not in actual_stock_codes
            and db["sales_total"] > 0
            and db["neg_non_void_sales"] == 0
        )
        self.record(
            "BBT-18",
            "BBT-18",
            ok_18,
            f"Fact_Stok codes={sorted(actual_stock_codes)} (SALDO excluded), Fact_Penjualan={db['sales_total']:,}, nonVoidNegQty={db['neg_non_void_sales']}",
        )

        # BBT-21: Pembentukan 3 klaster + Silhouette >= 0.5 + DBI + eksklusi StatusDihapus
        eval_row = db["eval_row"]
        sil = float(eval_row[1]) if (eval_row and eval_row[1] is not None) else None
        dbi = float(eval_row[2]) if (eval_row and eval_row[2] is not None) else None
        expected_clusters = {"Fast-Moving", "Slow-Moving", "Non-Moving"}
        ok_21 = (
            set(db["cluster_counts"].keys()) == expected_clusters
            and all(v > 0 for v in db["cluster_counts"].values())
            and db["deleted_in_clusters"] == 0
            and sil is not None and sil >= 0.50
            and dbi is not None and dbi > 0
        )
        self.record(
            "BBT-21",
            "BBT-21",
            ok_21,
            f"Klaster={db['cluster_counts']}, deletedInClusters={db['deleted_in_clusters']}, Silhouette={sil}, DBI={dbi}",
        )

        # BBT-09 + BBT-20b: Dashboard penjualan default & roll-up
        st_sales, d_sales, ms_sales = self.client.get_json("/api/olap/sales?tahun=2024&bulan=12")
        st_zero, d_zero, _ = self.client.get_json("/api/olap/sales?tahun=2024&bulan=12&leastMode=zero")
        ok_09 = (
            st_sales == 200
            and d_sales.get("hasData") is True
            and len(d_sales.get("top5Terlaris") or []) == 5
            and len(d_sales.get("top5TidakLaku") or []) > 0
            and len(d_sales.get("top5Teruntung") or []) == 5
            and len(d_sales.get("trenPenjualan") or []) == 12
            and len(d_sales.get("perbandinganKategori") or []) > 0
            and st_zero == 200 and d_zero.get("leastMode") == "zero"
        )
        self.record(
            "BBT-09",
            "BBT-09",
            ok_09,
            f"OLAP sales -> HTTP {st_sales}, top5={len(d_sales.get('top5Terlaris') or [])}, tren={len(d_sales.get('trenPenjualan') or [])} bln, txTotal={d_sales.get('transaksi', {}).get('total')}",
            ms_sales,
        )

        # BBT-11a/b/c: Filter OLAP
        st11a, d11a, ms11a = self.client.get_json("/api/olap/sales?tahun=2024&bulan=6")
        rows11a = d11a.get("transaksi", {}).get("data") or []
        ok11a = st11a == 200 and all(str(r.get("tanggal", "")).startswith("2024-06") for r in rows11a)
        self.record(
            "BBT-11",
            "BBT-11a",
            ok11a,
            f"Slice bulan=6 -> HTTP {st11a}, rows={len(rows11a)}, allJune={ok11a}",
            ms11a,
        )

        st11b, d11b, ms11b = self.client.get_json("/api/olap/sales?tahun=2024&bulan=0")
        ok11b = st11b == 200 and int(d11b.get("transaksi", {}).get("total") or 0) > int(d11a.get("transaksi", {}).get("total") or 0)
        self.record(
            "BBT-11",
            "BBT-11b",
            ok11b,
            f"Roll-up bulan=0 -> HTTP {st11b}, txTotal={d11b.get('transaksi', {}).get('total')}",
            ms11b,
        )

        cats_q = urllib.parse.quote("Pangan,Beras")
        st11c, d11c, ms11c = self.client.get_json(f"/api/olap/sales?tahun=2024&bulan=12&kategori={cats_q}")
        rows11c = d11c.get("transaksi", {}).get("data") or []
        ok11c = st11c == 200 and len(rows11c) > 0 and all(r.get("kategori") in {"Pangan", "Beras"} for r in rows11c)
        self.record(
            "BBT-11",
            "BBT-11c",
            ok11c,
            f"Dice kategori=Pangan,Beras -> HTTP {st11c}, rows={len(rows11c)}, comparisonCats={d11c.get('comparisonCategories')}",
            ms11c,
        )

        # BBT-12a/b/c: Pencarian penjualan
        sample_tx = (d_sales.get("transaksi", {}).get("data") or [{}])[0]
        sample_name_token = (str(sample_tx.get("namaProduk") or "BERAS").split()[0])[:10]
        sample_ref = str(sample_tx.get("noReferensi") or "")

        st12a, d12a, ms12a = self.client.get_json(
            f"/api/olap/sales?tahun=2024&bulan=0&search={urllib.parse.quote(sample_name_token)}"
        )
        rows12a = d12a.get("transaksi", {}).get("data") or []
        ok12a = st12a == 200 and len(rows12a) > 0 and all(
            sample_name_token.lower() in str(r.get("namaProduk", "")).lower()
            or sample_name_token.lower() in str(r.get("noReferensi", "")).lower()
            for r in rows12a
        )
        self.record("BBT-12", "BBT-12a", ok12a, f"Cari nama '{sample_name_token}' -> total={d12a.get('transaksi', {}).get('total')}", ms12a)

        st12b, d12b, ms12b = self.client.get_json(
            f"/api/olap/sales?tahun=2024&bulan=0&search={urllib.parse.quote(sample_ref)}"
        )
        rows12b = d12b.get("transaksi", {}).get("data") or []
        ok12b = st12b == 200 and len(rows12b) > 0 and all(sample_ref.lower() in str(r.get("noReferensi", "")).lower() for r in rows12b)
        self.record("BBT-12", "BBT-12b", ok12b, f"Cari nota '{sample_ref}' -> total={d12b.get('transaksi', {}).get('total')}", ms12b)

        st12c, d12c, ms12c = self.client.get_json(
            "/api/olap/sales?tahun=2024&bulan=0&search=PRODUK_TIDAK_ADA_XYZ999"
        )
        self.record(
            "BBT-12",
            "BBT-12c",
            st12c == 200 and int(d12c.get("transaksi", {}).get("total") or 0) == 0,
            f"Cari tidak ada -> HTTP {st12c}, total={d12c.get('transaksi', {}).get('total')}",
            ms12c,
        )

        # BBT-13: Tampilan segmentasi klaster
        st13, d13, ms13 = self.client.get_json("/api/clustering/stock?tahun=2024&bulan=0")
        ev = d13.get("evaluasi") or {}
        ok13 = (
            st13 == 200
            and d13.get("hasData") is True
            and ev.get("silhouetteScore") is not None
            and ev.get("daviesBouldinIndex") is not None
            and len(d13.get("top5FastMoving") or []) > 0
            and len(d13.get("top5SlowMoving") or []) > 0
            and len(d13.get("top5NonMoving") or []) > 0
            and len(d13.get("scatterPoints") or []) > 0
            and len(d13.get("sentroidNormalized") or []) == 3
        )
        self.record(
            "BBT-13",
            "BBT-13",
            ok13,
            f"Clustering stock -> Silhouette={ev.get('silhouetteScore')}, DBI={ev.get('daviesBouldinIndex')}, scatter={len(d13.get('scatterPoints') or [])}, centroids={len(d13.get('sentroidNormalized') or [])}",
            ms13,
        )

        # BBT-14: Indikator stok negatif
        st_sum, d_sum, ms_sum = self.client.get_json("/api/dashboard/summary?tahun=2024&bulan=12")
        st_neg, d_neg, ms_neg = self.client.get_json("/api/clustering/stock?tahun=2024&bulan=0&negativeOnly=true")
        neg_rows = d_neg.get("riwayatMutasi", {}).get("data") or []
        neg_banner_cnt = int((d_sum.get("negativeStock") or {}).get("totalCount") or 0)
        ok14 = (
            st_sum == 200
            and neg_banner_cnt > 0
            and st_neg == 200
            and len(neg_rows) > 0
            and all(int(r.get("sisaStok", 0)) < 0 for r in neg_rows)
        )
        self.record(
            "BBT-14",
            "BBT-14",
            ok14,
            f"Stok negatif -> bannerCount={neg_banner_cnt}, negativeOnlyRows={len(neg_rows)}, all<0={all(int(r.get('sisaStok', 0)) < 0 for r in neg_rows)}",
            ms_sum + ms_neg,
        )

        # BBT-15: Filter riwayat stok (bulan, tahun, kategori)
        cat_sample = (d13.get("categories") or ["Pangan"])[0]
        st15, d15, ms15 = self.client.get_json(
            f"/api/clustering/stock?tahun=2024&bulan=3&kategori={urllib.parse.quote(cat_sample)}"
        )
        rows15 = d15.get("riwayatMutasi", {}).get("data") or []
        ok15 = (
            st15 == 200
            and len(rows15) > 0
            and all(str(r.get("tanggal", "")).startswith("2024-03") and r.get("kategori") == cat_sample for r in rows15)
        )
        self.record(
            "BBT-15",
            "BBT-15",
            ok15,
            f"Filter stok bulan=3 kategori='{cat_sample}' -> HTTP {st15}, rows={len(rows15)}",
            ms15,
        )

        # BBT-16a/b: Pencarian riwayat stok
        stock_sample = (d13.get("riwayatMutasi", {}).get("data") or [{}])[0]
        st_name_tok = (str(stock_sample.get("namaProduk") or "AQUA").split()[0])[:10]
        st_ref = str(stock_sample.get("noReferensi") or "")

        st16a, d16a, ms16a = self.client.get_json(
            f"/api/clustering/stock?tahun=2024&bulan=0&search={urllib.parse.quote(st_name_tok)}"
        )
        rows16a = d16a.get("riwayatMutasi", {}).get("data") or []
        ok16a = st16a == 200 and len(rows16a) > 0 and all(
            st_name_tok.lower() in str(r.get("namaProduk", "")).lower()
            or st_name_tok.lower() in str(r.get("noReferensi", "")).lower()
            for r in rows16a
        )
        self.record("BBT-16", "BBT-16a", ok16a, f"Cari stok nama '{st_name_tok}' -> total={d16a.get('riwayatMutasi', {}).get('total')}", ms16a)

        st16b, d16b, ms16b = self.client.get_json(
            f"/api/clustering/stock?tahun=2024&bulan=0&search={urllib.parse.quote(st_ref)}"
        )
        rows16b = d16b.get("riwayatMutasi", {}).get("data") or []
        st16_none, d16_none, _ = self.client.get_json(
            "/api/clustering/stock?tahun=2024&bulan=0&search=ZZZ_NOT_FOUND_999"
        )
        ok16b = (
            st16b == 200 and len(rows16b) > 0
            and st16_none == 200 and int(d16_none.get("riwayatMutasi", {}).get("total") or 0) == 0
        )
        self.record("BBT-16", "BBT-16b", ok16b, f"Cari stok nota '{st_ref}' -> rows={len(rows16b)}; notFound total={d16_none.get('riwayatMutasi', {}).get('total')}", ms16b)

        # BBT-17: Filter segmen FSN (uji ketiga segmen)
        seg_ok_all = True
        seg_notes = []
        for seg in ("Fast-Moving", "Slow-Moving", "Non-Moving"):
            st17, d17, _ = self.client.get_json(
                f"/api/clustering/stock?tahun=2024&bulan=0&klaster={urllib.parse.quote(seg)}"
            )
            pts = d17.get("scatterPoints") or []
            muts = d17.get("riwayatMutasi", {}).get("data") or []
            seg_ok = (
                st17 == 200
                and len(pts) > 0
                and all(p.get("klaster") == seg for p in pts)
                and all(m.get("klaster") == seg for m in muts)
            )
            seg_ok_all = seg_ok_all and seg_ok
            seg_notes.append(f"{seg}:{len(pts)}pts/{len(muts)}tx")
        self.record("BBT-17", "BBT-17", seg_ok_all, f"Filter segmen FSN -> {', '.join(seg_notes)}")

        # BBT-20a..d: Benchmark kecepatan respons kueri OLAP (< 5.000 ms)
        benchmarks = [
            ("BBT-20a", "/api/dashboard/summary?tahun=2024&bulan=12"),
            ("BBT-20b", "/api/olap/sales?tahun=2024&bulan=0"),
            ("BBT-20c", f"/api/olap/sales?tahun=2024&bulan=12&kategori={cats_q}&search=BERAS"),
            ("BBT-20d", "/api/clustering/stock?tahun=2024&bulan=0"),
        ]
        for sub_id, url in benchmarks:
            st_b, d_b, ms_b = self.client.get_json(url)
            self.record(
                "BBT-20",
                sub_id,
                st_b == 200 and d_b.get("hasData") is True and ms_b < 5000.0,
                f"GET {url} -> HTTP {st_b}, {ms_b:.1f} ms (batas < 5000 ms)",
                ms_b,
            )

    # --- TAHAP 6: Kedaluwarsa Sesi (BBT-03) ---
    def run_session_expiry_stage(self) -> None:
        expired_cookie = build_expired_session_cookie()
        st_api, d_api, ms1 = self.client.get_json(
            "/api/auth/me", headers={"Cookie": expired_cookie}, use_jar=False
        )
        st_page, hdr_page, _, ms2 = self.client.request(
            "GET", "/", headers={"Cookie": expired_cookie}, use_jar=False
        )
        loc = hdr_page.get("Location") or hdr_page.get("location") or ""
        ok = (
            st_api == 401
            and d_api.get("code") == "SESSION_EXPIRED"
            and d_api.get("error") == "Sesi telah berakhir"
            and st_page in (302, 307, 308)
            and "/login?expired=1" in loc
        )
        self.record(
            "BBT-03",
            "BBT-03b",
            ok,
            f"Token idle >30m -> /api/auth/me HTTP {st_api} ({d_api.get('code')}), / HTTP {st_page} ({loc}). Catatan: uji timer browser riil 30m (BBT-03a) dilakukan manual.",
            ms1 + ms2,
        )

    def build_aggregated_report(self) -> Tuple[List[Dict[str, str]], str]:
        """Mengagregasi seluruh sub-kasus edge case ke tepat 21 baris BBT-01..BBT-21 tanpa sufiks huruf."""
        by_parent: Dict[str, List[CheckResult]] = {bbt_id: [] for bbt_id, _, _ in BBT_CATALOG}
        for r in self.results:
            by_parent.setdefault(r.parent_id, []).append(r)

        rows: List[Dict[str, str]] = []
        md_lines = [
            "# Hasil Eksekusi Otomatis Pengujian Black Box (`BBT-01` s.d. `BBT-21`)",
            "",
            "| ID | Kode Kebutuhan | Skenario Pengujian | Hasil Aktual | Status |",
            "| :---: | :---: | :--- | :--- | :---: |",
        ]

        for bbt_id, req_code, scenario in BBT_CATALOG:
            items = by_parent.get(bbt_id, [])
            if not items:
                status = "Belum Diuji"
                actual = "Tidak dijalankan pada sesi ini."
            elif any(x.status == "FAIL" for x in items):
                status = "Gagal"
                failed = [x.detail for x in items if x.status == "FAIL"]
                actual = "; ".join(failed)
            elif all(x.status == "SKIP" for x in items):
                status = "Dilewati"
                actual = "; ".join(x.detail for x in items)
            else:
                status = "Lulus"
                actual = "; ".join(x.detail for x in items if x.status == "PASS")

            # Bersihkan pipe agar tidak merusak tabel Markdown
            safe_actual = actual.replace("|", "/")
            rows.append(
                {
                    "id": bbt_id,
                    "requirement": req_code,
                    "scenario": scenario,
                    "actual": safe_actual,
                    "status": status,
                }
            )
            md_lines.append(
                f"| **{bbt_id}** | `{req_code}` | {scenario} | {safe_actual} | **{status}** |"
            )

        return rows, "\n".join(md_lines) + "\n"


def main() -> None:
    parser = argparse.ArgumentParser(description="Runner Verifikasi Otomatis Black Box Testing (BBT-01..21)")
    parser.add_argument("--base-url", default="http://localhost:3000", help="Base URL aplikasi Next.js")
    parser.add_argument("--username", default="admin", help="Username akun Staff")
    parser.add_argument("--password", default="password123", help="Password akun Staff")
    parser.add_argument(
        "--mode",
        choices=["non-destructive", "full"],
        default="non-destructive",
        help="non-destructive (aman untuk DB terisi) atau full (clear DB + commit penuh)",
    )
    parser.add_argument(
        "--confirm-clear",
        action="store_true",
        help="Wajib diberikan saat --mode full untuk mengonfirmasi TRUNCATE tabel Data Warehouse",
    )
    parser.add_argument(
        "--report-out",
        default=str(FIXTURE_DIR / "bbt_report.md"),
        help="Path keluaran tabel laporan Markdown (ketat 21 baris BBT-01..BBT-21 tanpa huruf)",
    )
    args = parser.parse_args()

    if args.mode == "full" and not args.confirm_clear:
        print(
            "ERROR: Mode 'full' akan mengosongkan tabel Data Warehouse (TRUNCATE). "
            "Tambahkan flag --confirm-clear jika Anda yakin.",
            file=sys.stderr,
        )
        sys.exit(2)

    print("=== Tahap 0: Menyiapkan Fixture Uji ===")
    generate_all(include_dataset_copy=True)

    if args.mode == "full":
        print("=== Tahap 0: Membersihkan Data Warehouse (TRUNCATE) ===")
        clear_data_warehouse()
        print("Data Warehouse berhasil dikosongkan (users & Dim_Transaksi_Stok dipertahankan).")

    runner = BbtRunner(args.base_url, args.username, args.password)

    print("\n=== Tahap 1: Autentikasi & Kondisi Kosong ===")
    runner.run_auth_stage()
    if args.mode == "full":
        runner.run_empty_state_stage()
    else:
        runner.skip("BBT-10", "BBT-10", "Mode non-destructive; jalankan --mode full --confirm-clear untuk menguji DB kosong.")

    print("\n=== Tahap 2: Validasi Penolakan Berkas ===")
    runner.run_rejection_stage()

    print("\n=== Tahap 3: Pratinjau & Pemrosesan ETL ===")
    runner.run_preview_and_commit_stage(full_mode=(args.mode == "full"))

    print("\n=== Tahap 4: Deduplikasi Berkas (SHA-256) ===")
    runner.run_deduplication_stage()

    print("\n=== Tahap 5: Analitik OLAP, Segmentasi K-Means & Benchmark KNF-01 ===")
    runner.run_analytics_and_db_stage()

    print("\n=== Tahap 6: Kedaluwarsa Sesi Otomatis ===")
    runner.run_session_expiry_stage()

    _, report_md = runner.build_aggregated_report()
    out_path = Path(args.report_out)
    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_text(report_md, encoding="utf-8")

    total_fail = sum(1 for r in runner.results if r.status == "FAIL")
    total_pass = sum(1 for r in runner.results if r.status == "PASS")
    total_skip = sum(1 for r in runner.results if r.status == "SKIP")
    print(f"\n=== Ringkasan Sub-Kasus: PASS={total_pass}, FAIL={total_fail}, SKIP={total_skip} ===")
    print(f"Laporan 21 baris (BBT-01..BBT-21) tersimpan di: {out_path}")

    if total_fail > 0:
        sys.exit(1)


if __name__ == "__main__":
    main()
