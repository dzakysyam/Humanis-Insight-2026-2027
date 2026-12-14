import { NextResponse } from 'next/server';
import { Pool } from 'pg';
import { canAccessModule, MODULE_LABELS, type ModuleKey } from '@humanis/backend';
import { getServices } from '@/lib/server/services';
import { getCurrentUser, getSessionToken } from '@/lib/server/session';

export const dynamic = 'force-dynamic';

export type NotificationItem = {
  readonly id: string;
  readonly actor: string;
  readonly action: string;
  readonly target: string;
  readonly note: string | null;
  readonly timestamp: string;
  readonly href: string;
  readonly tone: 'info' | 'warning' | 'success';
};

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: { message: 'Sesi tidak ditemukan.' } }, { status: 401 });
  }

  const token = await getSessionToken();
  const services = getServices();
  const isExecutive = user.roles.includes('KEPALA_SEKOLAH') || user.roles.includes('ADMIN');

  const [overview, snapshots] = await Promise.all([
    user.roles.includes('SISWA')
      ? Promise.resolve(null)
      : services.humanisService.getOverview(token).catch(() => null),
    isExecutive
      ? services.fieldIntegrationInbox.listSnapshots(token).catch(() => [])
      : Promise.resolve([]),
  ]);

  const items: NotificationItem[] = [];

  if (isExecutive) {
    // 1. Laporan bidang masuk yang menunggu tinjauan & feedback Kepala Sekolah
    for (const snap of snapshots) {
      if (snap.status === 'DIAJUKAN') {
        items.push({
          id: `field-pending-${snap.id}`,
          actor: snap.sourceSystem,
          action: 'mengirim laporan bidang untuk ditinjau pada periode',
          target: `${snap.period} (Versi ${snap.version})`,
          note: 'Klik untuk meninjau & mengirim feedback ke bidang terkait.',
          timestamp: snap.receivedAt,
          href: '/laporan',
          tone: 'warning',
        });
      } else if (snap.latestDecision) {
        items.push({
          id: `field-decided-${snap.id}-${snap.latestDecision.decisionId}`,
          actor: 'Keputusan Pimpinan',
          action:
            snap.latestDecision.action === 'DISETUJUI'
              ? 'menyetujui laporan'
              : 'mengirim catatan revisi untuk laporan',
          target: `${snap.sourceSystem} (${snap.period})`,
          note: snap.latestDecision.feedback || null,
          timestamp: snap.latestDecision.confirmedAt ?? snap.receivedAt,
          href: '/laporan',
          tone: snap.latestDecision.action === 'DISETUJUI' ? 'success' : 'info',
        });
      }
    }

    // 2. Pengajuan KPI Humanis yang menunggu validasi Kepala Sekolah
    if (overview) {
      const kpiMap = new Map(overview.kpis.map((k) => [k.id, k]));
      for (const sub of overview.submissions) {
        if (sub.status === 'MENUNGGU_VALIDASI') {
          const kpi = kpiMap.get(sub.kpiId);
          items.push({
            id: `kpi-pending-${sub.id}`,
            actor: kpi?.picDisplayName ?? 'PIC Bidang',
            action: 'mengirim laporan capaian KPI',
            target: kpi?.title ?? 'Indikator KPI',
            note: 'Menunggu persetujuan & feedback Kepala Sekolah.',
            timestamp: sub.submittedAt,
            href: '/humanis/persetujuan',
            tone: 'warning',
          });
        }
      }
    }
  } else if (overview) {
    // Untuk Guru / BK / Tata Usaha: tampilkan feedback & keputusan Kepala Sekolah pada laporan KPI mereka
    const kpiMap = new Map(overview.kpis.map((k) => [k.id, k.title]));
    for (const sub of overview.submissions) {
      if (sub.status === 'DISETUJUI' || sub.status === 'PERLU_REVISI') {
        items.push({
          id: `kpi-feedback-${sub.id}-${sub.status}`,
          actor: 'Kepala Sekolah',
          action:
            sub.status === 'DISETUJUI'
              ? 'menyetujui laporan KPI'
              : 'memberikan catatan revisi pada KPI',
          target: kpiMap.get(sub.kpiId) ?? 'Indikator KPI',
          note: sub.reviewNote || null,
          timestamp: sub.reviewedAt ?? sub.submittedAt,
          href: '/modul/humanis',
          tone: sub.status === 'DISETUJUI' ? 'success' : 'warning',
        });
      }
    }
  }

  items.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());

  // 3. Tambahkan feedback lintas bidang terbaru yang relevan dengan role pengguna
  const dbUrl = process.env.DIRECT_URL || process.env.DATABASE_URL;
  if (dbUrl && !user.roles.includes('SISWA')) {
    const p = new Pool({ connectionString: dbUrl, max: 2 });
    try {
      const fb = await p.query<{
        id: string;
        module_key: ModuleKey;
        author_name: string;
        category: string;
        message: string;
        created_at: Date;
      }>(`SELECT * FROM humanis.field_feedback ORDER BY created_at DESC LIMIT 12`);
      for (const row of fb.rows) {
        if (!user.roles.some((r) => canAccessModule(r, row.module_key))) continue;
        const modLabel = MODULE_LABELS[row.module_key] ?? row.module_key;
        items.push({
          id: `fb-${row.id}`,
          actor: row.author_name,
          action:
            row.category === 'REVISI'
              ? 'mengirim catatan revisi untuk bidang'
              : row.category === 'APRESIASI'
                ? 'memberi apresiasi untuk bidang'
                : row.category === 'BALASAN'
                  ? 'membalas feedback pada bidang'
                  : 'mengirim arahan ke bidang',
          target: modLabel,
          note: row.message,
          timestamp: row.created_at.toISOString(),
          href: `/modul/${row.module_key.toLowerCase()}`,
          tone: row.category === 'REVISI' ? 'warning' : row.category === 'APRESIASI' ? 'success' : 'info',
        });
      }
    } catch {
      // Tabel feedback mungkin belum dibuat bila belum ada feedback pertama.
    } finally {
      await p.end().catch(() => undefined);
    }
  }

  items.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());

  return NextResponse.json({
    data: {
      items: items.slice(0, 15),
    },
  });
}
