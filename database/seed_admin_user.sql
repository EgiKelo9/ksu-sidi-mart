-- =============================================================================
-- Skrip DDL & Seeder: Pengguna Internal KSU SIDI Mart
-- Basis Data: PostgreSQL (db_ksu_sidi_mart_dw)
-- =============================================================================

CREATE TABLE IF NOT EXISTS "users" (
    "IDUser" SERIAL PRIMARY KEY,
    "Username" VARCHAR(50) NOT NULL UNIQUE,
    "PasswordHash" VARCHAR(255) NOT NULL,
    "NamaLengkap" VARCHAR(100) NOT NULL,
    "Role" VARCHAR(50) NOT NULL DEFAULT 'Staff',
    "CreatedAt" TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Seeder akun pengguna default:
-- Username: admin
-- Password: password123 (Terverifikasi bcryptjs)
-- Pengguna dapat mengubah kata sandi setelah inisialisasi lingkungan lokal.
INSERT INTO "users" ("Username", "PasswordHash", "NamaLengkap", "Role")
VALUES (
    'admin',
    '$2b$10$j8PzcvWkNVKhciXg0Hk/ZeOPUnar6zwuq7cYCHmGzXH3oEwQAEDVq',
    'Staff KSU SIDI Mart',
    'Staff'
)
ON CONFLICT ("Username") DO UPDATE
SET "PasswordHash" = EXCLUDED."PasswordHash",
    "NamaLengkap" = EXCLUDED."NamaLengkap",
    "Role" = EXCLUDED."Role";
