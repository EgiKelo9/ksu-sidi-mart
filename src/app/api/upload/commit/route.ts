import fs from 'fs/promises';
import path from 'path';
import { NextResponse } from 'next/server';
import { requireApiSession } from '@/lib/auth';
import { runServices } from '@/lib/serviceRunner';
import type { UploadCommitResponse } from '@/types/etl';

const TEMP_ROOT = path.join(process.cwd(), 'storage', 'temp_uploads');
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

interface BatchManifest {
  batchId: string;
  files: Array<{ savedPath: string; originalName: string }>;
}

interface PythonCommitResult {
  success: boolean;
  is_duplicate?: boolean;
  rows_extracted?: number;
  sale_rows_loaded?: number;
  stock_rows_loaded?: number;
  years_affected?: number[];
  elapsed_seconds?: number;
  clustering_results?: UploadCommitResponse['clusteringResults'];
  message?: string;
  error?: string;
}

export async function POST(request: Request) {
  const guard = await requireApiSession();
  if (!guard.ok) {
    return guard.response;
  }

  let batchDir = '';
  try {
    const body = (await request.json()) as { batchId?: unknown };
    const batchId = typeof body.batchId === 'string' ? body.batchId.trim() : '';

    if (!UUID_RE.test(batchId)) {
      return guard.withRefreshedCookie(
        NextResponse.json(
          { success: false, error: 'Identitas batch unggahan tidak valid atau sudah kedaluwarsa.' },
          { status: 400 }
        )
      );
    }

    batchDir = path.join(TEMP_ROOT, batchId);
    const manifestPath = path.join(batchDir, 'manifest.json');

    let manifest: BatchManifest;
    try {
      const raw = await fs.readFile(manifestPath, 'utf-8');
      manifest = JSON.parse(raw) as BatchManifest;
    } catch {
      return guard.withRefreshedCookie(
        NextResponse.json(
          {
            success: false,
            error: 'Berkas sementara tidak ditemukan. Silakan unggah ulang dokumen PDF.',
          },
          { status: 404 }
        )
      );
    }

    const filePaths = (manifest.files || []).map((f) => f.savedPath).filter(Boolean);
    if (filePaths.length === 0) {
      return guard.withRefreshedCookie(
        NextResponse.json(
          { success: false, error: 'Tidak ada berkas PDF yang siap disimpan dalam batch ini.' },
          { status: 400 }
        )
      );
    }

    const execResult = await runServices<PythonCommitResult>('commit', ['--files', ...filePaths]);

    if (!execResult.success || !execResult.data?.success) {
      const isDup = Boolean(execResult.data?.is_duplicate);
      const errResp: UploadCommitResponse = {
        success: false,
        isDuplicate: isDup,
        error:
          execResult.error ||
          execResult.data?.error ||
          'Pipeline ETL gagal memproses berkas ke Data Warehouse.',
      };
      return guard.withRefreshedCookie(
        NextResponse.json(errResp, { status: isDup ? 409 : 400 })
      );
    }

    const py = execResult.data;
    const payload: UploadCommitResponse = {
      success: true,
      isDuplicate: false,
      rowsExtracted: py.rows_extracted,
      saleRowsLoaded: py.sale_rows_loaded,
      stockRowsLoaded: py.stock_rows_loaded,
      yearsAffected: py.years_affected,
      elapsedSeconds: py.elapsed_seconds,
      clusteringResults: py.clustering_results,
      message: py.message || 'Data berhasil dimuat ke Data Warehouse dan segmentasi diperbarui.',
    };

    return guard.withRefreshedCookie(NextResponse.json(payload));
  } catch (error) {
    console.error('[POST /api/upload/commit] error:', error);
    return NextResponse.json(
      { success: false, error: 'Terjadi kegagalan server saat menjalankan pipeline ETL.' },
      { status: 500 }
    );
  } finally {
    if (batchDir) {
      await fs.rm(batchDir, { recursive: true, force: true }).catch(() => undefined);
    }
  }
}
