-- Nama pengguna sekolah untuk akun yang belum punya NIP/NISN (akun dari aplikasi lama: Presta, eRapor, E-Point, RIASEC).
ALTER TABLE "users" ADD COLUMN "username" TEXT;
CREATE UNIQUE INDEX "users_username_key" ON "users"("username");
ALTER TABLE "users" ADD CONSTRAINT "users_username_format_check" CHECK ("username" IS NULL OR "username" ~ '^[a-z0-9._@-]{3,80}$');
