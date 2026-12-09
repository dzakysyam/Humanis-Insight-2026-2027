-- Foto profil akun Humanis (JPG/PNG/WebP, maksimal 1 MB, satu per pengguna).
CREATE TABLE "user_profile_photos" (
    "userId" UUID NOT NULL,
    "mime" TEXT NOT NULL,
    "bytes" BYTEA NOT NULL,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,
    CONSTRAINT "user_profile_photos_pkey" PRIMARY KEY ("userId"),
    CONSTRAINT "user_profile_photos_mime_check" CHECK ("mime" IN ('image/jpeg', 'image/png', 'image/webp')),
    CONSTRAINT "user_profile_photos_size_check" CHECK (octet_length("bytes") BETWEEN 1 AND 1000000)
);
