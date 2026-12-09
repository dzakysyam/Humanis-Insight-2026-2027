-- Pilihan Kepala Sekolah: bidang mana yang menerima pengingat laporan (default semua aktif).
CREATE TABLE "field_reminder_settings" (
    "fieldCode" TEXT NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "updatedBy" TEXT NOT NULL,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,
    CONSTRAINT "field_reminder_settings_pkey" PRIMARY KEY ("fieldCode")
);
