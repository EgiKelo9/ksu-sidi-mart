import { Pool, QueryResult, QueryResultRow, types } from 'pg';

// Kembalikan kolom PostgreSQL DATE (OID 1082) sebagai string 'YYYY-MM-DD' mentah
// agar tidak dikonversi ke Date lokal lalu bergeser -1 hari saat diserialisasi ke UTC.
types.setTypeParser(types.builtins.DATE, (val: string) => val);

export function toIsoDateOnly(value: string | Date): string {
  if (value instanceof Date) {
    const year = value.getFullYear();
    const month = String(value.getMonth() + 1).padStart(2, '0');
    const day = String(value.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }
  return String(value).slice(0, 10);
}

const globalForPg = globalThis as unknown as {
  __ksuPgPool?: Pool;
};

function createPool(): Pool {
  return new Pool({
    connectionString: process.env.DATABASE_URL,
    host: process.env.DB_HOST || 'localhost',
    port: Number.parseInt(process.env.DB_PORT || '5432', 10),
    database: process.env.DB_NAME || 'db_ksu_sidi_mart_dw',
    user: process.env.DB_USER || 'postgres',
    password: process.env.DB_PASSWORD || '',
    max: 20,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 5000,
  });
}

const pool = globalForPg.__ksuPgPool ?? createPool();

if (process.env.NODE_ENV !== 'production') {
  globalForPg.__ksuPgPool = pool;
}

export function query<T extends QueryResultRow = QueryResultRow>(
  text: string,
  params?: unknown[]
): Promise<QueryResult<T>> {
  return pool.query<T>(text, params);
}

export default pool;
