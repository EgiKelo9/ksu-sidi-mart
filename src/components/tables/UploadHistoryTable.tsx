'use client';

import { useState } from 'react';
import {
  Check,
  Clock,
  FileText,
  MoreVertical,
  Search,
  SearchX,
  X,
  XCircle,
} from 'lucide-react';
import { Pagination } from '@/components/layout/Pagination';
import { SortableHeader } from '@/components/tables/SortableHeader';
import { formatDate, formatNumber } from '@/lib/formatters';
import type { SortDirection, UploadHistorySortKey } from '@/types/common';
import type { UploadHistoryRecord } from '@/types/etl';

interface UploadHistoryTableProps {
  rows: UploadHistoryRecord[];
  total: number;
  page: number;
  pageSize: number;
  searchValue: string;
  sortBy: UploadHistorySortKey;
  sortDir: SortDirection;
  onSearchChange: (val: string) => void;
  onSort: (columnKey: UploadHistorySortKey) => void;
  onPageChange: (nextPage: number) => void;
  onPageSizeChange: (nextSize: number) => void;
  loading?: boolean;
}

function formatFileSize(bytes: number): string {
  if (bytes >= 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(2).replace('.', ',')} MB`;
  }
  if (bytes >= 1024) {
    return `${Math.round(bytes / 1024)} KB`;
  }
  return `${bytes} B`;
}

export function UploadHistoryTable({
  rows,
  total,
  page,
  pageSize,
  searchValue,
  sortBy,
  sortDir,
  onSearchChange,
  onSort,
  onPageChange,
  onPageSizeChange,
  loading = false,
}: UploadHistoryTableProps) {
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const hasSearch = searchValue.trim().length > 0;
  const showSkeleton = loading && rows.length === 0;

  return (
    <div className="bg-white border border-[#E2E8F0] rounded-xl overflow-hidden">
      {/* Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-5 py-4 border-b border-[#E2E8F0]">
        <div>
          <h2 className="text-lg leading-7 font-semibold text-[#0F172A]">
            Riwayat File Diunggah
          </h2>
          <p className="text-xs leading-4 text-[#475569] mt-0.5">
            Log berkas PDF yang diproses ke sistem · Format tanggal DD/MM/YYYY
          </p>
        </div>

        <div className="relative w-full sm:w-72 shrink-0">
          <Search
            className="w-4 h-4 text-[#475569] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            id="upload-history-search"
            name="upload-history-search"
            type="text"
            value={searchValue}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Cari nama file atau cakupan..."
            className={`w-full h-10 pl-9 rounded-lg border text-sm text-[#0F172A] placeholder:text-[#475569] bg-white focus:outline-none focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/20 ${
              hasSearch ? 'pr-9 border-[#2563EB]' : 'pr-3 border-[#64748B]'
            }`}
          />
          {hasSearch && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              aria-label="Hapus pencarian riwayat"
              className="absolute right-1 top-1/2 -translate-y-1/2 w-8 h-8 rounded-md flex items-center justify-center text-[#475569] hover:bg-slate-100 cursor-pointer"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {/* Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse min-w-[780px]">
          <thead className="sticky top-0 z-10 bg-[#F1F5F9] border-b border-[#E2E8F0]">
            <tr>
              <SortableHeader
                label="NAMA FILE"
                columnKey="namaFile"
                activeSortBy={sortBy}
                activeSortDir={sortDir}
                onSort={onSort}
                className="pl-5 pr-3"
              />
              <SortableHeader
                label="TANGGAL"
                columnKey="tanggalUnggah"
                activeSortBy={sortBy}
                activeSortDir={sortDir}
                onSort={onSort}
                className="px-3"
              />
              <SortableHeader
                label="CAKUPAN"
                columnKey="cakupanKategori"
                activeSortBy={sortBy}
                activeSortDir={sortDir}
                onSort={onSort}
                className="px-3"
              />
              <SortableHeader
                label="JUMLAH BARIS"
                columnKey="jumlahBaris"
                activeSortBy={sortBy}
                activeSortDir={sortDir}
                onSort={onSort}
                align="right"
                className="px-3"
              />
              <SortableHeader
                label="STATUS"
                columnKey="status"
                activeSortBy={sortBy}
                activeSortDir={sortDir}
                onSort={onSort}
                className="px-3"
              />
              <th
                scope="col"
                className="h-11 pl-3 pr-5 text-right text-xs font-semibold uppercase tracking-wide text-[#475569] w-20"
              >
                AKSI
              </th>
            </tr>
          </thead>

          <tbody className="divide-y divide-[#E2E8F0] text-sm">
            {showSkeleton ? (
              Array.from({ length: 5 }).map((_, i) => (
                <tr key={`uh-skel-${i}`} className="h-12">
                  <td className="pl-5 pr-3">
                    <div className="h-3.5 w-52 rounded-full bg-slate-200 animate-pulse" />
                  </td>
                  <td className="px-3">
                    <div className="h-3.5 w-20 rounded-full bg-slate-200 animate-pulse" />
                  </td>
                  <td className="px-3">
                    <div className="h-5 w-24 rounded-full bg-slate-200 animate-pulse" />
                  </td>
                  <td className="px-3">
                    <div className="h-3.5 w-14 rounded-full bg-slate-200 animate-pulse ml-auto" />
                  </td>
                  <td className="px-3">
                    <div className="h-5 w-24 rounded-full bg-slate-200 animate-pulse" />
                  </td>
                  <td className="pl-3 pr-5">
                    <div className="h-6 w-6 rounded-md bg-slate-200 animate-pulse ml-auto" />
                  </td>
                </tr>
              ))
            ) : rows.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-14 px-6 text-center">
                  <div className="max-w-md mx-auto flex flex-col items-center gap-2.5">
                    <div className="w-11 h-11 rounded-full bg-[#F1F5F9] flex items-center justify-center text-[#475569]">
                      <SearchX className="w-5 h-5" aria-hidden="true" />
                    </div>
                    <p className="text-sm font-semibold text-[#0F172A]">
                      {hasSearch
                        ? `Tidak ada riwayat untuk "${searchValue.trim()}"`
                        : 'Belum ada berkas PDF yang pernah diunggah'}
                    </p>
                    {hasSearch && (
                      <button
                        type="button"
                        onClick={() => onSearchChange('')}
                        className="mt-1 h-10 px-4 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-semibold cursor-pointer"
                      >
                        Hapus pencarian
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ) : (
              rows.map((row) => {
                const statusLower = row.status.toLowerCase();
                const isSuccess = statusLower === 'tersimpan' || statusLower === 'success';
                const isProcessing = statusLower === 'diproses' || statusLower === 'processing';
                const isExpanded = expandedId === row.idLog;

                return (
                  <tr
                    key={row.idLog}
                    className={`transition-colors ${
                      loading ? 'opacity-60' : ''
                    } ${isExpanded ? 'bg-[#EFF6FF]/40' : 'hover:bg-[#F8FAFC]'}`}
                  >
                    <td className="pl-5 pr-3 py-3 align-top">
                      <div className="flex items-center gap-2.5">
                        <FileText className="w-4 h-4 text-[#2563EB] shrink-0" aria-hidden="true" />
                        <span className="font-mono text-xs font-semibold text-[#0F172A] break-all">
                          {row.namaFile}
                        </span>
                      </div>
                      {isExpanded && (
                        <div className="mt-2.5 rounded-lg bg-white border border-[#E2E8F0] p-3 text-xs text-[#475569] space-y-1 max-w-[520px]">
                          <p className="tabular-nums">
                            Ukuran:{' '}
                            <span className="font-semibold text-[#0F172A]">
                              {formatFileSize(row.ukuranBytes)}
                            </span>{' '}
                            · Total Baris:{' '}
                            <span className="font-semibold text-[#0F172A]">
                              {formatNumber(row.jumlahBaris)}
                            </span>
                          </p>
                          <p className="font-mono text-[11px] text-[#475569] break-all">
                            SHA-256: {row.fileHash}
                          </p>
                          {row.pesan && (
                            <p className="text-[#0F172A] leading-relaxed pt-0.5">{row.pesan}</p>
                          )}
                        </div>
                      )}
                    </td>
                    <td className="px-3 py-3 text-[#475569] tabular-nums whitespace-nowrap align-top">
                      {formatDate(row.tanggalUnggah)}
                    </td>
                    <td className="px-3 py-3 align-top">
                      {row.cakupanKategori && row.cakupanKategori !== '-' ? (
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[#F1F5F9] text-[#0F172A] border border-[#E2E8F0] whitespace-nowrap">
                          {row.cakupanKategori}
                        </span>
                      ) : (
                        <span className="text-[#475569]">—</span>
                      )}
                    </td>
                    <td className="px-3 py-3 text-right font-semibold text-[#0F172A] tabular-nums whitespace-nowrap align-top">
                      {formatNumber(row.jumlahBaris)}
                    </td>
                    <td className="px-3 py-3 align-top">
                      {isSuccess ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold border bg-[#F0FDF4] text-[#166534] border-[#BBF7D0] whitespace-nowrap">
                          <Check className="w-3.5 h-3.5 text-[#16A34A]" aria-hidden="true" />
                          <span>Tersimpan</span>
                        </span>
                      ) : isProcessing ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold border bg-[#EFF6FF] text-[#1E40AF] border-[#BFDBFE] whitespace-nowrap">
                          <Clock className="w-3.5 h-3.5 text-[#2563EB]" aria-hidden="true" />
                          <span>Diproses</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold border bg-[#FEF2F2] text-[#991B1B] border-[#FECACA] whitespace-nowrap">
                          <XCircle className="w-3.5 h-3.5 text-[#DC2626]" aria-hidden="true" />
                          <span>{row.status || 'Gagal'}</span>
                        </span>
                      )}
                    </td>
                    <td className="pl-3 pr-5 py-2.5 text-right align-top">
                      <button
                        type="button"
                        onClick={() => setExpandedId(isExpanded ? null : row.idLog)}
                        aria-expanded={isExpanded}
                        aria-label={`Detail berkas ${row.namaFile}`}
                        title="Lihat detail berkas"
                        className={`inline-flex items-center justify-center w-9 h-9 rounded-lg border transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] ${
                          isExpanded
                            ? 'border-[#2563EB] bg-[#EFF6FF] text-[#2563EB]'
                            : 'border-transparent text-[#475569] hover:text-[#0F172A] hover:bg-slate-100'
                        }`}
                      >
                        <MoreVertical className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      {rows.length > 0 && (
        <div className="px-5 pb-4">
          <Pagination
            page={page}
            pageSize={pageSize}
            total={total}
            itemLabel="berkas"
            onPageChange={onPageChange}
            onPageSizeChange={onPageSizeChange}
          />
        </div>
      )}
    </div>
  );
}
