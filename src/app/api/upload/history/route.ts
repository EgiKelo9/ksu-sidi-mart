import { NextRequest, NextResponse } from 'next/server';
import { requireApiSession } from '@/lib/auth';
import { query } from '@/lib/db';
import { resolveOrderBy, type SortColumnSpec } from '@/lib/sorting';
import type { UploadHistorySortKey } from '@/types/common';
import type { UploadHistoryResponse } from '@/types/etl';

const UPLOAD_HISTORY_SORT_WHITELIST: Record<UploadHistorySortKey, SortColumnSpec> = {
  namaFile: { expression: '"NamaFile"' },
  tanggalUnggah: {
    expression: '"TanggalUnggah"',
    tieBreaker: (dir) => `"IDLog" ${dir}`,
  },
  cakupanKategori: { expression: '"CakupanKategori"' },
  status: { expression: '"Status"' },
};

export async function GET(request: NextRequest) {
  const guard = await requireApiSession();
  if (!guard.ok) {
    return guard.response;
  }

  try {
    const sp = request.nextUrl.searchParams;
    const page = Math.max(1, Number.parseInt(sp.get('page') || '1', 10) || 1);
    const pageSize = Math.min(50, Math.max(1, Number.parseInt(sp.get('pageSize') || '10', 10) || 10));
    const offset = (page - 1) * pageSize;

    const sort = resolveOrderBy(
      sp.get('sortBy'),
      sp.get('sortDir'),
      UPLOAD_HISTORY_SORT_WHITELIST,
      'tanggalUnggah',
      '"TanggalUnggah" DESC, "IDLog" DESC'
    );

    const [countRes, rowsRes] = await Promise.all([
      query<{ Total: string }>('SELECT COUNT(*)::TEXT AS "Total" FROM "log_unggah_dokumen";'),
      query<{
        IDLog: number;
        NamaFile: string;
        FileHash: string;
        UkuranBytes: string;
        JumlahBaris: number;
        CakupanKategori: string;
        TanggalUnggah: Date;
        Status: string;
        Pesan: string | null;
      }>(
        `
        SELECT
          "IDLog", "NamaFile", "FileHash", "UkuranBytes"::TEXT AS "UkuranBytes",
          "JumlahBaris", "CakupanKategori", "TanggalUnggah", "Status", "Pesan"
        FROM "log_unggah_dokumen"
        ORDER BY ${sort.orderByClause}
        LIMIT $1 OFFSET $2;
        `,
        [pageSize, offset]
      ),
    ]);

    const payload: UploadHistoryResponse = {
      success: true,
      data: rowsRes.rows.map((r) => ({
        idLog: Number(r.IDLog),
        namaFile: r.NamaFile,
        fileHash: r.FileHash,
        ukuranBytes: Number(r.UkuranBytes),
        jumlahBaris: Number(r.JumlahBaris),
        cakupanKategori: r.CakupanKategori,
        tanggalUnggah:
          r.TanggalUnggah instanceof Date
            ? r.TanggalUnggah.toISOString()
            : String(r.TanggalUnggah),
        status: r.Status,
        pesan: r.Pesan,
      })),
      total: Number(countRes.rows[0]?.Total || 0),
      page,
      pageSize,
    };

    return guard.withRefreshedCookie(NextResponse.json(payload));
  } catch (error) {
    console.error('[GET /api/upload/history] error:', error);
    return NextResponse.json(
      { success: false, error: 'Gagal memuat riwayat unggahan berkas.' },
      { status: 500 }
    );
  }
}
