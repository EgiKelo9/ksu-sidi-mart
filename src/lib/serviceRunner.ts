import fs from 'fs';
import path from 'path';
import { spawn } from 'child_process';

export interface ExecutionResult<T = Record<string, unknown>> {
  success: boolean;
  data?: T;
  error?: string;
}

const COMMAND_TIMEOUT_MS: Record<'preview' | 'commit' | 'cluster', number> = {
  preview: 180_000,
  cluster: 300_000,
  commit: 900_000,
};

function resolvePythonExecutable(): string {
  const candidates: string[] = [];

  if (process.env.PYTHON_EXECUTABLE_PATH) {
    candidates.push(path.resolve(process.cwd(), process.env.PYTHON_EXECUTABLE_PATH));
  }

  if (process.platform === 'win32') {
    candidates.push(path.join(process.cwd(), 'services', '.venv', 'Scripts', 'python.exe'));
    candidates.push(path.join(process.cwd(), 'services', 'venv', 'Scripts', 'python.exe'));
  } else {
    candidates.push(path.join(process.cwd(), 'services', '.venv', 'bin', 'python'));
    candidates.push(path.join(process.cwd(), 'services', 'venv', 'bin', 'python'));
  }

  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) {
      return candidate;
    }
  }

  return process.platform === 'win32' ? 'python' : 'python3';
}

export function runServices<T = Record<string, unknown>>(
  command: 'preview' | 'commit' | 'cluster',
  args: string[]
): Promise<ExecutionResult<T>> {
  return new Promise((resolve) => {
    const pythonExecutable = resolvePythonExecutable();
    const scriptPath = path.join(process.cwd(), 'services', 'main_pipeline.py');
    const fullArgs = [scriptPath, command, ...args];

    const child = spawn(pythonExecutable, fullArgs, {
      cwd: process.cwd(),
      env: { ...process.env },
    });

    let stdoutData = '';
    let stderrData = '';
    let settled = false;

    const timeoutMs = COMMAND_TIMEOUT_MS[command];
    const timer = setTimeout(() => {
      if (!settled) {
        settled = true;
        child.kill();
        resolve({
          success: false,
          error: `Eksekusi pipeline Python (${command}) melebihi batas waktu ${Math.round(timeoutMs / 1000)} detik.`,
        });
      }
    }, timeoutMs);

    child.stdout.on('data', (chunk) => {
      stdoutData += chunk.toString();
    });

    child.stderr.on('data', (chunk) => {
      stderrData += chunk.toString();
    });

    child.on('close', (code) => {
      clearTimeout(timer);
      if (settled) return;
      settled = true;

      const trimmedOut = stdoutData.trim();
      let parsed: T | undefined;
      if (trimmedOut) {
        try {
          parsed = JSON.parse(trimmedOut) as T;
        } catch {
          // Coba ambil baris JSON terakhir jika ada log di stdout
          const lines = trimmedOut.split(/\r?\n/).reverse();
          for (const line of lines) {
            try {
              parsed = JSON.parse(line.trim()) as T;
              break;
            } catch {
              continue;
            }
          }
        }
      }

      if (code !== 0) {
        const parsedError =
          parsed && typeof parsed === 'object' && 'error' in parsed && typeof (parsed as { error?: unknown }).error === 'string'
            ? (parsed as { error: string }).error
            : undefined;
        resolve({
          success: false,
          data: parsed,
          error: parsedError || stderrData.trim() || `Python script exited with code ${code}`,
        });
        return;
      }

      if (parsed === undefined) {
        resolve({
          success: false,
          error: `Gagal mem-parsing output JSON Python: ${trimmedOut.slice(0, 300)}`,
        });
        return;
      }

      resolve({
        success: true,
        data: parsed,
      });
    });

    child.on('error', (err) => {
      clearTimeout(timer);
      if (settled) return;
      settled = true;
      resolve({
        success: false,
        error: `Gagal menjalankan child_process Python: ${err.message}`,
      });
    });
  });
}
