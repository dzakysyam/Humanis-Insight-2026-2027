/**
 * Kepatuhan laporan per bidang: apa yang BELUM dilaporkan ke Humanis, dihitung dari data nyata saja
 * (KPI periode aktif, pengiriman KPI, dan snapshot laporan dari website bidang). Tidak ada data contoh.
 *
 * Aturan:
 * - KPI periode aktif tanpa pengiriman sama sekali  -> BELUM ("KPI <judul> belum dilaporkan").
 * - Pengiriman KPI terakhir berstatus PERLU_REVISI  -> REVISI, membawa catatan Kepala Sekolah.
 * - Website bidang yang terhubung (sourceSystem) wajib mengirim laporan bulanan:
 *   bulan lalu belum ada snapshot  -> TERLAMBAT (hanya untuk bulan >= startMonth),
 *   bulan berjalan belum ada snapshot dan tanggal >= reminderStartDay -> BELUM, dengan batas akhir bulan.
 * - Keputusan terakhir pada snapshot terbaru PERLU_REVISI -> REVISI, membawa catatan Kepala Sekolah.
 */

export type ComplianceSeverity = 'TERLAMBAT' | 'REVISI' | 'BELUM';
export type ComplianceStatus = 'LENGKAP' | ComplianceSeverity;

export type ComplianceItem = {
  readonly kind: 'KPI_BELUM' | 'KPI_REVISI' | 'LAPORAN_BULANAN_TERLAMBAT' | 'LAPORAN_BULANAN_BELUM' | 'LAPORAN_REVISI';
  readonly severity: ComplianceSeverity;
  readonly title: string;
  readonly detail: string;
  readonly feedback: string | null;
  readonly sourceSystem: string | null;
  /** Nama asal yang ditampilkan di notifikasi, mis. "SENTRA Tata Usaha" atau "Humanis Insight". */
  readonly sourceLabel: string;
  readonly dueAt: string | null;
};

export type FieldFeedback = {
  readonly from: 'KPI' | 'LAPORAN';
  readonly title: string;
  readonly status: string;
  readonly note: string;
  readonly at: string;
};

export type FieldCompliance = {
  readonly fieldCode: string;
  readonly fieldName: string;
  readonly sourceSystems: readonly string[];
  readonly status: ComplianceStatus;
  readonly items: readonly ComplianceItem[];
  readonly feedback: readonly FieldFeedback[];
  readonly lastReportAt: string | null;
  readonly reminderEnabled: boolean;
};

export type ComplianceInput = {
  readonly now: Date;
  readonly fields: readonly { readonly id: string; readonly code: string; readonly name: string }[];
  readonly activePeriod: { readonly id: string; readonly label: string } | null;
  readonly kpis: readonly { readonly id: string; readonly fieldId: string; readonly periodId: string; readonly title: string; readonly picDisplayName: string }[];
  readonly submissions: readonly {
    readonly kpiId: string;
    readonly periodId: string;
    readonly status: string;
    readonly reviewNote: string | null;
    readonly reviewedAt: string | null;
    readonly submittedAt: string;
  }[];
  readonly snapshots: readonly {
    readonly sourceSystem: string;
    readonly sourceReportId: string;
    readonly period: string;
    readonly version: number;
    readonly status: string;
    readonly receivedAt: string;
    readonly summary: Record<string, unknown>;
    readonly latestDecision: { readonly action: string; readonly feedback: string; readonly confirmedAt: string | null } | null;
  }[];
  /** Kode bidang -> sistem sumber yang wajib mengirim laporan bulanan. */
  readonly sourceMap: Readonly<Record<string, readonly string[]>>;
  /** Kode bidang -> pengingat aktif. Bidang yang tidak tercatat dianggap aktif (default semua). */
  readonly reminderSettings: Readonly<Record<string, boolean>>;
  /** Bulan pertama (YYYY-MM) yang diwajibkan; bulan sebelum ini tidak dihitung terlambat. */
  readonly startMonth: string | null;
  readonly reminderStartDay: number;
};

const MONTHS_ID = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];

const SOURCE_LABELS: Readonly<Record<string, string>> = {
  SENTRA: 'SENTRA Tata Usaha',
  TRACER_STUDY: 'Tracer Study',
  EPOINT: 'E-Point',
  PRESTA: 'Presta',
  RIASEC: 'RIASEC',
  ERAPORT: 'E-Raport',
  SPMB: 'SPMB',
};

export function sourceLabel(source: string): string {
  return SOURCE_LABELS[source] ?? source;
}

/** YYYY-MM menurut zona Asia/Jakarta (sekolah), bukan UTC server. */
export function monthKeyJakarta(date: Date): string {
  const jakarta = new Date(date.getTime() + 7 * 3_600_000);
  return `${jakarta.getUTCFullYear()}-${String(jakarta.getUTCMonth() + 1).padStart(2, '0')}`;
}

function dayJakarta(date: Date): number {
  return new Date(date.getTime() + 7 * 3_600_000).getUTCDate();
}

export function previousMonthKey(key: string): string {
  const [y, m] = key.split('-').map(Number) as [number, number];
  return m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, '0')}`;
}

export function monthLabel(key: string): string {
  const [y, m] = key.split('-').map(Number) as [number, number];
  return `${MONTHS_ID[m - 1] ?? key} ${y}`;
}

/** Akhir bulan 23.59 WIB dalam ISO UTC. */
function endOfMonthJakartaIso(key: string): string {
  const [y, m] = key.split('-').map(Number) as [number, number];
  return new Date(Date.UTC(y, m, 1) - 7 * 3_600_000 - 60_000).toISOString();
}

function lastDayOfMonth(key: string): number {
  const [y, m] = key.split('-').map(Number) as [number, number];
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}

const SEVERITY_ORDER: readonly ComplianceSeverity[] = ['TERLAMBAT', 'REVISI', 'BELUM'];

export function computeFieldCompliance(input: ComplianceInput): FieldCompliance[] {
  const currentMonth = monthKeyJakarta(input.now);
  const lastMonth = previousMonthKey(currentMonth);
  const today = dayJakarta(input.now);

  return input.fields.map((field) => {
    const items: ComplianceItem[] = [];
    const feedback: FieldFeedback[] = [];
    const sources = [...new Set(input.sourceMap[field.code] ?? [])];

    // KPI periode aktif
    if (input.activePeriod) {
      const kpis = input.kpis.filter((k) => k.fieldId === field.id && k.periodId === input.activePeriod!.id);
      for (const kpi of kpis) {
        const subs = input.submissions
          .filter((s) => s.kpiId === kpi.id && s.periodId === input.activePeriod!.id)
          .sort((a, b) => b.submittedAt.localeCompare(a.submittedAt));
        const latest = subs[0];
        if (!latest) {
          items.push({
            kind: 'KPI_BELUM',
            severity: 'BELUM',
            title: `KPI ${kpi.title} belum dilaporkan`,
            detail: `${input.activePeriod.label} · PIC ${kpi.picDisplayName}`,
            feedback: null,
            sourceSystem: null,
            sourceLabel: 'Humanis Insight',
            dueAt: null,
          });
          continue;
        }
        if (latest.reviewNote && latest.reviewedAt) {
          feedback.push({ from: 'KPI', title: kpi.title, status: latest.status, note: latest.reviewNote, at: latest.reviewedAt });
        }
        if (latest.status === 'PERLU_REVISI') {
          items.push({
            kind: 'KPI_REVISI',
            severity: 'REVISI',
            title: `KPI ${kpi.title} perlu revisi`,
            detail: input.activePeriod.label,
            feedback: latest.reviewNote,
            sourceSystem: null,
            sourceLabel: 'Humanis Insight',
            dueAt: null,
          });
        }
      }
    }

    // Laporan bulanan dari website bidang
    let lastReportAt: string | null = null;
    for (const source of sources) {
      const own = input.snapshots.filter((s) => s.sourceSystem === source);
      for (const snap of own) {
        if (!lastReportAt || snap.receivedAt > lastReportAt) lastReportAt = snap.receivedAt;
      }
      const has = (month: string) => own.some((s) => s.period === month);
      const label = sourceLabel(source);

      if (!has(lastMonth) && (!input.startMonth || lastMonth >= input.startMonth)) {
        items.push({
          kind: 'LAPORAN_BULANAN_TERLAMBAT',
          severity: 'TERLAMBAT',
          title: `Laporan ${monthLabel(lastMonth)} belum dikirim`,
          detail: `Lewat batas ${lastDayOfMonth(lastMonth)} ${monthLabel(lastMonth)}`,
          feedback: null,
          sourceSystem: source,
          sourceLabel: label,
          dueAt: endOfMonthJakartaIso(lastMonth),
        });
      }
      if (!has(currentMonth) && today >= input.reminderStartDay && (!input.startMonth || currentMonth >= input.startMonth)) {
        items.push({
          kind: 'LAPORAN_BULANAN_BELUM',
          severity: 'BELUM',
          title: `Laporan ${monthLabel(currentMonth)} belum dikirim`,
          detail: `Batas ${lastDayOfMonth(currentMonth)} ${monthLabel(currentMonth)}, 23.59 WIB`,
          feedback: null,
          sourceSystem: source,
          sourceLabel: label,
          dueAt: endOfMonthJakartaIso(currentMonth),
        });
      }

      // Revisi: per laporan sumber, lihat versi terbaru saja
      const latestByReport = new Map<string, (typeof own)[number]>();
      for (const snap of own) {
        const prev = latestByReport.get(snap.sourceReportId);
        if (!prev || snap.version > prev.version) latestByReport.set(snap.sourceReportId, snap);
      }
      for (const snap of latestByReport.values()) {
        const decision = snap.latestDecision;
        if (!decision) continue;
        const reportTitle = typeof snap.summary.title === 'string' && snap.summary.title.trim()
          ? snap.summary.title.trim()
          : `Laporan ${monthLabel(/^\d{4}-\d{2}$/.test(snap.period) ? snap.period : currentMonth)}`;
        if (decision.feedback.trim()) {
          feedback.push({
            from: 'LAPORAN',
            title: `${reportTitle} (${label}, versi ${snap.version})`,
            status: decision.action,
            note: decision.feedback.trim(),
            at: decision.confirmedAt ?? snap.receivedAt,
          });
        }
        if (decision.action === 'PERLU_REVISI') {
          items.push({
            kind: 'LAPORAN_REVISI',
            severity: 'REVISI',
            title: `${reportTitle} perlu revisi`,
            detail: `Versi ${snap.version}`,
            feedback: decision.feedback.trim() || null,
            sourceSystem: source,
            sourceLabel: label,
            dueAt: null,
          });
        }
      }
    }

    items.sort((a, b) => SEVERITY_ORDER.indexOf(a.severity) - SEVERITY_ORDER.indexOf(b.severity));
    feedback.sort((a, b) => b.at.localeCompare(a.at));
    const status: ComplianceStatus = items[0]?.severity ?? 'LENGKAP';

    return {
      fieldCode: field.code,
      fieldName: field.name,
      sourceSystems: sources,
      status,
      items,
      feedback: feedback.slice(0, 10),
      lastReportAt,
      reminderEnabled: input.reminderSettings[field.code] ?? true,
    };
  });
}

/** Pemetaan bawaan bidang -> website bidang yang sudah terhubung. Bisa diganti lewat FIELD_SOURCE_MAP. */
export const DEFAULT_FIELD_SOURCE_MAP: Readonly<Record<string, readonly string[]>> = {
  TU: ['SENTRA'],
  BK: ['TRACER_STUDY', 'RIASEC'],
  KES: ['EPOINT', 'PRESTA'],
};

/** Subjek service JWT tiap website bidang -> sistem sumber yang boleh dibaca. */
export const SERVICE_SUBJECT_SOURCES: Readonly<Record<string, string>> = {
  'sentra-tu': 'SENTRA',
  'tracer-study': 'TRACER_STUDY',
  'epoint-v2': 'EPOINT',
  'presta-v2': 'PRESTA',
  'riasec-app': 'RIASEC',
  'eraport-v2': 'ERAPORT',
};
