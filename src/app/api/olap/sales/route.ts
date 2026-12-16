import { NextRequest, NextResponse } from 'next/server';
import { requireApiSession } from '@/lib/auth';
import { query, toIsoDateOnly } from '@/lib/db';
import { MONTH_NAMES_ID, MONTH_SHORT_ID } from '@/lib/formatters';
import { buildSalesInsights } from '@/lib/insights';
import { resolveOrderBy, type SortColumnSpec } from '@/lib/sorting';
import type { SalesSortKey } from '@/types/common';
import type {
  CategoryComparisonMonthPoint,
  OlapSalesResponse,
  SalesMarginSummary,
  SalesTrendDataPoint,
  TopProductMetric,
} from '@/types/olap';

const SALES_SORT_WHITELIST: Record<SalesSortKey, SortColumnSpec> = {
  noReferensi: { expression: 'f."NoReferensi"' },
  tanggal: {
    expression: 'w."Tanggal"',
    tieBreaker: (dir) => `f."NoUrut" ${dir}, f."IDPenjualan" ${dir}`,
  },
  namaProduk: { expression: 'p."NamaProduk"' },
  kategori: { expression: 'p."Kategori"' },
  hargaJualSatuan: { expression: 'f."HargaJualSatuan"' },
  hargaBeliSatuan: { expression: 'f."HargaBeliSatuan"' },
  jumlahTerjual: { expression: 'f."JumlahTerjual"' },
  totalHargaJual: { expression: 'f."TotalHargaJual"' },
  labaKotor: { expression: 'f."LabaKotor"' },
};

interface TopProdDbRow {
  IDProduk: number;
  KodeProduk: string;
  NamaProduk: string;
  Kategori: string;
  Satuan: string;
  TotalQtyTerjual: string;
  TotalPendapatan: string;
  TotalLabaKotor: string;
}

function mapTopProduct(r: TopProdDbRow): TopProductMetric {
  return {
    idProduk: r.IDProduk,
    kodeProduk: r.KodeProduk,
    namaProduk: r.NamaProduk,
    kategori: r.Kategori,
    satuan: r.Satuan || 'pcs',
    totalQtyTerjual: Number(r.TotalQtyTerjual),
    totalPendapatan: Number(r.TotalPendapatan),
    totalLabaKotor: Number(r.TotalLabaKotor),
  };
}

export async function GET(request: NextRequest) {
  const guard = await requireApiSession();
  if (!guard.ok) {
    return guard.response;
  }

  try {
    const sp = request.nextUrl.searchParams;
    const reqTahun = Number.parseInt(sp.get('tahun') || '', 10);
    const rawBulan = sp.get('bulan');
    const reqBulan = rawBulan !== null && rawBulan !== '' ? Number.parseInt(rawBulan, 10) : NaN;
    const rawKategori = (sp.get('kategori') || '').trim();
    const search = (sp.get('search') || '').trim();
    const fallbackOnly = sp.get('fallbackOnly') === 'true';
    const leastMode: 'sold' | 'zero' = sp.get('leastMode') === 'zero' ? 'zero' : 'sold';
    const page = Math.max(1, Number.parseInt(sp.get('page') || '1', 10) || 1);
    const pageSize = Math.min(100, Math.max(1, Number.parseInt(sp.get('pageSize') || '25', 10) || 25));

    const txSort = resolveOrderBy(
      sp.get('sortBy'),
      sp.get('sortDir'),
      SALES_SORT_WHITELIST,
      'tanggal',
      'w."Tanggal" DESC, f."NoUrut" DESC, f."IDPenjualan" DESC'
    );

    const selectedCategories =
      rawKategori && rawKategori.toLowerCase() !== 'all'
        ? rawKategori
            .split(',')
            .map((c) => c.trim())
            .filter(Boolean)
        : [];

    const [yearsRes, catsRes] = await Promise.all([
      query<{ Tahun: number; MaxBulan: number }>(
        `
        SELECT w."Tahun", MAX(w."Bulan")::INT AS "MaxBulan"
        FROM "Fact_Penjualan" f
        JOIN "Dim_Waktu" w ON f."IDWaktu" = w."IDWaktu"
        WHERE f."Void" = FALSE
        GROUP BY w."Tahun"
        ORDER BY w."Tahun" DESC;
        `
      ),
      query<{ Kategori: string }>(
        `
        SELECT DISTINCT "Kategori"
        FROM "Dim_Produk"
        WHERE "Aktif" = TRUE AND "StatusDihapus" = FALSE AND "Kategori" <> 'Tidak Diketahui'
        ORDER BY "Kategori" ASC;
        `
      ),
    ]);

    if (yearsRes.rows.length === 0) {
      const emptyPayload: OlapSalesResponse = {
        success: true,
        hasData: false,
        periode: { bulan: 12, namaBulan: 'Desember', tahun: 2024 },
        availableYears: [],
        categories: [],
        comparisonCategories: [],
        leastMode,
        marginSummary: {
          totalBaris: 0,
          totalPendapatan: 0,
          totalLabaKotor: 0,
          marginPct: null,
          fallbackZeroMarginCount: 0,
          negativeMarginCount: 0,
        },
        insights: [],
        top5Terlaris: [],
        top5TidakLaku: [],
        top5Teruntung: [],
        trenPenjualan: [],
        perbandinganKategori: [],
        transaksi: { data: [], total: 0, page, pageSize },
      };
      return guard.withRefreshedCookie(NextResponse.json(emptyPayload));
    }

    const availableYears = yearsRes.rows.map((r) => Number(r.Tahun));
    const activeTahun =
      !Number.isNaN(reqTahun) && availableYears.includes(reqTahun)
        ? reqTahun
        : availableYears[0];

    const yearMeta = yearsRes.rows.find((r) => Number(r.Tahun) === activeTahun);
    const latestBulanInYear = yearMeta ? Number(yearMeta.MaxBulan) : 12;

    // bulan = 0 artinya semua bulan dalam tahun terpilih; selainnya 1..12
    const activeBulan =
      !Number.isNaN(reqBulan) && reqBulan >= 0 && reqBulan <= 12
        ? reqBulan
        : latestBulanInYear;

    const allCategories = catsRes.rows.map((r) => r.Kategori);

    // Filter dasar untuk kartu peringkat (Slice / Dice: tahun + optional bulan + optional kategori)
    const sliceConditions: string[] = [
      'f."Void" = FALSE',
      'p."StatusDihapus" = FALSE',
      'w."Tahun" = $1',
    ];
    const sliceParams: unknown[] = [activeTahun];

    if (activeBulan > 0) {
      sliceParams.push(activeBulan);
      sliceConditions.push(`w."Bulan" = $${sliceParams.length}`);
    }
    if (selectedCategories.length > 0) {
      sliceParams.push(selectedCategories);
      sliceConditions.push(`p."Kategori" = ANY($${sliceParams.length}::text[])`);
    }
    const sliceWhere = sliceConditions.join(' AND ');

    // Parameter untuk leastMode === 'zero' (Dim_Produk LEFT JOIN segmentasi_stok agar tetap bekerja bila klasterisasi belum ada)
    const zeroParams: unknown[] = [activeTahun];
    const zeroOuterConds: string[] = [
      'p."Aktif" = TRUE',
      'p."StatusDihapus" = FALSE',
      `p."Kategori" <> 'Tidak Diketahui'`,
    ];
    if (selectedCategories.length > 0) {
      zeroParams.push(selectedCategories);
      zeroOuterConds.push(`p."Kategori" = ANY($${zeroParams.length}::text[])`);
    }
    let zeroMonthClause = '';
    if (activeBulan > 0) {
      zeroParams.push(activeBulan);
      zeroMonthClause = `AND w."Bulan" = $${zeroParams.length}`;
    }

    // Filter untuk tren 12 bulan (Roll-up tahunan + optional kategori)
    const trendConditions: string[] = [
      'f."Void" = FALSE',
      'p."StatusDihapus" = FALSE',
      'w."Tahun" = $1',
    ];
    const trendParams: unknown[] = [activeTahun];
    if (selectedCategories.length > 0) {
      trendParams.push(selectedCategories);
      trendConditions.push(`p."Kategori" = ANY($${trendParams.length}::text[])`);
    }
    const trendWhere = trendConditions.join(' AND ');

    // Rentang 3 bulan terakhir untuk Dice grafik Tren 5 Kategori Teratas
    const anchorMonth = activeBulan > 0 ? activeBulan : latestBulanInYear;
    const startMonth3 = Math.max(1, anchorMonth - 2);
    const compMonths: number[] = [];
    for (let m = startMonth3; m <= anchorMonth; m += 1) {
      compMonths.push(m);
    }

    const compParams: unknown[] = [activeTahun, startMonth3, anchorMonth];
    let compCatClause = '';
    if (selectedCategories.length > 0) {
      compParams.push(selectedCategories);
      compCatClause = `AND "Kategori" = ANY($${compParams.length}::text[])`;
    }

    // Filter untuk tabel transaksi (Slice/Dice + Search + Optional Fallback Only)
    const txConditions = [...sliceConditions];
    const txParams = [...sliceParams];
    if (fallbackOnly) {
      txConditions.push('(f."LabaKotor" = 0 AND f."HargaBeliSatuan" = f."HargaJualSatuan")');
    }
    if (search) {
      txParams.push(`%${search}%`);
      txConditions.push(
        `(p."NamaProduk" ILIKE $${txParams.length} OR f."NoReferensi" ILIKE $${txParams.length})`
      );
    }
    const txWhere = txConditions.join(' AND ');

    const offset = (page - 1) * pageSize;
    const txPageParams = [...txParams, pageSize, offset];

    const leastQueryPromise =
      leastMode === 'zero'
        ? query<TopProdDbRow>(
            `
            SELECT
              p."IDProduk", p."KodeProduk", p."NamaProduk", p."Kategori", p."Satuan",
              '0'::TEXT AS "TotalQtyTerjual",
              '0'::TEXT AS "TotalPendapatan",
              '0'::TEXT AS "TotalLabaKotor"
            FROM "Dim_Produk" p
            LEFT JOIN "segmentasi_stok" seg
              ON seg."IDProduk" = p."IDProduk" AND seg."Tahun" = $1
            WHERE ${zeroOuterConds.join(' AND ')}
              AND NOT EXISTS (
                SELECT 1
                FROM "Fact_Penjualan" f
                JOIN "Dim_Waktu" w ON f."IDWaktu" = w."IDWaktu"
                WHERE f."IDProduk" = p."IDProduk"
                  AND f."Void" = FALSE
                  AND w."Tahun" = $1
                  ${zeroMonthClause}
              )
            ORDER BY COALESCE(seg."StokTutup", 0) DESC, p."NamaProduk" ASC
            LIMIT 5;
            `,
            zeroParams
          )
        : query<TopProdDbRow>(
            `
            SELECT
              p."IDProduk", p."KodeProduk", p."NamaProduk", p."Kategori", p."Satuan",
              SUM(f."JumlahTerjual")::TEXT AS "TotalQtyTerjual",
              SUM(f."TotalHargaJual")::TEXT AS "TotalPendapatan",
              SUM(f."LabaKotor")::TEXT AS "TotalLabaKotor"
            FROM "Fact_Penjualan" f
            JOIN "Dim_Waktu" w ON f."IDWaktu" = w."IDWaktu"
            JOIN "Dim_Produk" p ON f."IDProduk" = p."IDProduk"
            WHERE ${sliceWhere}
            GROUP BY p."IDProduk", p."KodeProduk", p."NamaProduk", p."Kategori", p."Satuan"
            HAVING SUM(f."JumlahTerjual") > 0
            ORDER BY SUM(f."JumlahTerjual") ASC, SUM(f."TotalHargaJual") ASC
            LIMIT 5;
            `,
            sliceParams
          );

    const [
      top5TerlarisRes,
      top5TidakLakuRes,
      top5TeruntungRes,
      trendRes,
      compRawRes,
      marginSummaryRes,
      txCountRes,
      txRowsRes,
    ] = await Promise.all([
      query<TopProdDbRow>(
        `
        SELECT
          p."IDProduk", p."KodeProduk", p."NamaProduk", p."Kategori", p."Satuan",
          SUM(f."JumlahTerjual")::TEXT AS "TotalQtyTerjual",
          SUM(f."TotalHargaJual")::TEXT AS "TotalPendapatan",
          SUM(f."LabaKotor")::TEXT AS "TotalLabaKotor"
        FROM "Fact_Penjualan" f
        JOIN "Dim_Waktu" w ON f."IDWaktu" = w."IDWaktu"
        JOIN "Dim_Produk" p ON f."IDProduk" = p."IDProduk"
        WHERE ${sliceWhere}
        GROUP BY p."IDProduk", p."KodeProduk", p."NamaProduk", p."Kategori", p."Satuan"
        ORDER BY SUM(f."JumlahTerjual") DESC, SUM(f."TotalHargaJual") DESC
        LIMIT 5;
        `,
        sliceParams
      ),
      leastQueryPromise,
      query<TopProdDbRow>(
        `
        SELECT
          p."IDProduk", p."KodeProduk", p."NamaProduk", p."Kategori", p."Satuan",
          SUM(f."JumlahTerjual")::TEXT AS "TotalQtyTerjual",
          SUM(f."TotalHargaJual")::TEXT AS "TotalPendapatan",
          SUM(f."LabaKotor")::TEXT AS "TotalLabaKotor"
        FROM "Fact_Penjualan" f
        JOIN "Dim_Waktu" w ON f."IDWaktu" = w."IDWaktu"
        JOIN "Dim_Produk" p ON f."IDProduk" = p."IDProduk"
        WHERE ${sliceWhere}
        GROUP BY p."IDProduk", p."KodeProduk", p."NamaProduk", p."Kategori", p."Satuan"
        ORDER BY SUM(f."LabaKotor") DESC, SUM(f."TotalHargaJual") DESC
        LIMIT 5;
        `,
        sliceParams
      ),
      query<{
        Bulan: number;
        TotalTransaksi: string;
        TotalPenjualan: string;
        TotalQty: string;
        TotalLabaKotor: string;
      }>(
        `
        SELECT
          w."Bulan",
          COUNT(f."IDPenjualan")::TEXT AS "TotalTransaksi",
          COALESCE(SUM(f."TotalHargaJual"), 0)::TEXT AS "TotalPenjualan",
          COALESCE(SUM(f."JumlahTerjual"), 0)::TEXT AS "TotalQty",
          COALESCE(SUM(f."LabaKotor"), 0)::TEXT AS "TotalLabaKotor"
        FROM "Fact_Penjualan" f
        JOIN "Dim_Waktu" w ON f."IDWaktu" = w."IDWaktu"
        JOIN "Dim_Produk" p ON f."IDProduk" = p."IDProduk"
        WHERE ${trendWhere}
        GROUP BY w."Bulan"
        ORDER BY w."Bulan" ASC;
        `,
        trendParams
      ),
      query<{ Bulan: number; Kategori: string; TotalPendapatan: string }>(
        `
        SELECT
          "Bulan",
          "Kategori",
          SUM("TotalPendapatan")::TEXT AS "TotalPendapatan"
        FROM "vw_ringkasan_penjualan_kategori"
        WHERE "Tahun" = $1 AND "Bulan" BETWEEN $2 AND $3 ${compCatClause}
        GROUP BY "Bulan", "Kategori";
        `,
        compParams
      ),
      query<{
        TotalBaris: string;
        TotalPendapatan: string;
        TotalLabaKotor: string;
        FallbackZeroMarginCount: string;
        NegativeMarginCount: string;
      }>(
        `
        SELECT
          COUNT(f."IDPenjualan")::TEXT AS "TotalBaris",
          COALESCE(SUM(f."TotalHargaJual"), 0)::TEXT AS "TotalPendapatan",
          COALESCE(SUM(f."LabaKotor"), 0)::TEXT AS "TotalLabaKotor",
          COUNT(*) FILTER (
            WHERE f."LabaKotor" = 0 AND f."HargaBeliSatuan" = f."HargaJualSatuan"
          )::TEXT AS "FallbackZeroMarginCount",
          COUNT(*) FILTER (WHERE f."LabaKotor" < 0)::TEXT AS "NegativeMarginCount"
        FROM "Fact_Penjualan" f
        JOIN "Dim_Waktu" w ON f."IDWaktu" = w."IDWaktu"
        JOIN "Dim_Produk" p ON f."IDProduk" = p."IDProduk"
        WHERE ${sliceWhere};
        `,
        sliceParams
      ),
      query<{ Total: string }>(
        `
        SELECT COUNT(f."IDPenjualan")::TEXT AS "Total"
        FROM "Fact_Penjualan" f
        JOIN "Dim_Waktu" w ON f."IDWaktu" = w."IDWaktu"
        JOIN "Dim_Produk" p ON f."IDProduk" = p."IDProduk"
        WHERE ${txWhere};
        `,
        txParams
      ),
      query<{
        IDPenjualan: string;
        Tanggal: string | Date;
        NoReferensi: string;
        KodeProduk: string;
        NamaProduk: string;
        Kategori: string;
        Satuan: string;
        JumlahTerjual: number;
        HargaJualSatuan: string;
        HargaBeliSatuan: string;
        TotalHargaJual: string;
        LabaKotor: string;
        SaldoAkhir: number;
        Void: boolean;
      }>(
        `
        SELECT
          f."IDPenjualan"::TEXT AS "IDPenjualan",
          w."Tanggal",
          f."NoReferensi",
          p."KodeProduk",
          p."NamaProduk",
          p."Kategori",
          p."Satuan",
          f."JumlahTerjual",
          f."HargaJualSatuan"::TEXT AS "HargaJualSatuan",
          f."HargaBeliSatuan"::TEXT AS "HargaBeliSatuan",
          f."TotalHargaJual"::TEXT AS "TotalHargaJual",
          f."LabaKotor"::TEXT AS "LabaKotor",
          f."SaldoAkhir",
          f."Void"
        FROM "Fact_Penjualan" f
        JOIN "Dim_Waktu" w ON f."IDWaktu" = w."IDWaktu"
        JOIN "Dim_Produk" p ON f."IDProduk" = p."IDProduk"
        WHERE ${txWhere}
        ORDER BY ${txSort.orderByClause}
        LIMIT $${txParams.length + 1} OFFSET $${txParams.length + 2};
        `,
        txPageParams
      ),
    ]);

    // Bangun deret 12 bulan lengkap (Jan..Des)
    const trendByMonth = new Map<
      number,
      { totalTransaksi: number; totalPenjualan: number; totalQty: number; totalLabaKotor: number }
    >();
    for (const row of trendRes.rows) {
      trendByMonth.set(Number(row.Bulan), {
        totalTransaksi: Number(row.TotalTransaksi),
        totalPenjualan: Number(row.TotalPenjualan),
        totalQty: Number(row.TotalQty),
        totalLabaKotor: Number(row.TotalLabaKotor),
      });
    }
    const trenPenjualan: SalesTrendDataPoint[] = Array.from({ length: 12 }, (_, idx) => {
      const m = idx + 1;
      const stats = trendByMonth.get(m);
      return {
        bulan: m,
        namaBulan: MONTH_NAMES_ID[m],
        shortBulan: MONTH_SHORT_ID[m],
        tahun: activeTahun,
        totalTransaksi: stats?.totalTransaksi ?? 0,
        totalPenjualan: stats?.totalPenjualan ?? 0,
        totalQty: stats?.totalQty ?? 0,
        totalLabaKotor: stats?.totalLabaKotor ?? 0,
      };
    });

    // Tentukan kategori untuk grafik Tren 5 Kategori Teratas (default Top 5, atau kategori terpilih)
    const totalsByCat = new Map<string, number>();
    for (const row of compRawRes.rows) {
      totalsByCat.set(
        row.Kategori,
        (totalsByCat.get(row.Kategori) || 0) + Number(row.TotalPendapatan)
      );
    }
    const comparisonCategories =
      selectedCategories.length > 0
        ? selectedCategories
        : [...totalsByCat.entries()]
            .sort((a, b) => b[1] - a[1])
            .slice(0, 5)
            .map(([cat]) => cat);

    const perbandinganKategori: CategoryComparisonMonthPoint[] = compMonths.map((m) => {
      const values: Record<string, number> = {};
      for (const cat of comparisonCategories) {
        values[cat] = 0;
      }
      for (const row of compRawRes.rows) {
        if (Number(row.Bulan) === m && comparisonCategories.includes(row.Kategori)) {
          values[row.Kategori] = Number(row.TotalPendapatan);
        }
      }
      return {
        bulan: m,
        namaBulan: MONTH_NAMES_ID[m],
        shortBulan: MONTH_SHORT_ID[m],
        values,
      };
    });

    const mRow = marginSummaryRes.rows[0];
    const totalPendapatanSlice = Number(mRow?.TotalPendapatan || 0);
    const totalLabaKotorSlice = Number(mRow?.TotalLabaKotor || 0);
    const marginSummary: SalesMarginSummary = {
      totalBaris: Number(mRow?.TotalBaris || 0),
      totalPendapatan: totalPendapatanSlice,
      totalLabaKotor: totalLabaKotorSlice,
      marginPct:
        totalPendapatanSlice > 0 ? (totalLabaKotorSlice / totalPendapatanSlice) * 100 : null,
      fallbackZeroMarginCount: Number(mRow?.FallbackZeroMarginCount || 0),
      negativeMarginCount: Number(mRow?.NegativeMarginCount || 0),
    };

    const insights = buildSalesInsights({
      activeTahun,
      trenPenjualan,
      perbandinganKategori,
      comparisonCategories,
      marginSummary,
    });

    const payload: OlapSalesResponse = {
      success: true,
      hasData: true,
      periode: {
        bulan: activeBulan,
        namaBulan:
          activeBulan === 0 ? 'Semua Bulan' : MONTH_NAMES_ID[activeBulan] || `Bulan ${activeBulan}`,
        tahun: activeTahun,
      },
      availableYears,
      categories: allCategories,
      comparisonCategories,
      leastMode,
      marginSummary,
      insights,
      top5Terlaris: top5TerlarisRes.rows.map(mapTopProduct),
      top5TidakLaku: top5TidakLakuRes.rows.map(mapTopProduct),
      top5Teruntung: top5TeruntungRes.rows.map(mapTopProduct),
      trenPenjualan,
      perbandinganKategori,
      transaksi: {
        data: txRowsRes.rows.map((r) => ({
          idPenjualan: Number(r.IDPenjualan),
          tanggal: toIsoDateOnly(r.Tanggal),
          noReferensi: r.NoReferensi,
          kodeProduk: r.KodeProduk,
          namaProduk: r.NamaProduk,
          kategori: r.Kategori,
          satuan: r.Satuan,
          jumlahTerjual: Number(r.JumlahTerjual),
          hargaJualSatuan: Number(r.HargaJualSatuan),
          hargaBeliSatuan: Number(r.HargaBeliSatuan),
          totalHargaJual: Number(r.TotalHargaJual),
          labaKotor: Number(r.LabaKotor),
          saldoAkhir: Number(r.SaldoAkhir),
          void: Boolean(r.Void),
        })),
        total: Number(txCountRes.rows[0]?.Total || 0),
        page,
        pageSize,
      },
    };

    return guard.withRefreshedCookie(NextResponse.json(payload));
  } catch (error) {
    console.error('[GET /api/olap/sales] error:', error);
    return NextResponse.json(
      { success: false, error: 'Gagal mengeksekusi kueri OLAP penjualan' },
      { status: 500 }
    );
  }
}
