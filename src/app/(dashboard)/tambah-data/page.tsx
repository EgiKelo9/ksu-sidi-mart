'use client';

import { ChangeEvent, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  FileText,
  Loader2,
  Plus,
} from 'lucide-react';
import { PdfPreviewTable } from '@/components/tables/PdfPreviewTable';
import { UploadHistoryTable } from '@/components/tables/UploadHistoryTable';
import { formatNumber } from '@/lib/formatters';
import { getNextSort } from '@/lib/sorting';
import type { SortDirection, UploadHistorySortKey } from '@/types/common';
import type {
  PdfPreviewResponse,
  UploadCommitResponse,
  UploadHistoryRecord,
  UploadHistoryResponse,
} from '@/types/etl';

export default function TambahDataPage() {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [selectedFileNames, setSelectedFileNames] = useState<string[]>([]);
  const [previewing, setPreviewing] = useState(false);
  const [committing, setCommitting] = useState(false);
  const [preview, setPreview] = useState<PdfPreviewResponse | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [commitSuccess, setCommitSuccess] = useState<UploadCommitResponse | null>(null);

  const [historyRows, setHistoryRows] = useState<UploadHistoryRecord[]>([]);
  const [historyTotal, setHistoryTotal] = useState(0);
  const [historyPage, setHistoryPage] = useState(1);
  const [historySortBy, setHistorySortBy] = useState<UploadHistorySortKey>('tanggalUnggah');
  const [historySortDir, setHistorySortDir] = useState<SortDirection>('desc');
  const [historyReloadTick, setHistoryReloadTick] = useState(0);
  const [loadedHistoryKey, setLoadedHistoryKey] = useState('');

  const historyKey = `${historyPage}|${historySortBy}|${historySortDir}|${historyReloadTick}`;
  const historyLoading = loadedHistoryKey !== historyKey;

  useEffect(() => {
    let active = true;

    async function loadHistory() {
      try {
        const params = new URLSearchParams({
          page: String(historyPage),
          pageSize: '10',
          sortBy: historySortBy,
          sortDir: historySortDir,
        });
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
        // Biarkan history tetap kosong jika gagal fetch awal
      } finally {
        if (active) setLoadedHistoryKey(historyKey);
      }
    }

    void loadHistory();
    return () => {
      active = false;
    };
  }, [historyKey, historyPage, historySortBy, historySortDir, router]);

  function handleHistorySort(columnKey: UploadHistorySortKey) {
    const next = getNextSort(historySortBy, historySortDir, columnKey);
    setHistorySortBy(next.sortBy);
    setHistorySortDir(next.sortDir);
    setHistoryPage(1);
  }

  async function handleFileSelect(e: ChangeEvent<HTMLInputElement>) {
    const fileList = e.target.files;
    if (!fileList || fileList.length === 0) return;

    const files = Array.from(fileList);
    setSelectedFileNames(files.map((f) => f.name));
    setErrorMsg(null);
    setCommitSuccess(null);
    setPreview(null);

    const nonPdf = files.find((f) => !f.name.toLowerCase().endsWith('.pdf'));
    if (nonPdf) {
      setErrorMsg('Format file tidak didukung. Gunakan file PDF');
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }

    setPreviewing(true);
    try {
      const formData = new FormData();
      for (const file of files) {
        formData.append('files', file);
      }

      const res = await fetch('/api/upload/preview', {
        method: 'POST',
        body: formData,
      });

      if (res.status === 401) {
        const errJson = (await res.json().catch(() => ({}))) as { code?: string };
        router.replace(errJson.code === 'SESSION_EXPIRED' ? '/login?expired=1' : '/login');
        return;
      }

      const json = (await res.json()) as PdfPreviewResponse;
      if (!res.ok || !json.success) {
        const missingNote =
          json.missingColumns && json.missingColumns.length > 0
            ? ` (Kolom hilang: ${json.missingColumns.join(', ')})`
            : '';
        setErrorMsg((json.error || 'Berkas PDF tidak valid.') + missingNote);
        return;
      }

      setPreview(json);
    } catch {
      setErrorMsg('Gagal mengunggah berkas untuk pratinjau. Coba lagi.');
    } finally {
      setPreviewing(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  }

  function handleCancelPreview() {
    setPreview(null);
    setSelectedFileNames([]);
    setErrorMsg(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  }

  async function handleCommit() {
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
        return;
      }

      setCommitSuccess(json);
      setPreview(null);
      setSelectedFileNames([]);
      setHistoryPage(1);
      setHistoryReloadTick((t) => t + 1);
    } catch {
      setErrorMsg('Koneksi terputus saat menjalankan pipeline ETL dan K-Means.');
    } finally {
      setCommitting(false);
    }
  }

  return (
    <div className="space-y-5">
      <div>
        <p className="text-xs font-medium text-slate-400">
          Beranda <span className="mx-1">&gt;</span>{' '}
          <span className="text-slate-600 font-semibold">Tambah Data</span>
        </p>
        <h1 className="text-2xl font-bold text-slate-900 tracking-tight mt-0.5">
          Tambah Data
        </h1>
        <p className="text-sm text-slate-500 mt-0.5">
          Unggah berkas PDF laporan stock control KSU SIDI Mart untuk proses ETL dan segmentasi stok
        </p>
      </div>

      <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          <div
            onClick={() => !previewing && !committing && fileInputRef.current?.click()}
            className="flex-1 flex items-center gap-2.5 h-11 px-4 rounded-xl border border-slate-200 bg-[#F8FAFC] hover:border-slate-300 cursor-pointer min-w-0 transition-colors"
          >
            <FileText className="w-4 h-4 text-slate-400 shrink-0" />
            <span className="font-mono text-xs text-slate-700 truncate">
              {selectedFileNames.length > 0
                ? selectedFileNames.join(', ')
                : 'Belum ada berkas dipilih (klik untuk memilih satu atau beberapa berkas .pdf)'}
            </span>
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

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={previewing || committing}
            className="h-11 px-5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-semibold shadow-xs transition-colors inline-flex items-center justify-center gap-2 shrink-0 disabled:opacity-60 cursor-pointer"
          >
            {previewing ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Mengekstrak...</span>
              </>
            ) : (
              <>
                <Plus className="w-4 h-4" />
                <span>Pilih File PDF</span>
              </>
            )}
          </button>
        </div>

        <p className="text-xs text-slate-400 mt-2.5">
          Mendukung unggah batch (.pdf) dengan 7 kolom wajib: TANGGAL, REF#, KODE, MASUK, KELUAR, HARGA, QTY.
        </p>

        {errorMsg && (
          <div
            role="alert"
            className="mt-4 flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
            <span>{errorMsg}</span>
          </div>
        )}

        {preview?.isDuplicate && (
          <div
            role="alert"
            className="mt-4 flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800"
          >
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
            <div>
              <p className="font-semibold">Berkas terdeteksi duplikat (sudah pernah diunggah)</p>
              <p className="text-xs mt-0.5">
                Berkas berikut sudah tersimpan di Data Warehouse:{' '}
                <span className="font-mono font-semibold">
                  {(preview.duplicateFiles || []).join(', ')}
                </span>
                . Tombol Simpan dinonaktifkan untuk mencegah duplikasi data.
              </p>
            </div>
          </div>
        )}

        {commitSuccess && (
          <div
            role="status"
            className="mt-4 flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3.5 text-sm text-emerald-800"
          >
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-[#16A34A]" />
            <div className="space-y-1">
              <p className="font-semibold">{commitSuccess.message}</p>
              <p className="text-xs text-emerald-700">
                Total diekstrak: <strong>{formatNumber(commitSuccess.rowsExtracted || 0)}</strong> baris
                (Penjualan: <strong>{formatNumber(commitSuccess.saleRowsLoaded || 0)}</strong>, Mutasi Stok:{' '}
                <strong>{formatNumber(commitSuccess.stockRowsLoaded || 0)}</strong>) dalam{' '}
                <strong>{commitSuccess.elapsedSeconds ?? 0} detik</strong>.
              </p>
              {commitSuccess.clusteringResults?.map((cr) => (
                <p key={cr.year} className="text-xs text-emerald-700">
                  {cr.clustering_status === 'completed' && cr.evaluation
                    ? `Klasterisasi Tahun ${cr.year}: ${formatNumber(cr.total_items_clustered)} item aktif | Silhouette = ${cr.evaluation.silhouette_score} | DBI = ${cr.evaluation.davies_bouldin_index}`
                    : cr.message}
                </p>
              ))}
            </div>
          </div>
        )}
      </div>

      {preview && (
        <PdfPreviewTable
          preview={preview}
          committing={committing}
          onCancel={handleCancelPreview}
          onCommit={handleCommit}
        />
      )}

      <UploadHistoryTable
        rows={historyRows}
        total={historyTotal}
        page={historyPage}
        pageSize={10}
        sortBy={historySortBy}
        sortDir={historySortDir}
        onSort={handleHistorySort}
        onPageChange={setHistoryPage}
        loading={historyLoading}
      />
    </div>
  );
}
