import { NextRequest, NextResponse } from 'next/server';
import { requireApiSession } from '@/lib/auth';
import { query, toIsoDateOnly } from '@/lib/db';
import { buildStockInsights, getFsnRecommendations } from '@/lib/insights';
import { resolveOrderBy, type SortColumnSpec } from '@/lib/sorting';
import type {
  CentroidCoordinates,
  ClusteringStockResponse,
  FsnClusterLabel,
  StockItemClusterRow,
} from '@/types/clustering';
import type {
  ClusterDetailPreset,
  ClusterDetailSortKey,
  StockHistorySortKey,
} from '@/types/common';

const VALID_CLUSTERS = new Set<FsnClusterLabel>(['Fast-Moving', 'Slow-Moving', 'Non-Moving']);
const VALID_PRESETS = new Set<ClusterDetailPreset>(['all', 'fast_stockout', 'non_overstock']);

const STOCK_HISTORY_SORT_WHITELIST: Record<StockHistorySortKey, SortColumnSpec> = {
  noReferensi: { expression: 'm."NoReferensi"' },
  tanggal: {
    expression: 'm."Tanggal"',
    tieBreaker: (dir) => `m."NoUrut" ${dir}, m."UrutanInternal" ${dir}`,
  },
  namaProduk: { expression: 'm."NamaProduk"' },
  kodeTransaksi: { expression: 'm."KodeTransaksi"' },
  stokSebelum: {
    expression: `CASE WHEN m."KodeTransaksi" = 'OPN' THEN NULL ELSE (m."SisaStok" - m."Kuantitas") END`,
    nullsLast: true,
  },
  kuantitas: { expression: 'm."Kuantitas"' },
  sisaStok: { expression: 'm."SisaStok"' },
};

const CLUSTER_DETAIL_SORT_WHITELIST: Record<ClusterDetailSortKey, SortColumnSpec> = {
  kodeProduk: { expression: 'p."KodeProduk"' },
  namaProduk: { expression: 'p."NamaProduk"' },
  kategori: { expression: 'p."Kategori"' },
  stokBuka: { expression: 'seg."StokBuka"' },
  stokMasuk: { expression: 'seg."StokMasuk"' },
  stokKeluar: { expression: 'seg."StokKeluar"' },
  stokTutup: { expression: 'seg."StokTutup"' },
  stockoutDays: { expression: 'seg."StockoutDays"' },
  klaster: {
    expression: `CASE seg."Klaster" WHEN 'Fast-Moving' THEN 3 WHEN 'Slow-Moving' THEN 2 WHEN 'Non-Moving' THEN 1 ELSE 0 END`,
  },
};

interface SegDbRow {
  IDSegmentasi: number;
  IDProduk: number;
  KodeProduk: string;
  NamaProduk: string;
  Kategori: string;
  Satuan: string;
  Tahun: number;
  StokBuka: number;
  StokMasuk: number;
  StokKeluar: number;
  StokTutup: number;
  StockoutDays: number;
  Klaster: FsnClusterLabel;
}

function mapSegRow(r: SegDbRow): StockItemClusterRow {
  return {
    idSegmentasi: Number(r.IDSegmentasi),
    idProduk: Number(r.IDProduk),
    kodeProduk: r.KodeProduk,
    namaProduk: r.NamaProduk,
    kategori: r.Kategori,
    satuan: r.Satuan,
    tahun: Number(r.Tahun),
    stokBuka: Number(r.StokBuka),
    stokMasuk: Number(r.StokMasuk),
    stokKeluar: Number(r.StokKeluar),
    stokTutup: Number(r.StokTutup),
    stockoutDays: Number(r.StockoutDays),
    klaster: r.Klaster,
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
    const rawKlaster = (sp.get('klaster') || '').trim();
    const rawPreset = (sp.get('detailPreset') || 'all').trim();
    const search = (sp.get('search') || '').trim();
    const negativeOnly = sp.get('negativeOnly') === 'true';
    const onlyDetail = sp.get('onlyDetail') === 'true';

    const page = Math.max(1, Number.parseInt(sp.get('page') || '1', 10) || 1);
    const pageSize = Math.min(100, Math.max(1, Number.parseInt(sp.get('pageSize') || '25', 10) || 25));
    const detailPage = Math.max(1, Number.parseInt(sp.get('detailPage') || '1', 10) || 1);
    const detailPageSize = Math.min(
      100,
      Math.max(1, Number.parseInt(sp.get('detailPageSize') || '25', 10) || 25)
    );
    const detailSearch = (sp.get('detailSearch') || '').trim();

    const histSort = resolveOrderBy(
      sp.get('sortBy'),
      sp.get('sortDir'),
      STOCK_HISTORY_SORT_WHITELIST,
      'tanggal',
      'm."Tanggal" DESC, m."NoUrut" DESC, m."UrutanInternal" DESC'
    );

    const detailSort = resolveOrderBy(
      sp.get('detailSortBy'),
      sp.get('detailSortDir'),
      CLUSTER_DETAIL_SORT_WHITELIST,
      'stokKeluar',
      'p."NamaProduk" ASC, seg."IDProduk" ASC'
    );

    const selectedKlaster = VALID_CLUSTERS.has(rawKlaster as FsnClusterLabel)
      ? (rawKlaster as FsnClusterLabel)
      : null;

    const detailPreset: ClusterDetailPreset = VALID_PRESETS.has(rawPreset as ClusterDetailPreset)
      ? (rawPreset as ClusterDetailPreset)
      : 'all';

    const selectedCategories =
      rawKategori && rawKategori.toLowerCase() !== 'all'
        ? rawKategori
            .split(',')
            .map((c) => c.trim())
            .filter(Boolean)
        : [];

    // Fast path untuk Modal Detail (dibuka dari Beranda atau interaksi search/sort/paginasi di modal)
    if (onlyDetail) {
      let activeTahun = !Number.isNaN(reqTahun) ? reqTahun : 0;
      if (!activeTahun) {
        const latestYearRes = await query<{ Tahun: number }>(
          'SELECT DISTINCT "Tahun" FROM "segmentasi_stok" ORDER BY "Tahun" DESC LIMIT 1;'
        );
        activeTahun = latestYearRes.rows[0] ? Number(latestYearRes.rows[0].Tahun) : 2024;
      }

      const segBaseConds: string[] = ['seg."Tahun" = $1', 'p."StatusDihapus" = FALSE'];
      const segBaseParams: unknown[] = [activeTahun];
      if (selectedCategories.length > 0) {
        segBaseParams.push(selectedCategories);
        segBaseConds.push(`p."Kategori" = ANY($${segBaseParams.length}::text[])`);
      }
      const segBaseWhere = segBaseConds.join(' AND ');

      const scatterConds = [...segBaseConds];
      const scatterParams = [...segBaseParams];
      if (selectedKlaster) {
        scatterParams.push(selectedKlaster);
        scatterConds.push(`seg."Klaster" = $${scatterParams.length}`);
      }

      const detailConds =
        detailPreset === 'fast_stockout'
          ? [...segBaseConds, `seg."Klaster" = 'Fast-Moving'`, 'seg."StockoutDays" > 30']
          : detailPreset === 'non_overstock'
            ? [...segBaseConds, `seg."Klaster" = 'Non-Moving'`, 'seg."StokTutup" > 0']
            : [...scatterConds];
      const detailParams =
        detailPreset === 'all' ? [...scatterParams] : [...segBaseParams];

      if (detailSearch) {
        detailParams.push(`%${detailSearch}%`);
        detailConds.push(
          `(p."NamaProduk" ILIKE $${detailParams.length} OR p."KodeProduk" ILIKE $${detailParams.length})`
        );
      }
      const detailWhere = detailConds.join(' AND ');
      const detailOffset = (detailPage - 1) * detailPageSize;
      const detailPageParams = [...detailParams, detailPageSize, detailOffset];

      const [countsRes, detailCountRes, detailRowsRes] = await Promise.all([
        query<{
          FastStockoutCount: string;
          NonOverstockCount: string;
          TotalScopedItems: string;
          FastCount: string;
          SlowCount: string;
          NonCount: string;
        }>(
          `
          SELECT
            COUNT(*) FILTER (WHERE seg."Klaster" = 'Fast-Moving' AND seg."StockoutDays" > 30)::TEXT AS "FastStockoutCount",
            COUNT(*) FILTER (WHERE seg."Klaster" = 'Non-Moving' AND seg."StokTutup" > 0)::TEXT AS "NonOverstockCount",
            COUNT(*)::TEXT AS "TotalScopedItems",
            COUNT(*) FILTER (WHERE seg."Klaster" = 'Fast-Moving')::TEXT AS "FastCount",
            COUNT(*) FILTER (WHERE seg."Klaster" = 'Slow-Moving')::TEXT AS "SlowCount",
            COUNT(*) FILTER (WHERE seg."Klaster" = 'Non-Moving')::TEXT AS "NonCount"
          FROM "segmentasi_stok" seg
          JOIN "Dim_Produk" p ON seg."IDProduk" = p."IDProduk"
          WHERE ${segBaseWhere};
          `,
          segBaseParams
        ),
        query<{ Total: string }>(
          `
          SELECT COUNT(*)::TEXT AS "Total"
          FROM "segmentasi_stok" seg
          JOIN "Dim_Produk" p ON seg."IDProduk" = p."IDProduk"
          WHERE ${detailWhere};
          `,
          detailParams
        ),
        query<SegDbRow>(
          `
          SELECT
            seg."IDSegmentasi", seg."IDProduk", p."KodeProduk", p."NamaProduk", p."Kategori", p."Satuan",
            seg."Tahun", seg."StokBuka", seg."StokMasuk", seg."StokKeluar", seg."StokTutup", seg."StockoutDays", seg."Klaster"
          FROM "segmentasi_stok" seg
          JOIN "Dim_Produk" p ON seg."IDProduk" = p."IDProduk"
          WHERE ${detailWhere}
          ORDER BY ${detailSort.orderByClause}
          LIMIT $${detailParams.length + 1} OFFSET $${detailParams.length + 2};
          `,
          detailPageParams
        ),
      ]);

      const cRow = countsRes.rows[0];
      const totalScoped = Number(cRow?.TotalScopedItems || 0);
      const detailPayload: ClusteringStockResponse = {
        success: true,
        hasData: totalScoped > 0,
        periode: { bulan: 0, tahun: activeTahun },
        availableYears: [activeTahun],
        categories: [],
        evaluasi: null,
        actionableCounts: {
          allScopedItems: totalScoped,
          fastStockoutCount: Number(cRow?.FastStockoutCount || 0),
          nonOverstockCount: Number(cRow?.NonOverstockCount || 0),
          clusterCounts: {
            fastMoving: Number(cRow?.FastCount || 0),
            slowMoving: Number(cRow?.SlowCount || 0),
            nonMoving: Number(cRow?.NonCount || 0),
          },
        },
        fsnRecommendations: [],
        insights: [],
        sentroidNormalized: [],
        sentroidOriginal: [],
        top5FastMoving: [],
        top5SlowMoving: [],
        top5NonMoving: [],
        scatterPoints: [],
        detailKlaster: {
          data: detailRowsRes.rows.map(mapSegRow),
          total: Number(detailCountRes.rows[0]?.Total || 0),
          page: detailPage,
          pageSize: detailPageSize,
        },
        riwayatMutasi: { data: [], total: 0, page: 1, pageSize },
      };

      return guard.withRefreshedCookie(NextResponse.json(detailPayload));
    }

    const [yearsRes, catsRes] = await Promise.all([
      query<{ Tahun: number }>(
        `
        SELECT DISTINCT "Tahun"
        FROM "Dim_Waktu" w
        WHERE EXISTS (SELECT 1 FROM "Fact_Stok" s WHERE s."IDWaktu" = w."IDWaktu")
           OR EXISTS (SELECT 1 FROM "segmentasi_stok" seg WHERE seg."Tahun" = w."Tahun")
        ORDER BY "Tahun" DESC;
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
      const emptyPayload: ClusteringStockResponse = {
        success: true,
        hasData: false,
        periode: { bulan: 0, tahun: 2024 },
        availableYears: [],
        categories: [],
        evaluasi: null,
        actionableCounts: {
          allScopedItems: 0,
          fastStockoutCount: 0,
          nonOverstockCount: 0,
          clusterCounts: {
            fastMoving: 0,
            slowMoving: 0,
            nonMoving: 0,
          },
        },
        fsnRecommendations: getFsnRecommendations(),
        insights: [],
        sentroidNormalized: [],
        sentroidOriginal: [],
        top5FastMoving: [],
        top5SlowMoving: [],
        top5NonMoving: [],
        scatterPoints: [],
        detailKlaster: { data: [], total: 0, page: detailPage, pageSize: detailPageSize },
        riwayatMutasi: { data: [], total: 0, page, pageSize },
      };
      return guard.withRefreshedCookie(NextResponse.json(emptyPayload));
    }

    const availableYears = yearsRes.rows.map((r) => Number(r.Tahun));
    const activeTahun =
      !Number.isNaN(reqTahun) && availableYears.includes(reqTahun)
        ? reqTahun
        : availableYears[0];
    const activeBulan =
      !Number.isNaN(reqBulan) && reqBulan >= 0 && reqBulan <= 12 ? reqBulan : 0;

    // Filter dasar untuk segmentasi (tahun + optional kategori)
    const segBaseConds: string[] = ['seg."Tahun" = $1', 'p."StatusDihapus" = FALSE'];
    const segBaseParams: unknown[] = [activeTahun];
    if (selectedCategories.length > 0) {
      segBaseParams.push(selectedCategories);
      segBaseConds.push(`p."Kategori" = ANY($${segBaseParams.length}::text[])`);
    }
    const segBaseWhere = segBaseConds.join(' AND ');

    // Filter untuk scatter (+ optional klaster)
    const scatterConds = [...segBaseConds];
    const scatterParams = [...segBaseParams];
    if (selectedKlaster) {
      scatterParams.push(selectedKlaster);
      scatterConds.push(`seg."Klaster" = $${scatterParams.length}`);
    }
    const scatterWhere = scatterConds.join(' AND ');

    // Filter untuk modal detail klaster (isolasi preset agar tidak bentrok dengan selectedKlaster)
    const detailConds =
      detailPreset === 'fast_stockout'
        ? [...segBaseConds, `seg."Klaster" = 'Fast-Moving'`, 'seg."StockoutDays" > 30']
        : detailPreset === 'non_overstock'
          ? [...segBaseConds, `seg."Klaster" = 'Non-Moving'`, 'seg."StokTutup" > 0']
          : [...scatterConds];
    const detailParams =
      detailPreset === 'all' ? [...scatterParams] : [...segBaseParams];

    if (detailSearch) {
      detailParams.push(`%${detailSearch}%`);
      detailConds.push(
        `(p."NamaProduk" ILIKE $${detailParams.length} OR p."KodeProduk" ILIKE $${detailParams.length})`
      );
    }
    const detailWhere = detailConds.join(' AND ');
    const detailOffset = (detailPage - 1) * detailPageSize;
    const detailPageParams = [...detailParams, detailPageSize, detailOffset];

    // Filter untuk riwayat mutasi stok (vw_riwayat_mutasi_stok)
    const histConds: string[] = ['m."Void" = FALSE', 'm."StatusDihapus" = FALSE', 'm."Tahun" = $1'];
    const histParams: unknown[] = [activeTahun];
    if (activeBulan > 0) {
      histParams.push(activeBulan);
      histConds.push(`m."Bulan" = $${histParams.length}`);
    }
    if (selectedCategories.length > 0) {
      histParams.push(selectedCategories);
      histConds.push(`m."Kategori" = ANY($${histParams.length}::text[])`);
    }
    if (selectedKlaster) {
      histParams.push(selectedKlaster);
      histConds.push(`seg."Klaster" = $${histParams.length}`);
    }
    if (negativeOnly) {
      histConds.push('m."SisaStok" < 0');
    }
    if (search) {
      histParams.push(`%${search}%`);
      histConds.push(
        `(m."NamaProduk" ILIKE $${histParams.length} OR m."NoReferensi" ILIKE $${histParams.length})`
      );
    }
    const histWhere = histConds.join(' AND ');
    const histOffset = (page - 1) * pageSize;
    const histPageParams = [...histParams, pageSize, histOffset];

    const [
      evalRes,
      top5FastRes,
      top5SlowRes,
      top5NonRes,
      scatterRes,
      stockInsightRes,
      detailCountRes,
      detailRowsRes,
      histCountRes,
      histRowsRes,
    ] = await Promise.all([
      query<{
        Tahun: number;
        TotalItemAktif: number;
        JumlahFastMoving: number;
        JumlahSlowMoving: number;
        JumlahNonMoving: number;
        SilhouetteScore: string | null;
        DaviesBouldinIndex: string | null;
        Wcss: string | null;
        NInit: number;
        IsValid: boolean;
        SentroidNormalized: CentroidCoordinates[];
        SentroidOriginal: CentroidCoordinates[];
        EvaluatedAt: Date | null;
      }>(
        `
        SELECT
          "Tahun", "TotalItemAktif", "JumlahFastMoving", "JumlahSlowMoving", "JumlahNonMoving",
          "SilhouetteScore"::TEXT AS "SilhouetteScore",
          "DaviesBouldinIndex"::TEXT AS "DaviesBouldinIndex",
          "Wcss"::TEXT AS "Wcss",
          "NInit", "IsValid", "SentroidNormalized", "SentroidOriginal", "EvaluatedAt"
        FROM "evaluasi_klaster"
        WHERE "Tahun" = $1
        LIMIT 1;
        `,
        [activeTahun]
      ),
      query<SegDbRow>(
        `
        SELECT
          seg."IDSegmentasi", seg."IDProduk", p."KodeProduk", p."NamaProduk", p."Kategori", p."Satuan",
          seg."Tahun", seg."StokBuka", seg."StokMasuk", seg."StokKeluar", seg."StokTutup", seg."StockoutDays", seg."Klaster"
        FROM "segmentasi_stok" seg
        JOIN "Dim_Produk" p ON seg."IDProduk" = p."IDProduk"
        WHERE ${segBaseWhere} AND seg."Klaster" = 'Fast-Moving'
        ORDER BY seg."StokKeluar" DESC
        LIMIT 5;
        `,
        segBaseParams
      ),
      query<SegDbRow>(
        `
        SELECT
          seg."IDSegmentasi", seg."IDProduk", p."KodeProduk", p."NamaProduk", p."Kategori", p."Satuan",
          seg."Tahun", seg."StokBuka", seg."StokMasuk", seg."StokKeluar", seg."StokTutup", seg."StockoutDays", seg."Klaster"
        FROM "segmentasi_stok" seg
        JOIN "Dim_Produk" p ON seg."IDProduk" = p."IDProduk"
        WHERE ${segBaseWhere} AND seg."Klaster" = 'Slow-Moving'
        ORDER BY seg."StokKeluar" DESC
        LIMIT 5;
        `,
        segBaseParams
      ),
      query<SegDbRow>(
        `
        SELECT
          seg."IDSegmentasi", seg."IDProduk", p."KodeProduk", p."NamaProduk", p."Kategori", p."Satuan",
          seg."Tahun", seg."StokBuka", seg."StokMasuk", seg."StokKeluar", seg."StokTutup", seg."StockoutDays", seg."Klaster"
        FROM "segmentasi_stok" seg
        JOIN "Dim_Produk" p ON seg."IDProduk" = p."IDProduk"
        WHERE ${segBaseWhere} AND seg."Klaster" = 'Non-Moving'
        ORDER BY seg."StokKeluar" ASC, seg."StockoutDays" DESC
        LIMIT 5;
        `,
        segBaseParams
      ),
      // Stratified sampling hingga 200 titik per klaster (maks 600 titik) agar scatter plot ringan & representatif
      query<{
        IDProduk: number;
        NamaProduk: string;
        Kategori: string;
        StokKeluar: number;
        StokTutup: number;
        StockoutDays: number;
        Klaster: FsnClusterLabel;
      }>(
        `
        WITH Ranked AS (
          SELECT
            seg."IDProduk", p."NamaProduk", p."Kategori",
            seg."StokKeluar", seg."StokTutup", seg."StockoutDays", seg."Klaster",
            ROW_NUMBER() OVER (PARTITION BY seg."Klaster" ORDER BY seg."StokKeluar" DESC, seg."IDProduk") AS rn,
            COUNT(*) OVER (PARTITION BY seg."Klaster") AS cnt
          FROM "segmentasi_stok" seg
          JOIN "Dim_Produk" p ON seg."IDProduk" = p."IDProduk"
          WHERE ${scatterWhere}
        )
        SELECT "IDProduk", "NamaProduk", "Kategori", "StokKeluar", "StokTutup", "StockoutDays", "Klaster"
        FROM Ranked
        WHERE cnt <= 200 OR MOD(rn - 1, GREATEST(cnt / 200, 1)) = 0
        LIMIT 600;
        `,
        scatterParams
      ),
      query<{
        FastStockoutCount: string;
        FastStockoutAvgDays: string;
        NonOverstockCount: string;
        NonOverstockUnits: string;
        TotalScopedItems: string;
        FastCount: string;
        SlowCount: string;
        NonCount: string;
      }>(
        `
        SELECT
          COUNT(*) FILTER (WHERE seg."Klaster" = 'Fast-Moving' AND seg."StockoutDays" > 30)::TEXT AS "FastStockoutCount",
          COALESCE(AVG(seg."StockoutDays") FILTER (WHERE seg."Klaster" = 'Fast-Moving' AND seg."StockoutDays" > 30), 0)::TEXT AS "FastStockoutAvgDays",
          COUNT(*) FILTER (WHERE seg."Klaster" = 'Non-Moving' AND seg."StokTutup" > 0)::TEXT AS "NonOverstockCount",
          COALESCE(SUM(seg."StokTutup") FILTER (WHERE seg."Klaster" = 'Non-Moving' AND seg."StokTutup" > 0), 0)::TEXT AS "NonOverstockUnits",
          COUNT(*)::TEXT AS "TotalScopedItems",
          COUNT(*) FILTER (WHERE seg."Klaster" = 'Fast-Moving')::TEXT AS "FastCount",
          COUNT(*) FILTER (WHERE seg."Klaster" = 'Slow-Moving')::TEXT AS "SlowCount",
          COUNT(*) FILTER (WHERE seg."Klaster" = 'Non-Moving')::TEXT AS "NonCount"
        FROM "segmentasi_stok" seg
        JOIN "Dim_Produk" p ON seg."IDProduk" = p."IDProduk"
        WHERE ${segBaseWhere};
        `,
        segBaseParams
      ),
      query<{ Total: string }>(
        `
        SELECT COUNT(*)::TEXT AS "Total"
        FROM "segmentasi_stok" seg
        JOIN "Dim_Produk" p ON seg."IDProduk" = p."IDProduk"
        WHERE ${detailWhere};
        `,
        detailParams
      ),
      query<SegDbRow>(
        `
        SELECT
          seg."IDSegmentasi", seg."IDProduk", p."KodeProduk", p."NamaProduk", p."Kategori", p."Satuan",
          seg."Tahun", seg."StokBuka", seg."StokMasuk", seg."StokKeluar", seg."StokTutup", seg."StockoutDays", seg."Klaster"
        FROM "segmentasi_stok" seg
        JOIN "Dim_Produk" p ON seg."IDProduk" = p."IDProduk"
        WHERE ${detailWhere}
        ORDER BY ${detailSort.orderByClause}
        LIMIT $${detailParams.length + 1} OFFSET $${detailParams.length + 2};
        `,
        detailPageParams
      ),
      query<{ Total: string }>(
        `
        SELECT COUNT(*)::TEXT AS "Total"
        FROM "vw_riwayat_mutasi_stok" m
        LEFT JOIN "segmentasi_stok" seg
          ON seg."IDProduk" = m."IDProduk" AND seg."Tahun" = $1
        WHERE ${histWhere};
        `,
        histParams
      ),
      query<{
        IDMutasi: string;
        Tanggal: string | Date;
        NoReferensi: string;
        KodeProduk: string;
        NamaProduk: string;
        Kategori: string;
        KodeTransaksi: string;
        JenisPergerakan: 'Buka' | 'Masuk' | 'Keluar' | 'Penyesuaian' | 'Rekonsiliasi';
        Kuantitas: number;
        HargaSatuan: string;
        SisaStok: number;
        Klaster: FsnClusterLabel | null;
        Void: boolean;
      }>(
        `
        SELECT
          m."IDMutasi",
          m."Tanggal",
          m."NoReferensi",
          m."KodeProduk",
          m."NamaProduk",
          m."Kategori",
          m."KodeTransaksi",
          m."JenisPergerakan",
          m."Kuantitas",
          m."HargaSatuan"::TEXT AS "HargaSatuan",
          m."SisaStok",
          seg."Klaster",
          m."Void"
        FROM "vw_riwayat_mutasi_stok" m
        LEFT JOIN "segmentasi_stok" seg
          ON seg."IDProduk" = m."IDProduk" AND seg."Tahun" = $1
        WHERE ${histWhere}
        ORDER BY ${histSort.orderByClause}
        LIMIT $${histParams.length + 1} OFFSET $${histParams.length + 2};
        `,
        histPageParams
      ),
    ]);

    const evalRow = evalRes.rows[0];
    const sentroidNormalized = Array.isArray(evalRow?.SentroidNormalized)
      ? evalRow.SentroidNormalized
      : [];
    const sentroidOriginal = Array.isArray(evalRow?.SentroidOriginal)
      ? evalRow.SentroidOriginal
      : [];

    const insightRow = stockInsightRes.rows[0];
    const fastStockoutCount = Number(insightRow?.FastStockoutCount || 0);
    const fastStockoutAvgDays = Number(insightRow?.FastStockoutAvgDays || 0);
    const nonOverstockCount = Number(insightRow?.NonOverstockCount || 0);
    const nonOverstockUnits = Number(insightRow?.NonOverstockUnits || 0);
    const totalScopedItems = Number(insightRow?.TotalScopedItems || 0);
    const fastScopedCount = Number(insightRow?.FastCount || 0);
    const slowScopedCount = Number(insightRow?.SlowCount || 0);
    const nonScopedCount = Number(insightRow?.NonCount || 0);

    const insights = buildStockInsights({
      activeTahun,
      fastStockoutCount,
      fastStockoutAvgDays,
      nonOverstockCount,
      nonOverstockUnits,
      totalScopedItems,
      sentroidOriginal,
    });

    const payload: ClusteringStockResponse = {
      success: true,
      hasData: true,
      periode: {
        bulan: activeBulan,
        tahun: activeTahun,
      },
      availableYears,
      categories: catsRes.rows.map((r) => r.Kategori),
      evaluasi: evalRow
        ? {
            tahun: Number(evalRow.Tahun),
            silhouetteScore:
              evalRow.SilhouetteScore !== null ? Number(evalRow.SilhouetteScore) : null,
            daviesBouldinIndex:
              evalRow.DaviesBouldinIndex !== null ? Number(evalRow.DaviesBouldinIndex) : null,
            wcss: evalRow.Wcss !== null ? Number(evalRow.Wcss) : null,
            nInit: Number(evalRow.NInit),
            isValid: Boolean(evalRow.IsValid),
            fastMovingCount: Number(evalRow.JumlahFastMoving),
            slowMovingCount: Number(evalRow.JumlahSlowMoving),
            nonMovingCount: Number(evalRow.JumlahNonMoving),
            totalClustered: Number(evalRow.TotalItemAktif),
            evaluatedAt:
              evalRow.EvaluatedAt instanceof Date
                ? evalRow.EvaluatedAt.toISOString()
                : evalRow.EvaluatedAt
                  ? String(evalRow.EvaluatedAt)
                  : null,
          }
        : null,
      actionableCounts: {
        allScopedItems: totalScopedItems,
        fastStockoutCount,
        nonOverstockCount,
        clusterCounts: {
          fastMoving: fastScopedCount,
          slowMoving: slowScopedCount,
          nonMoving: nonScopedCount,
        },
      },
      fsnRecommendations: getFsnRecommendations(),
      insights,
      sentroidNormalized,
      sentroidOriginal,
      top5FastMoving: top5FastRes.rows.map(mapSegRow),
      top5SlowMoving: top5SlowRes.rows.map(mapSegRow),
      top5NonMoving: top5NonRes.rows.map(mapSegRow),
      scatterPoints: scatterRes.rows.map((r) => ({
        idProduk: Number(r.IDProduk),
        namaProduk: r.NamaProduk,
        kategori: r.Kategori,
        stokKeluar: Number(r.StokKeluar),
        stokTutup: Number(r.StokTutup),
        stockoutDays: Number(r.StockoutDays),
        klaster: r.Klaster,
      })),
      detailKlaster: {
        data: detailRowsRes.rows.map(mapSegRow),
        total: Number(detailCountRes.rows[0]?.Total || 0),
        page: detailPage,
        pageSize: detailPageSize,
      },
      riwayatMutasi: {
        data: histRowsRes.rows.map((r) => ({
          idMutasi: r.IDMutasi,
          tanggal: toIsoDateOnly(r.Tanggal),
          noReferensi: r.NoReferensi,
          kodeProduk: r.KodeProduk,
          namaProduk: r.NamaProduk,
          kategori: r.Kategori,
          kodeTransaksi: r.KodeTransaksi,
          jenisPergerakan: r.JenisPergerakan,
          kuantitas: Number(r.Kuantitas),
          hargaSatuan: Number(r.HargaSatuan),
          sisaStok: Number(r.SisaStok),
          klaster: r.Klaster,
          void: Boolean(r.Void),
        })),
        total: Number(histCountRes.rows[0]?.Total || 0),
        page,
        pageSize,
      },
    };

    return guard.withRefreshedCookie(NextResponse.json(payload));
  } catch (error) {
    console.error('[GET /api/clustering/stock] error:', error);
    return NextResponse.json(
      { success: false, error: 'Gagal memuat data segmentasi dan riwayat stok' },
      { status: 500 }
    );
  }
}
