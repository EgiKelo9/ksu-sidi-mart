'use client';

import { useState } from 'react';
import { FileText, MoreVertical } from 'lucide-react';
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
  sortBy: UploadHistorySortKey;
  sortDir: SortDirection;
  onSort: (columnKey: UploadHistorySortKey) => void;
  onPageChange: (nextPage: number) => void;
  loading?: boolean;
}

function formatFileSize(bytes: number): string {
  if (bytes >= 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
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
  sortBy,
  sortDir,
  onSort,
  onPageChange,
  loading = false,
}: UploadHistoryTableProps) {
  const [expandedId, setExpandedId] = useState<number | null>(null);

  return (
    <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs">
      <h2 className="text-[16px] font-bold text-slate-900 mb-4">
        Riwayat File Diunggah
      </h2>

      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse min-w-[700px]">
          <thead>
            <tr className="border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              <th scope="col" className="py-2.5 pr-3 w-12">NO</th>
              <SortableHeader
                label="NAMA FILE"
                columnKey="namaFile"
                activeSortBy={sortBy}
                activeSortDir={sortDir}
                onSort={onSort}
                className="py-2.5 px-3"
              />
              <SortableHeader
                label="TANGGAL UPLOAD"
                columnKey="tanggalUnggah"
                activeSortBy={sortBy}
                activeSortDir={sortDir}
                onSort={onSort}
                className="py-2.5 px-3"
              />
              <SortableHeader
                label="CAKUPAN / KATEGORI"
                columnKey="cakupanKategori"
                activeSortBy={sortBy}
                activeSortDir={sortDir}
                onSort={onSort}
                className="py-2.5 px-3"
              />
              <SortableHeader
                label="STATUS"
                columnKey="status"
                activeSortBy={sortBy}
                activeSortDir={sortDir}
                onSort={onSort}
                className="py-2.5 px-3"
              />
              <th scope="col" className="py-2.5 pl-3 text-right w-16">AKSI</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-[13px]">
            {loading && rows.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-10 text-center text-slate-400 text-sm">
                  Memuat riwayat berkas diunggah...
                </td>
              </tr>
            ) : rows.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-10 text-center text-slate-400 text-sm">
                  Belum ada berkas PDF yang pernah diunggah ke Data Warehouse.
                </td>
              </tr>
            ) : (
              rows.map((row, idx) => {
                const rowNum = (page - 1) * pageSize + idx + 1;
                const isSuccess =
                  row.status.toLowerCase() === 'tersimpan' ||
                  row.status.toLowerCase() === 'success';
                const isExpanded = expandedId === row.idLog;

                return (
                  <tr key={row.idLog} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3 pr-3 text-slate-500 align-top">{rowNum}</td>
                    <td className="py-3 px-3 align-top">
                      <div className="flex items-center gap-2.5">
                        <FileText className="w-4 h-4 text-[#2563EB] shrink-0" />
                        <span className="font-semibold text-slate-900">{row.namaFile}</span>
                      </div>
                      {isExpanded && (
                        <div className="mt-2 rounded-lg bg-slate-50 border border-slate-200 p-2.5 text-xs text-slate-600 space-y-1">
                          <p>
                            Ukuran: <span className="font-semibold">{formatFileSize(row.ukuranBytes)}</span> &middot; Total Baris:{' '}
                            <span className="font-semibold">{formatNumber(row.jumlahBaris)}</span>
                          </p>
                          <p className="font-mono text-[11px] text-slate-500 break-all">
                            SHA-256: {row.fileHash}
                          </p>
                          {row.pesan && <p className="text-slate-700">{row.pesan}</p>}
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-3 text-slate-600 whitespace-nowrap align-top">
                      {formatDate(row.tanggalUnggah)}
                    </td>
                    <td className="py-3 px-3 align-top">
                      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-blue-50 text-[#2563EB] border border-blue-100 whitespace-nowrap">
                        {row.cakupanKategori}
                      </span>
                    </td>
                    <td className="py-3 px-3 align-top">
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border whitespace-nowrap ${
                          isSuccess
                            ? 'bg-emerald-50 text-[#16A34A] border-emerald-200'
                            : 'bg-red-50 text-[#DC2626] border-red-200'
                        }`}
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            isSuccess ? 'bg-[#16A34A]' : 'bg-[#DC2626]'
                          }`}
                        />
                        {isSuccess ? 'Tersimpan' : row.status}
                      </span>
                    </td>
                    <td className="py-3 pl-3 text-right align-top">
                      <button
                        type="button"
                        onClick={() => setExpandedId(isExpanded ? null : row.idLog)}
                        title="Lihat detail berkas"
                        aria-label={`Detail berkas ${row.namaFile}`}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
                      >
                        <MoreVertical className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      <Pagination
        page={page}
        pageSize={pageSize}
        total={total}
        itemLabel="berkas"
        onPageChange={onPageChange}
      />
    </div>
  );
}
