import crypto from 'crypto';
import fs from 'fs/promises';
import path from 'path';
import { NextResponse } from 'next/server';
import { requireApiSession } from '@/lib/auth';
import { runServices } from '@/lib/serviceRunner';
import type {
  PdfPreviewResponse,
  PdfPreviewRow,
  PreviewFileSummary,
  PreviewItemGroup,
} from '@/types/etl';

const TEMP_ROOT = path.join(process.cwd(), 'storage', 'temp_uploads');

interface PythonPreviewResult {
  success: boolean;
  file_hash?: string;
  is_duplicate?: boolean;
  duplicate_files?: string[];
  files?: PreviewFileSummary[];
  total_pages?: number;
  sampled_pages?: number;
  is_sampled?: boolean;
  total_rows?: number;
  total_items?: number;
  failed_count?: number;
  void_count?: number;
  negative_qty_count?: number;
  sample_item_label?: string;
  missing_columns?: string[];
  error?: string;
  preview_rows?: PdfPreviewRow[];
  preview_items?: PreviewItemGroup[];
  anomaly_rows?: PdfPreviewRow[];
}

function sanitizeFileName(rawName: string): string {
  const base = path.basename(rawName || 'upload.pdf');
  return base.replace(/[^a-zA-Z0-9._\-\s()]/g, '_');
}

async function cleanupStaleBatches(): Promise<void> {
  try {
    await fs.mkdir(TEMP_ROOT, { recursive: true });
    const entries = await fs.readdir(TEMP_ROOT, { withFileTypes: true });
    const cutoff = Date.now() - 2 * 60 * 60 * 1000;
    for (const entry of entries) {
      if (!entry.isDirectory()) continue;
      const fullPath = path.join(TEMP_ROOT, entry.name);
      const stat = await fs.stat(fullPath).catch(() => null);
      if (stat && stat.mtimeMs < cutoff) {
        await fs.rm(fullPath, { recursive: true, force: true }).catch(() => undefined);
      }
    }
  } catch {
    // Abaikan error cleanup ringan
  }
}

export async function POST(request: Request) {
  const guard = await requireApiSession();
  if (!guard.ok) {
    return guard.response;
  }

  let batchDir = '';
  try {
    const formData = await request.formData();
    const rawFiles = [
      ...formData.getAll('files'),
      ...formData.getAll('file'),
    ].filter((entry): entry is File => entry instanceof File && entry.size > 0);

    if (rawFiles.length === 0) {
      return guard.withRefreshedCookie(
        NextResponse.json(
          { success: false, error: 'Pilih minimal satu berkas PDF untuk diunggah.' },
          { status: 400 }
        )
      );
    }

    // Validasi ekstensi .pdf dan magic bytes %PDF- sebelum menulis ke disk (BBT-08)
    const fileBuffers: Array<{ safeName: string; originalName: string; buffer: Buffer }> = [];
    for (const file of rawFiles) {
      const originalName = file.name || 'unknown';
      if (!originalName.toLowerCase().endsWith('.pdf')) {
        return guard.withRefreshedCookie(
          NextResponse.json(
            { success: false, error: 'Format file tidak didukung. Gunakan file PDF' },
            { status: 400 }
          )
        );
      }

      const buf = Buffer.from(await file.arrayBuffer());
      if (buf.length < 5 || buf.subarray(0, 5).toString('ascii') !== '%PDF-') {
        return guard.withRefreshedCookie(
          NextResponse.json(
            { success: false, error: 'Format file tidak didukung. Gunakan file PDF' },
            { status: 400 }
          )
        );
      }

      fileBuffers.push({
        safeName: sanitizeFileName(originalName),
        originalName,
        buffer: buf,
      });
    }

    await cleanupStaleBatches();

    const batchId = crypto.randomUUID();
    batchDir = path.join(TEMP_ROOT, batchId);
    await fs.mkdir(batchDir, { recursive: true });

    const savedPaths: string[] = [];
    for (let i = 0; i < fileBuffers.length; i += 1) {
      const item = fileBuffers[i];
      const slotDir = path.join(batchDir, String(i + 1));
      await fs.mkdir(slotDir, { recursive: true });
      const filePath = path.join(slotDir, item.safeName);
      await fs.writeFile(filePath, item.buffer);
      savedPaths.push(filePath);
    }

    await fs.writeFile(
      path.join(batchDir, 'manifest.json'),
      JSON.stringify({
        batchId,
        createdAt: new Date().toISOString(),
        files: savedPaths.map((p, idx) => ({
          savedPath: p,
          originalName: fileBuffers[idx].originalName,
        })),
      }),
      'utf-8'
    );

    const execResult = await runServices<PythonPreviewResult>('preview', ['--files', ...savedPaths]);

    if (!execResult.success || !execResult.data?.success) {
      await fs.rm(batchDir, { recursive: true, force: true }).catch(() => undefined);
      const errResp: PdfPreviewResponse = {
        success: false,
        error: execResult.error || execResult.data?.error || 'Gagal memvalidasi struktur berkas PDF.',
        missingColumns: execResult.data?.missing_columns,
      };
      return guard.withRefreshedCookie(NextResponse.json(errResp, { status: 400 }));
    }

    const py = execResult.data;
    const responsePayload: PdfPreviewResponse = {
      success: true,
      batchId,
      fileHash: py.file_hash,
      isDuplicate: Boolean(py.is_duplicate),
      duplicateFiles: py.duplicate_files || [],
      files: py.files || [],
      totalPages: py.total_pages,
      sampledPages: py.sampled_pages,
      isSampled: Boolean(py.is_sampled),
      totalRows: py.total_rows,
      totalItems: py.total_items,
      failedCount: py.failed_count ?? 0,
      voidCount: py.void_count,
      negativeQtyCount: py.negative_qty_count,
      sampleItemLabel: py.sample_item_label,
      previewRows: py.preview_rows || [],
      previewItems: py.preview_items || [],
      anomalyRows: py.anomaly_rows || [],
    };

    return guard.withRefreshedCookie(NextResponse.json(responsePayload));
  } catch (error) {
    if (batchDir) {
      await fs.rm(batchDir, { recursive: true, force: true }).catch(() => undefined);
    }
    console.error('[POST /api/upload/preview] error:', error);
    return NextResponse.json(
      { success: false, error: 'Terjadi kesalahan server saat memproses pratinjau berkas PDF.' },
      { status: 500 }
    );
  }
}
