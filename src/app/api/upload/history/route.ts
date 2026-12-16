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
  jumlahBaris: { expression: '"JumlahBaris"' },
  status: { expression: '"Status"' },
};

export async function GET(request: NextRequest) {
  const guard = await requireApiSession();
  if (!guard.ok) {
    return guard.response;
  }

  try {
    const sp = request.nextUrl.searchParams;
    const search = (sp.get('search') || '').trim();
    const page = Math.max(1, Number.parseInt(sp.get('page') || '1', 10) || 1);
    const pageSize = Math.min(100, Math.max(1, Number.parseInt(sp.get('pageSize') || '25', 10) || 25));
    const offset = (page - 1) * pageSize;

    const sort = resolveOrderBy(
      sp.get('sortBy'),
      sp.get('sortDir'),
      UPLOAD_HISTORY_SORT_WHITELIST,
      'tanggalUnggah',
      '"TanggalUnggah" DESC, "IDLog" DESC'
    );

    const whereClause = search
      ? 'WHERE ("NamaFile" ILIKE $1 OR "CakupanKategori" ILIKE $1)'
      : '';
    const filterParams = search ? [`%${search}%`] : [];
    const pageParams = [...filterParams, pageSize, offset];

    const [countRes, rowsRes] = await Promise.all([
      query<{ Total: string }>(
        `SELECT COUNT(*)::TEXT AS "Total" FROM "log_unggah_dokumen" ${whereClause};`,
        filterParams
      ),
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
        ${whereClause}
        ORDER BY ${sort.orderByClause}
        LIMIT $${filterParams.length + 1} OFFSET $${filterParams.length + 2};
        `,
        pageParams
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
