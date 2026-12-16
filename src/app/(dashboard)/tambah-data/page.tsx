'use client';

import Link from 'next/link';
import { ChangeEvent, DragEvent, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  Clock,
  FileText,
  RotateCcw,
  Upload,
  X,
  XCircle,
} from 'lucide-react';
import { PdfPreviewTable } from '@/components/tables/PdfPreviewTable';
import { UploadHistoryTable } from '@/components/tables/UploadHistoryTable';
import { GlossaryPopover } from '@/components/ui/GlossaryPopover';
import { ConfirmCommitModal } from '@/components/upload/ConfirmCommitModal';
import { UploadStepper } from '@/components/upload/UploadStepper';
import { formatDate, formatNumber } from '@/lib/formatters';
import { getNextSort } from '@/lib/sorting';
import type { SortDirection, UploadHistorySortKey } from '@/types/common';
import type {
  PdfPreviewResponse,
  UploadCommitResponse,
  UploadHistoryRecord,
  UploadHistoryResponse,
} from '@/types/etl';

type UploadStage = 'idle' | 'uploading' | 'extracting' | 'ready' | 'error';

function formatMb(bytes: number): string {
  if (bytes >= 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(1).replace('.', ',')} MB`;
  }
  if (bytes >= 1024) {
    return `${Math.round(bytes / 1024)} KB`;
  }
  return `${bytes} B`;
}

export default function TambahDataPage() {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const xhrRef = useRef<XMLHttpRequest | null>(null);

  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [stage, setStage] = useState<UploadStage>('idle');
  const [isDragging, setIsDragging] = useState(false);
  const [uploadLoadedBytes, setUploadLoadedBytes] = useState(0);
  const [uploadTotalBytes, setUploadTotalBytes] = useState(0);
  const [committing, setCommitting] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);

  const [preview, setPreview] = useState<PdfPreviewResponse | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [commitSuccess, setCommitSuccess] = useState<UploadCommitResponse | null>(null);

  // Riwayat unggahan
  const [historyRows, setHistoryRows] = useState<UploadHistoryRecord[]>([]);
  const [historyTotal, setHistoryTotal] = useState(0);
  const [historyPage, setHistoryPage] = useState(1);
  const [historyPageSize, setHistoryPageSize] = useState(25);
  const [historySearchInput, setHistorySearchInput] = useState('');
  const [debouncedHistorySearch, setDebouncedHistorySearch] = useState('');
  const [historySortBy, setHistorySortBy] = useState<UploadHistorySortKey>('tanggalUnggah');
  const [historySortDir, setHistorySortDir] = useState<SortDirection>('desc');
  const [historyReloadTick, setHistoryReloadTick] = useState(0);
  const [loadedHistoryKey, setLoadedHistoryKey] = useState('');

  useEffect(() => {
    const t = window.setTimeout(() => {
      setDebouncedHistorySearch(historySearchInput.trim());
      setHistoryPage(1);
    }, 300);
    return () => window.clearTimeout(t);
  }, [historySearchInput]);

  const historyKey = `${historyPage}|${historyPageSize}|${debouncedHistorySearch}|${historySortBy}|${historySortDir}|${historyReloadTick}`;
  const historyLoading = loadedHistoryKey !== historyKey;

  useEffect(() => {
    let active = true;

    async function loadHistory() {
      try {
        const params = new URLSearchParams({
          page: String(historyPage),
          pageSize: String(historyPageSize),
          sortBy: historySortBy,
          sortDir: historySortDir,
        });
        if (debouncedHistorySearch) {
          params.set('search', debouncedHistorySearch);
        }
        const res = await fetch(`/api/upload/history?${params.toString()}`, {
          cache: 'no-store',
        });
        if (!active) return;
        if (res.status === 401) {
          const errJson = (await res.json().catch(() => ({}))) as { code?: string };
          router.replace(errJson.code === 'SESSION_EXPIRED' ? '/login?expired=1' : '/login');
          return;
        }
        const json = (await res.json()) as UploadHistoryResponse;
        if (active && res.ok && json.success) {
          setHistoryRows(json.data);
          setHistoryTotal(json.total);
        }
      } catch {
        // Biarkan riwayat kosong jika fetch awal gagal
      } finally {
        if (active) setLoadedHistoryKey(historyKey);
      }
    }

    void loadHistory();
    return () => {
      active = false;
    };
  }, [
    debouncedHistorySearch,
    historyKey,
    historyPage,
    historyPageSize,
    historySortBy,
    historySortDir,
    router,
  ]);

  function handleHistorySort(columnKey: UploadHistorySortKey) {
    const next = getNextSort(historySortBy, historySortDir, columnKey);
    setHistorySortBy(next.sortBy);
    setHistorySortDir(next.sortDir);
    setHistoryPage(1);
  }

  function runPreviewUpload(files: File[]) {
    if (files.length === 0) {
      setSelectedFiles([]);
      setPreview(null);
      setErrorMsg(null);
      setStage('idle');
      return;
    }

    setSelectedFiles(files);
    setErrorMsg(null);
    setCommitSuccess(null);
    setPreview(null);

    const nonPdf = files.find((f) => !f.name.toLowerCase().endsWith('.pdf'));
    if (nonPdf) {
      setErrorMsg('Format file tidak didukung. Gunakan file PDF');
      setStage('error');
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }

    const totalSize = files.reduce((acc, f) => acc + f.size, 0);
    setUploadLoadedBytes(0);
    setUploadTotalBytes(totalSize);
    setStage('uploading');

    const formData = new FormData();
    for (const file of files) {
      formData.append('files', file);
    }

    const xhr = new XMLHttpRequest();
    xhrRef.current = xhr;

    xhr.upload.onprogress = (ev) => {
      if (ev.lengthComputable) {
        setUploadLoadedBytes(ev.loaded);
        setUploadTotalBytes(ev.total);
        if (ev.loaded >= ev.total) {
          setStage('extracting');
        }
      }
    };

    xhr.upload.onload = () => {
      setStage('extracting');
    };

    xhr.onreadystatechange = () => {
      if (xhr.readyState !== XMLHttpRequest.DONE) return;
      xhrRef.current = null;
      if (fileInputRef.current) fileInputRef.current.value = '';

      if (xhr.status === 0) {
        // Dibatalkan pengguna atau koneksi terputus
        return;
      }

      if (xhr.status === 401) {
        try {
          const errJson = JSON.parse(xhr.responseText) as { code?: string };
          router.replace(errJson.code === 'SESSION_EXPIRED' ? '/login?expired=1' : '/login');
        } catch {
          router.replace('/login');
        }
        return;
      }

      try {
        const json = JSON.parse(xhr.responseText) as PdfPreviewResponse;
        if (xhr.status < 200 || xhr.status >= 300 || !json.success) {
          const missingNote =
            json.missingColumns && json.missingColumns.length > 0
              ? ` (Kolom hilang: ${json.missingColumns.join(', ')})`
              : '';
          setErrorMsg(
            (json.error ||
              'Struktur 7 kolom wajib tidak ditemukan atau file PDF berupa hasil pindai gambar.') +
              missingNote
          );
          setStage('error');
          return;
        }

        setPreview(json);
        setStage('ready');
      } catch {
        setErrorMsg('Gagal memproses respons server saat mengekstrak berkas PDF.');
        setStage('error');
      }
    };

    xhr.onerror = () => {
      xhrRef.current = null;
      setErrorMsg('Gagal mengunggah berkas untuk pratinjau. Coba lagi.');
      setStage('error');
    };

    xhr.open('POST', '/api/upload/preview');
    xhr.send(formData);
  }

  function handleAbortUpload() {
    if (xhrRef.current) {
      xhrRef.current.abort();
      xhrRef.current = null;
    }
    setSelectedFiles([]);
    setPreview(null);
    setErrorMsg(null);
    setStage('idle');
    if (fileInputRef.current) fileInputRef.current.value = '';
  }

  function handleFileSelect(e: ChangeEvent<HTMLInputElement>) {
    const fileList = e.target.files;
    if (!fileList || fileList.length === 0) return;
    runPreviewUpload(Array.from(fileList));
  }

  function handleDrop(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setIsDragging(false);
    if (stage === 'uploading' || stage === 'extracting' || committing) return;
    const dropped = Array.from(e.dataTransfer.files || []);
    if (dropped.length > 0) {
      runPreviewUpload(dropped);
    }
  }

  function handleRemoveFile(fileName: string) {
    const remaining = selectedFiles.filter((f) => f.name !== fileName);
    if (remaining.length === 0) {
      handleCancelPreview();
    } else {
      runPreviewUpload(remaining);
    }
  }

  function handleSkipDuplicates() {
    const dupSet = new Set(preview?.duplicateFiles || []);
    const remaining = selectedFiles.filter((f) => !dupSet.has(f.name));
    if (remaining.length === 0) {
      handleCancelPreview();
    } else {
      runPreviewUpload(remaining);
    }
  }

  function handleCancelPreview() {
    setPreview(null);
    setSelectedFiles([]);
    setErrorMsg(null);
    setStage('idle');
    setConfirmOpen(false);
    if (fileInputRef.current) fileInputRef.current.value = '';
  }

  async function handleConfirmCommit() {
    if (!preview?.batchId || preview.isDuplicate || committing) return;

    setCommitting(true);
    setErrorMsg(null);
    setCommitSuccess(null);

    try {
      const res = await fetch('/api/upload/commit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ batchId: preview.batchId }),
      });

      if (res.status === 401) {
        const errJson = (await res.json().catch(() => ({}))) as { code?: string };
        router.replace(errJson.code === 'SESSION_EXPIRED' ? '/login?expired=1' : '/login');
        return;
      }

      const json = (await res.json()) as UploadCommitResponse;
      if (!res.ok || !json.success) {
        setErrorMsg(json.error || 'Pipeline ETL gagal mengeksekusi penyimpanan.');
        setConfirmOpen(false);
        setStage('error');
        return;
      }

      setCommitSuccess(json);
      setPreview(null);
      setSelectedFiles([]);
      setConfirmOpen(false);
      setStage('idle');
      setHistoryPage(1);
      setHistoryReloadTick((t) => t + 1);
    } catch {
      setErrorMsg('Koneksi terputus saat menjalankan pipeline ETL dan K-Means.');
      setConfirmOpen(false);
      setStage('error');
    } finally {
      setCommitting(false);
    }
  }

  const totalSelectedBytes = selectedFiles.reduce((acc, f) => acc + f.size, 0);
  const uploadPct =
    uploadTotalBytes > 0
      ? Math.min(100, Math.round((uploadLoadedBytes / uploadTotalBytes) * 100))
      : 0;
  const duplicateSummaries = (preview?.files || []).filter((f) => f.is_duplicate);
  const activeStep: 1 | 2 | 3 = commitSuccess || confirmOpen ? 3 : preview ? 2 : 1;
  const step1Subtitle =
    selectedFiles.length > 0
      ? `${selectedFiles.length} file PDF siap (${formatMb(totalSelectedBytes)})`
      : 'Unggah 1 atau beberapa berkas PDF';

  const validRowsForConfirm = Math.max(
    0,
    (preview?.totalRows || 0) - (preview?.voidCount || 0)
  );

  return (
    <div className="space-y-5">
      {/* Header + Tombol Glosarium */}
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
        <div>
          <nav aria-label="Breadcrumb" className="text-xs font-medium text-[#475569]">
            <Link href="/" className="text-[#2563EB] hover:underline">
              Beranda
            </Link>
            <span className="mx-1.5 text-slate-400">&gt;</span>
            <span className="text-[#0F172A] font-semibold">Tambah Data</span>
          </nav>
          <h1 className="text-[28px] leading-[36px] font-semibold text-[#0F172A] tracking-tight mt-0.5">
            Tambah Data
          </h1>
          <p className="text-sm leading-5 text-[#475569] mt-0.5">
            Unggah berkas PDF Stock Control untuk memperbarui data penjualan OLAP dan segmentasi
            stok K-Means
          </p>
        </div>

        <GlossaryPopover
          context="upload"
          variant="button"
          label="Glosarium"
          ariaLabel="Glosarium TRF+, ADJ+, OPN, SALE"
        />
      </div>

      {/* Stepper 3 Langkah */}
      <UploadStepper
        activeStep={activeStep}
        step1Subtitle={step1Subtitle}
        completedAll={Boolean(commitSuccess)}
      />

      {/* Notifikasi Sukses Simpan Data (Langkah 3) */}
      {commitSuccess && (
        <div
          role="status"
          className="rounded-xl border border-[#BBF7D0] bg-[#F0FDF4] p-5 flex items-start gap-3.5"
        >
          <span className="w-9 h-9 rounded-full bg-white border border-[#BBF7D0] inline-flex items-center justify-center shrink-0 mt-0.5">
            <CheckCircle2 className="w-5 h-5 text-[#16A34A]" aria-hidden="true" />
          </span>
          <div className="flex-1 min-w-0 space-y-1.5">
            <p className="text-base font-semibold text-[#166534] tabular-nums">
              {formatNumber(commitSuccess.rowsExtracted || 0)} baris berhasil disimpan
            </p>
            <p className="text-sm text-[#0F172A] leading-5">
              Transaksi void diabaikan secara otomatis. Penjualan dimuat:{' '}
              <strong className="tabular-nums">
                {formatNumber(commitSuccess.saleRowsLoaded || 0)}
              </strong>{' '}
              baris, Mutasi Stok:{' '}
              <strong className="tabular-nums">
                {formatNumber(commitSuccess.stockRowsLoaded || 0)}
              </strong>{' '}
              baris dalam{' '}
              <strong className="tabular-nums">{commitSuccess.elapsedSeconds ?? 0} detik</strong>.
              Analisis penjualan OLAP dan klasterisasi stok K-Means telah diperbarui.
            </p>
            {commitSuccess.clusteringResults?.map((cr) => (
              <p key={cr.year} className="text-xs text-[#166534] tabular-nums">
                {cr.clustering_status === 'completed' && cr.evaluation
                  ? `Klasterisasi Tahun ${cr.year}: ${formatNumber(
                      cr.total_items_clustered
                    )} item aktif · Silhouette = ${
                      cr.evaluation.silhouette_score !== null
                        ? cr.evaluation.silhouette_score.toFixed(4)
                        : '—'
                    } · DBI = ${
                      cr.evaluation.davies_bouldin_index !== null
                        ? cr.evaluation.davies_bouldin_index.toFixed(4)
                        : '—'
                    }`
                  : cr.message}
              </p>
            ))}
            <div className="pt-1">
              <Link
                href="/stok-barang"
                className="inline-flex items-center gap-1 text-sm font-semibold text-[#2563EB] hover:text-[#1D4ED8]"
              >
                <span>Lihat Halaman Stok</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* Langkah 1 : Pilih File PDF */}
      <section className="bg-white border border-[#E2E8F0] rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="text-lg leading-7 font-semibold text-[#0F172A]">
              Langkah 1 : Pilih File PDF
            </h2>
            <p className="text-xs leading-4 text-[#475569] mt-0.5">
              Mendukung unggah tunggal atau banyak berkas laporan Stock Control (.pdf) sekaligus
            </p>
          </div>

          {stage === 'ready' && preview && !preview.isDuplicate && (
            <span className="inline-flex items-center gap-1.5 h-7 px-3 rounded-full bg-[#F0FDF4] border border-[#BBF7D0] text-[#166534] text-xs font-semibold">
              <Check className="w-3.5 h-3.5 text-[#16A34A]" aria-hidden="true" />
              <span>{selectedFiles.length} berkas siap diperiksa</span>
            </span>
          )}
        </div>

        <input
          id="pdf-upload-input"
          name="pdf-upload-input"
          ref={fileInputRef}
          type="file"
          multiple
          onChange={handleFileSelect}
          className="hidden"
          aria-label="Pilih berkas PDF laporan stock control"
        />

        {/* Dropzone (State 1a Kosong / Compact saat Ready) */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            if (stage !== 'uploading' && stage !== 'extracting' && !committing) {
              setIsDragging(true);
            }
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          className={`rounded-xl border-2 border-dashed transition-colors ${
            isDragging
              ? 'border-[#2563EB] bg-[#EFF6FF]'
              : 'border-[#CBD5E1] bg-[#F8FAFC] hover:border-[#64748B]'
          } ${
            stage === 'idle' && selectedFiles.length === 0
              ? 'px-6 py-10 flex flex-col items-center justify-center text-center gap-3'
              : 'px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3'
          }`}
        >
          <div
            className={
              stage === 'idle' && selectedFiles.length === 0
                ? 'flex flex-col items-center gap-2'
                : 'flex items-center gap-3 min-w-0'
            }
          >
            <span className="w-10 h-10 rounded-lg bg-[#EFF6FF] text-[#2563EB] inline-flex items-center justify-center shrink-0">
              <Upload className="w-5 h-5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-[#0F172A]">
                Tarik file PDF ke sini atau Pilih File
              </p>
              <p className="text-xs text-[#475569] mt-0.5">
                Format wajib: 7 kolom Stock Control (TANGGAL, REF#, KODE, MASUK, KELUAR, HARGA,
                QTY) · Maks. 50 MB/berkas
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={stage === 'uploading' || stage === 'extracting' || committing}
            onClick={() => fileInputRef.current?.click()}
            className="h-10 px-5 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-semibold transition-colors shrink-0 disabled:opacity-50 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
          >
            Pilih File
          </button>
        </div>

        {/* State 1b — Mengunggah (Progress Bar) */}
        {stage === 'uploading' && (
          <div className="rounded-xl border border-[#BFDBFE] bg-[#EFF6FF]/60 p-4 space-y-2.5">
            <div className="flex items-center justify-between gap-2 text-sm">
              <span className="inline-flex items-center gap-2 font-mono text-xs font-semibold text-[#0F172A] truncate">
                <FileText className="w-4 h-4 text-[#2563EB] shrink-0" aria-hidden="true" />
                <span className="truncate">
                  {selectedFiles.map((f) => f.name).join(', ')}
                </span>
              </span>
              <span className="font-semibold text-[#2563EB] tabular-nums shrink-0">
                {uploadPct}%
              </span>
            </div>
            <div className="w-full h-2 rounded-full bg-white overflow-hidden">
              <div
                className="h-full bg-[#2563EB] rounded-full transition-all"
                style={{ width: `${Math.max(6, uploadPct)}%` }}
              />
            </div>
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs text-[#1E40AF] tabular-nums">
                Mengunggah {formatMb(uploadLoadedBytes)} dari {formatMb(uploadTotalBytes)}...
              </p>
              <button
                type="button"
                onClick={handleAbortUpload}
                className="h-9 px-3.5 rounded-lg border border-[#64748B] bg-white hover:bg-slate-50 text-xs font-semibold text-[#0F172A] cursor-pointer"
              >
                Batalkan
              </button>
            </div>
          </div>
        )}

        {/* State 1c — Mengekstrak PDF */}
        {stage === 'extracting' && (
          <div className="rounded-xl border border-[#BFDBFE] bg-[#EFF6FF]/60 p-4 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-2 text-sm font-semibold text-[#1E40AF]">
                <Clock className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
                <span>Mengekstrak halaman PDF...</span>
              </span>
              <button
                type="button"
                onClick={handleAbortUpload}
                className="h-9 px-3.5 rounded-lg border border-[#64748B] bg-white hover:bg-slate-50 text-xs font-semibold text-[#0F172A] cursor-pointer"
              >
                Batalkan
              </button>
            </div>
            <div className="w-full h-2 rounded-full bg-white overflow-hidden">
              <div className="h-full w-2/3 bg-[#2563EB] rounded-full animate-pulse" />
            </div>
            <p className="text-xs text-[#475569]">
              Memvalidasi 7 kolom wajib serta mendeteksi pola 3 baris void dan stok negatif secara
              otomatis.
            </p>
          </div>
        )}

        {/* State 1d — Gagal Dibaca */}
        {stage === 'error' && errorMsg && (
          <div
            role="alert"
            className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-4 space-y-2.5"
          >
            <div className="flex items-start gap-2.5">
              <XCircle className="w-5 h-5 text-[#DC2626] shrink-0 mt-0.5" aria-hidden="true" />
              <div className="min-w-0 space-y-1">
                <p className="text-sm font-semibold text-[#991B1B]">
                  File tidak terbaca — coba lagi
                </p>
                {selectedFiles.length > 0 && (
                  <p className="font-mono text-xs text-[#0F172A]">
                    {selectedFiles.map((f) => `${f.name} (${formatMb(f.size)})`).join(', ')}
                  </p>
                )}
                <p className="text-xs text-[#991B1B] leading-5">{errorMsg}</p>
              </div>
            </div>
            <div className="flex items-center gap-2 pl-7">
              {selectedFiles.length > 0 && (
                <button
                  type="button"
                  onClick={() => runPreviewUpload(selectedFiles)}
                  className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg border border-[#64748B] bg-white hover:bg-slate-50 text-xs font-semibold text-[#0F172A] cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Coba lagi</span>
                </button>
              )}
              <button
                type="button"
                onClick={handleCancelPreview}
                className="inline-flex items-center h-9 px-3.5 rounded-lg border border-[#FECACA] bg-white hover:bg-red-50 text-xs font-semibold text-[#991B1B] cursor-pointer"
              >
                Hapus
              </button>
            </div>
          </div>
        )}

        {/* State 1e — File Duplikat (Hanya tombol Lewati sesuai keputusan pengguna) */}
        {preview?.isDuplicate && (
          <div
            role="alert"
            className="rounded-xl border border-[#FDE68A] bg-[#FFFBEB] p-4 space-y-2.5"
          >
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="w-5 h-5 text-[#D97706] shrink-0 mt-0.5" aria-hidden="true" />
              <div className="min-w-0 space-y-1">
                <p className="text-sm font-semibold text-[#92400E]">
                  {duplicateSummaries.length === 1 && duplicateSummaries[0].duplicate_uploaded_at
                    ? `File ini sudah diunggah pada ${formatDate(
                        duplicateSummaries[0].duplicate_uploaded_at
                      )}`
                    : 'Berkas terdeteksi duplikat (sudah pernah diunggah)'}
                </p>
                <p className="font-mono text-xs text-[#0F172A]">
                  {duplicateSummaries.length > 0
                    ? duplicateSummaries
                        .map((f) => `${f.file_name} (${formatMb(f.size_bytes)})`)
                        .join(', ')
                    : (preview.duplicateFiles || []).join(', ')}
                </p>
                <p className="text-xs text-[#92400E] leading-5">
                  Pilih <strong>Lewati</strong> untuk mempertahankan berkas lama dan mengeluarkan
                  berkas duplikat dari daftar unggah. Tombol Simpan dinonaktifkan selama berkas
                  duplikat masih ada dalam batch.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 pl-7">
              <button
                type="button"
                onClick={handleSkipDuplicates}
                className="inline-flex items-center h-9 px-4 rounded-lg border border-[#64748B] bg-white hover:bg-slate-50 text-xs font-semibold text-[#0F172A] cursor-pointer"
              >
                Lewati
              </button>
            </div>
          </div>
        )}

        {/* Daftar File Chips yang Berhasil Diekstrak */}
        {stage === 'ready' && preview?.files && preview.files.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {preview.files.map((f) => (
              <div
                key={f.file_hash || f.file_name}
                className={`flex items-center justify-between gap-3 rounded-lg border px-3.5 py-2.5 ${
                  f.is_duplicate
                    ? 'border-[#FDE68A] bg-[#FFFBEB]/60'
                    : 'border-[#E2E8F0] bg-[#F8FAFC]'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <FileText className="w-4 h-4 text-[#2563EB] shrink-0" aria-hidden="true" />
                  <div className="min-w-0">
                    <p className="font-mono text-xs font-semibold text-[#0F172A] truncate">
                      {f.file_name}
                    </p>
                    <p className="text-xs text-[#166534] tabular-nums mt-0.5">
                      {formatMb(f.size_bytes)} ·{' '}
                      {f.is_duplicate
                        ? 'Duplikat'
                        : `Terekstrak (${formatNumber(f.total_pages)} halaman)`}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleRemoveFile(f.file_name)}
                  aria-label={`Hapus ${f.file_name}`}
                  className="w-8 h-8 rounded-md flex items-center justify-center text-[#475569] hover:bg-slate-200/70 hover:text-[#0F172A] shrink-0 cursor-pointer"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Langkah 2 : Pratinjau Data Terekstrak */}
      {preview && (
        <PdfPreviewTable
          preview={preview}
          committing={committing}
          onCancel={handleCancelPreview}
          onRequestCommit={() => setConfirmOpen(true)}
        />
      )}

      {/* Langkah 3 : Dialog Konfirmasi Simpan Data */}
      <ConfirmCommitModal
        open={confirmOpen}
        validRowCount={validRowsForConfirm}
        voidCount={preview?.voidCount || 0}
        isSampled={preview?.isSampled}
        committing={committing}
        onCancel={() => setConfirmOpen(false)}
        onConfirm={handleConfirmCommit}
      />

      {/* Tabel Riwayat File Diunggah */}
      <UploadHistoryTable
        rows={historyRows}
        total={historyTotal}
        page={historyPage}
        pageSize={historyPageSize}
        searchValue={historySearchInput}
        sortBy={historySortBy}
        sortDir={historySortDir}
        onSearchChange={setHistorySearchInput}
        onSort={handleHistorySort}
        onPageChange={setHistoryPage}
        onPageSizeChange={(nextSize) => {
          setHistoryPageSize(nextSize);
          setHistoryPage(1);
        }}
        loading={historyLoading}
      />
    </div>
  );
}
