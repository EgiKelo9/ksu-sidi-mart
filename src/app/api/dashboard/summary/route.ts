import { NextRequest, NextResponse } from 'next/server';
import { requireApiSession } from '@/lib/auth';
import { query, toIsoDateOnly } from '@/lib/db';
import { computeMomDelta, MONTH_NAMES_ID } from '@/lib/formatters';
import { buildDashboardInsights } from '@/lib/insights';
import type { DashboardSummaryResponse } from '@/types/olap';

export async function GET(request: NextRequest) {
  const guard = await requireApiSession();
  if (!guard.ok) {
    return guard.response;
  }

  try {
    const searchParams = request.nextUrl.searchParams;
    const reqTahun = Number.parseInt(searchParams.get('tahun') || '', 10);
    const reqBulan = Number.parseInt(searchParams.get('bulan') || '', 10);

    const periodMetaRes = await query<{ Tahun: number; MaxBulan: number }>(
      `
      SELECT w."Tahun", MAX(w."Bulan")::INT AS "MaxBulan"
      FROM "Dim_Waktu" w
      WHERE EXISTS (SELECT 1 FROM "Fact_Penjualan" fp WHERE fp."IDWaktu" = w."IDWaktu")
         OR EXISTS (SELECT 1 FROM "Fact_Stok" fs WHERE fs."IDWaktu" = w."IDWaktu")
      GROUP BY w."Tahun"
      ORDER BY w."Tahun" DESC;
      `
    );

    if (periodMetaRes.rows.length === 0) {
      const emptyPayload: DashboardSummaryResponse = {
        success: true,
        hasData: false,
        periode: { bulan: 12, namaBulan: 'Desember', tahun: 2024 },
        availableYears: [],
        negativeStock: { totalCount: 0, items: [] },
        kpi: {
          penjualanBulanIni: {
            totalTransaksi: 0,
            totalPendapatan: 0,
            totalLabaKotor: 0,
            totalQty: 0,
          },
          stokMasukBulanIni: { totalTransaksi: 0, totalQty: 0 },
          stokKeluarBulanIni: { totalTransaksi: 0, totalQty: 0 },
          produkTerlarisBulanIni: null,
        },
        mom: {
          previousPeriodLabel: 'November 2024',
          penjualanTransaksiPct: null,
          pendapatanPct: null,
          stokMasukPct: null,
          stokKeluarPct: null,
        },
        insights: [],
        top1PerKategori: [],
        penjualanPerKategori: [],
        segmentasiStok: {
          totalItemAktif: 0,
          items: [
            { klaster: 'Fast-Moving', count: 0, percentage: 0 },
            { klaster: 'Slow-Moving', count: 0, percentage: 0 },
            { klaster: 'Non-Moving', count: 0, percentage: 0 },
          ],
        },
      };
      return guard.withRefreshedCookie(NextResponse.json(emptyPayload));
    }

    const availableYears = periodMetaRes.rows.map((r) => Number(r.Tahun));
    const activeTahun =
      !Number.isNaN(reqTahun) && availableYears.includes(reqTahun)
        ? reqTahun
        : availableYears[0];

    const matchingYearRow = periodMetaRes.rows.find((r) => Number(r.Tahun) === activeTahun);
    const defaultBulan = matchingYearRow ? Number(matchingYearRow.MaxBulan) : 12;
    const activeBulan =
      !Number.isNaN(reqBulan) && reqBulan >= 1 && reqBulan <= 12
        ? reqBulan
        : defaultBulan;

    const prevTahun = activeBulan === 1 ? activeTahun - 1 : activeTahun;
    const prevBulan = activeBulan === 1 ? 12 : activeBulan - 1;
    const activeNamaBulan = MONTH_NAMES_ID[activeBulan] || `Bulan ${activeBulan}`;
    const prevNamaBulan = MONTH_NAMES_ID[prevBulan] || `Bulan ${prevBulan}`;
    const activePeriodLabel = `${activeNamaBulan} ${activeTahun}`;
    const previousPeriodLabel = `${prevNamaBulan} ${prevTahun}`;

    const [
      negCountRes,
      negItemsRes,
      salesKpiRes,
      stockInKpiRes,
      stockOutPhysRes,
      topProductRes,
      top1PerKategoriRes,
      categorySalesRes,
      evalRes,
      fastStockoutRes,
      nonOverstockRes,
    ] = await Promise.all([
      query<{ TotalNegatif: string }>(
        'SELECT COUNT(*)::TEXT AS "TotalNegatif" FROM "vw_stok_negatif_terkini";'
      ),
      query<{
        IDProduk: number;
        KodeProduk: string;
        NamaProduk: string;
        Kategori: string;
        SaldoTerkini: number;
        TanggalTerakhir: string | Date;
      }>(
        `
        SELECT "IDProduk", "KodeProduk", "NamaProduk", "Kategori", "SaldoTerkini", "TanggalTerakhir"
        FROM "vw_stok_negatif_terkini"
        ORDER BY "SaldoTerkini" ASC, "NamaProduk" ASC
        LIMIT 10;
        `
      ),
      query<{
        TotalTransaksi: string;
        TotalPendapatan: string;
        TotalLabaKotor: string;
        TotalQty: string;
        PrevTotalTransaksi: string;
        PrevTotalPendapatan: string;
      }>(
        `
        SELECT
          COUNT(f."IDPenjualan") FILTER (WHERE w."Tahun" = $1 AND w."Bulan" = $2)::TEXT AS "TotalTransaksi",
          COALESCE(SUM(f."TotalHargaJual") FILTER (WHERE w."Tahun" = $1 AND w."Bulan" = $2), 0)::TEXT AS "TotalPendapatan",
          COALESCE(SUM(f."LabaKotor") FILTER (WHERE w."Tahun" = $1 AND w."Bulan" = $2), 0)::TEXT AS "TotalLabaKotor",
          COALESCE(SUM(f."JumlahTerjual") FILTER (WHERE w."Tahun" = $1 AND w."Bulan" = $2), 0)::TEXT AS "TotalQty",
          COUNT(f."IDPenjualan") FILTER (WHERE w."Tahun" = $3 AND w."Bulan" = $4)::TEXT AS "PrevTotalTransaksi",
          COALESCE(SUM(f."TotalHargaJual") FILTER (WHERE w."Tahun" = $3 AND w."Bulan" = $4), 0)::TEXT AS "PrevTotalPendapatan"
        FROM "Fact_Penjualan" f
        JOIN "Dim_Waktu" w ON f."IDWaktu" = w."IDWaktu"
        WHERE f."Void" = FALSE
          AND ((w."Tahun" = $1 AND w."Bulan" = $2) OR (w."Tahun" = $3 AND w."Bulan" = $4));
        `,
        [activeTahun, activeBulan, prevTahun, prevBulan]
      ),
      query<{ TotalTransaksi: string; TotalQty: string; PrevTotalTransaksi: string }>(
        `
        SELECT
          COUNT(s."IDStok") FILTER (WHERE w."Tahun" = $1 AND w."Bulan" = $2)::TEXT AS "TotalTransaksi",
          COALESCE(SUM(s."Jumlah") FILTER (WHERE w."Tahun" = $1 AND w."Bulan" = $2), 0)::TEXT AS "TotalQty",
          COUNT(s."IDStok") FILTER (WHERE w."Tahun" = $3 AND w."Bulan" = $4)::TEXT AS "PrevTotalTransaksi"
        FROM "Fact_Stok" s
        JOIN "Dim_Waktu" w ON s."IDWaktu" = w."IDWaktu"
        JOIN "Dim_Transaksi_Stok" t ON s."IDJenisTransaksi" = t."IDJenisTransaksi"
        WHERE s."Void" = FALSE
          AND t."KodeTransaksi" IN ('TRF+', 'ADJ+')
          AND ((w."Tahun" = $1 AND w."Bulan" = $2) OR (w."Tahun" = $3 AND w."Bulan" = $4));
        `,
        [activeTahun, activeBulan, prevTahun, prevBulan]
      ),
      query<{ TotalTransaksi: string; TotalQty: string; PrevTotalTransaksi: string }>(
        `
        SELECT
          COUNT(s."IDStok") FILTER (WHERE w."Tahun" = $1 AND w."Bulan" = $2)::TEXT AS "TotalTransaksi",
          COALESCE(SUM(s."Jumlah") FILTER (WHERE w."Tahun" = $1 AND w."Bulan" = $2), 0)::TEXT AS "TotalQty",
          COUNT(s."IDStok") FILTER (WHERE w."Tahun" = $3 AND w."Bulan" = $4)::TEXT AS "PrevTotalTransaksi"
        FROM "Fact_Stok" s
        JOIN "Dim_Waktu" w ON s."IDWaktu" = w."IDWaktu"
        JOIN "Dim_Transaksi_Stok" t ON s."IDJenisTransaksi" = t."IDJenisTransaksi"
        WHERE s."Void" = FALSE
          AND t."KodeTransaksi" IN ('TRF-', 'ADJ-')
          AND ((w."Tahun" = $1 AND w."Bulan" = $2) OR (w."Tahun" = $3 AND w."Bulan" = $4));
        `,
        [activeTahun, activeBulan, prevTahun, prevBulan]
      ),
      query<{ NamaProduk: string; Kategori: string; Satuan: string; TotalQtyTerjual: string }>(
        `
        SELECT
          p."NamaProduk",
          p."Kategori",
          p."Satuan",
          SUM(f."JumlahTerjual")::TEXT AS "TotalQtyTerjual"
        FROM "Fact_Penjualan" f
        JOIN "Dim_Waktu" w ON f."IDWaktu" = w."IDWaktu"
        JOIN "Dim_Produk" p ON f."IDProduk" = p."IDProduk"
        WHERE w."Tahun" = $1 AND w."Bulan" = $2
          AND f."Void" = FALSE
          AND p."StatusDihapus" = FALSE
        GROUP BY p."IDProduk", p."NamaProduk", p."Kategori", p."Satuan"
        ORDER BY SUM(f."JumlahTerjual") DESC
        LIMIT 1;
        `,
        [activeTahun, activeBulan]
      ),
      query<{
        Kategori: string;
        IDProduk: number | null;
        NamaProduk: string | null;
        Satuan: string | null;
        TotalQtyTerjual: string | null;
        TotalPendapatan: string | null;
      }>(
        `
        WITH ActiveCategories AS (
          SELECT DISTINCT "Kategori"
          FROM "Dim_Produk"
          WHERE "Aktif" = TRUE AND "StatusDihapus" = FALSE AND "Kategori" <> 'Tidak Diketahui'
        ),
        RankedProducts AS (
          SELECT
            p."Kategori",
            p."IDProduk",
            p."NamaProduk",
            p."Satuan",
            SUM(f."JumlahTerjual") AS "TotalQtyTerjual",
            SUM(f."TotalHargaJual") AS "TotalPendapatan",
            ROW_NUMBER() OVER (
              PARTITION BY p."Kategori"
              ORDER BY SUM(f."TotalHargaJual") DESC, SUM(f."JumlahTerjual") DESC, p."NamaProduk" ASC
            ) AS rn
          FROM "Fact_Penjualan" f
          JOIN "Dim_Waktu" w ON f."IDWaktu" = w."IDWaktu"
          JOIN "Dim_Produk" p ON f."IDProduk" = p."IDProduk"
          WHERE w."Tahun" = $1 AND w."Bulan" = $2
            AND f."Void" = FALSE
            AND p."StatusDihapus" = FALSE
          GROUP BY p."Kategori", p."IDProduk", p."NamaProduk", p."Satuan"
        )
        SELECT
          c."Kategori",
          r."IDProduk",
          r."NamaProduk",
          r."Satuan",
          r."TotalQtyTerjual"::TEXT AS "TotalQtyTerjual",
          r."TotalPendapatan"::TEXT AS "TotalPendapatan"
        FROM ActiveCategories c
        LEFT JOIN RankedProducts r ON r."Kategori" = c."Kategori" AND r.rn = 1
        ORDER BY r."TotalPendapatan" DESC NULLS LAST, c."Kategori" ASC;
        `,
        [activeTahun, activeBulan]
      ),
      query<{
        Kategori: string;
        TotalTransaksi: string;
        TotalQtyTerjual: string;
        TotalPendapatan: string;
        TotalLabaKotor: string;
      }>(
        `
        SELECT
          "Kategori",
          SUM("TotalTransaksi")::TEXT AS "TotalTransaksi",
          SUM("TotalQtyTerjual")::TEXT AS "TotalQtyTerjual",
          SUM("TotalPendapatan")::TEXT AS "TotalPendapatan",
          SUM("TotalLabaKotor")::TEXT AS "TotalLabaKotor"
        FROM "vw_ringkasan_penjualan_kategori"
        WHERE "Tahun" = $1
        GROUP BY "Kategori"
        ORDER BY SUM("TotalPendapatan") DESC;
        `,
        [activeTahun]
      ),
      query<{
        TotalItemAktif: number;
        JumlahFastMoving: number;
        JumlahSlowMoving: number;
        JumlahNonMoving: number;
      }>(
        `
        SELECT "TotalItemAktif", "JumlahFastMoving", "JumlahSlowMoving", "JumlahNonMoving"
        FROM "evaluasi_klaster"
        WHERE "Tahun" = $1
        LIMIT 1;
        `,
        [activeTahun]
      ),
      query<{ FastStockoutCount: string; FastStockoutAvgDays: string }>(
        `
        SELECT
          COUNT(*) FILTER (WHERE seg."Klaster" = 'Fast-Moving' AND seg."StockoutDays" > 30)::TEXT AS "FastStockoutCount",
          COALESCE(AVG(seg."StockoutDays") FILTER (WHERE seg."Klaster" = 'Fast-Moving' AND seg."StockoutDays" > 30), 0)::TEXT AS "FastStockoutAvgDays"
        FROM "segmentasi_stok" seg
        JOIN "Dim_Produk" p ON seg."IDProduk" = p."IDProduk"
        WHERE seg."Tahun" = $1
          AND p."StatusDihapus" = FALSE;
        `,
        [activeTahun]
      ),
      query<{ NonOverstockCount: string; NonOverstockUnits: string }>(
        `
        SELECT
          COUNT(*)::TEXT AS "NonOverstockCount",
          COALESCE(SUM(seg."StokTutup"), 0)::TEXT AS "NonOverstockUnits"
        FROM "segmentasi_stok" seg
        JOIN "Dim_Produk" p ON seg."IDProduk" = p."IDProduk"
        WHERE seg."Tahun" = $1
          AND p."StatusDihapus" = FALSE
          AND seg."Klaster" = 'Non-Moving'
          AND seg."StokTutup" > 0;
        `,
        [activeTahun]
      ),
    ]);

    const saleTxCount = Number(salesKpiRes.rows[0]?.TotalTransaksi || 0);
    const salePendapatan = Number(salesKpiRes.rows[0]?.TotalPendapatan || 0);
    const saleLabaKotor = Number(salesKpiRes.rows[0]?.TotalLabaKotor || 0);
    const saleQty = Number(salesKpiRes.rows[0]?.TotalQty || 0);
    const prevSaleTxCount = Number(salesKpiRes.rows[0]?.PrevTotalTransaksi || 0);
    const prevSalePendapatan = Number(salesKpiRes.rows[0]?.PrevTotalPendapatan || 0);

    const stockInTx = Number(stockInKpiRes.rows[0]?.TotalTransaksi || 0);
    const stockInQty = Number(stockInKpiRes.rows[0]?.TotalQty || 0);
    const prevStockInTx = Number(stockInKpiRes.rows[0]?.PrevTotalTransaksi || 0);

    const stockOutPhysTx = Number(stockOutPhysRes.rows[0]?.TotalTransaksi || 0);
    const stockOutPhysQty = Number(stockOutPhysRes.rows[0]?.TotalQty || 0);
    const prevStockOutPhysTx = Number(stockOutPhysRes.rows[0]?.PrevTotalTransaksi || 0);

    const totalStockOutTx = saleTxCount + stockOutPhysTx;
    const prevTotalStockOutTx = prevSaleTxCount + prevStockOutPhysTx;

    const mom = {
      previousPeriodLabel,
      penjualanTransaksiPct: computeMomDelta(saleTxCount, prevSaleTxCount),
      pendapatanPct: computeMomDelta(salePendapatan, prevSalePendapatan),
      stokMasukPct: computeMomDelta(stockInTx, prevStockInTx),
      stokKeluarPct: computeMomDelta(totalStockOutTx, prevTotalStockOutTx),
    };

    const evalRow = evalRes.rows[0];
    const totalClustered = evalRow ? Number(evalRow.TotalItemAktif) : 0;
    const fastCnt = evalRow ? Number(evalRow.JumlahFastMoving) : 0;
    const slowCnt = evalRow ? Number(evalRow.JumlahSlowMoving) : 0;
    const nonCnt = evalRow ? Number(evalRow.JumlahNonMoving) : 0;

    const pct = (n: number) =>
      totalClustered > 0 ? Math.round((n / totalClustered) * 1000) / 10 : 0;

    const penjualanPerKategori = categorySalesRes.rows.map((r) => ({
      kategori: r.Kategori,
      totalTransaksi: Number(r.TotalTransaksi),
      totalQtyTerjual: Number(r.TotalQtyTerjual),
      totalPendapatan: Number(r.TotalPendapatan),
      totalLabaKotor: Number(r.TotalLabaKotor),
    }));

    const top1PerKategori = top1PerKategoriRes.rows.map((r) => ({
      kategori: r.Kategori,
      idProduk: r.IDProduk !== null ? Number(r.IDProduk) : null,
      namaProduk: r.NamaProduk,
      satuan: r.Satuan,
      totalQtyTerjual: r.TotalQtyTerjual !== null ? Number(r.TotalQtyTerjual) : null,
      totalPendapatan: r.TotalPendapatan !== null ? Number(r.TotalPendapatan) : null,
    }));

    const fastStockoutCount = Number(fastStockoutRes.rows[0]?.FastStockoutCount || 0);
    const fastStockoutAvgDays = Number(fastStockoutRes.rows[0]?.FastStockoutAvgDays || 0);
    const nonOverstockCount = Number(nonOverstockRes.rows[0]?.NonOverstockCount || 0);
    const nonOverstockUnits = Number(nonOverstockRes.rows[0]?.NonOverstockUnits || 0);

    const insights = buildDashboardInsights({
      activePeriodLabel,
      previousPeriodLabel,
      activeTahun,
      totalPendapatan: salePendapatan,
      totalLabaKotor: saleLabaKotor,
      pendapatanPct: mom.pendapatanPct,
      penjualanPerKategori,
      fastStockoutCount,
      fastStockoutAvgDays,
      nonOverstockCount,
      nonOverstockUnits,
      totalClustered,
    });

    const payload: DashboardSummaryResponse = {
      success: true,
      hasData: true,
      periode: {
        bulan: activeBulan,
        namaBulan: activeNamaBulan,
        tahun: activeTahun,
      },
      availableYears,
      negativeStock: {
        totalCount: Number(negCountRes.rows[0]?.TotalNegatif || 0),
        items: negItemsRes.rows.map((r) => ({
          idProduk: r.IDProduk,
          kodeProduk: r.KodeProduk,
          namaProduk: r.NamaProduk,
          kategori: r.Kategori,
          saldoTerkini: Number(r.SaldoTerkini),
          tanggalTerakhir: toIsoDateOnly(r.TanggalTerakhir),
        })),
      },
      kpi: {
        penjualanBulanIni: {
          totalTransaksi: saleTxCount,
          totalPendapatan: salePendapatan,
          totalLabaKotor: saleLabaKotor,
          totalQty: saleQty,
        },
        stokMasukBulanIni: {
          totalTransaksi: stockInTx,
          totalQty: stockInQty,
        },
        stokKeluarBulanIni: {
          totalTransaksi: totalStockOutTx,
          totalQty: saleQty + stockOutPhysQty,
        },
        produkTerlarisBulanIni: topProductRes.rows[0]
          ? {
              namaProduk: topProductRes.rows[0].NamaProduk,
              kategori: topProductRes.rows[0].Kategori,
              satuan: topProductRes.rows[0].Satuan || 'pcs',
              totalQtyTerjual: Number(topProductRes.rows[0].TotalQtyTerjual),
            }
          : null,
      },
      mom,
      insights,
      top1PerKategori,
      penjualanPerKategori,
      segmentasiStok: {
        totalItemAktif: totalClustered,
        items: [
          { klaster: 'Fast-Moving', count: fastCnt, percentage: pct(fastCnt) },
          { klaster: 'Slow-Moving', count: slowCnt, percentage: pct(slowCnt) },
          { klaster: 'Non-Moving', count: nonCnt, percentage: pct(nonCnt) },
        ],
      },
    };

    return guard.withRefreshedCookie(NextResponse.json(payload));
  } catch (error) {
    console.error('[GET /api/dashboard/summary] error:', error);
    return NextResponse.json(
      { success: false, error: 'Gagal memuat ringkasan dashboard dari basis data' },
      { status: 500 }
    );
  }
}
