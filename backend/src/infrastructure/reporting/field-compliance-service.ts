import { canDecideFieldReport } from '../../domain/identity/field-report-permission';
import { AccessDeniedError, NotAuthenticatedError } from '../../domain/shared/domain-error';
import {
  SERVICE_SUBJECT_SOURCES,
  computeFieldCompliance,
  type FieldCompliance,
} from '../../domain/reporting/field-compliance';
import type { AuditSink } from '../../application/authorization/ports/audit-port';
import type { SessionProvider } from '../../application/authorization/ports/session-port';
import type { HumanisRepository } from '../../application/humanis/ports/humanis-repository-port';
import { FieldIntegrationError } from '../../application/reporting/field-report-service';
import type { PrismaClient } from '../persistence/generated/prisma/client';
import type { FieldIntegrationInboxService } from './field-integration-inbox';

export type ComplianceConfig = {
  readonly sourceMap: Readonly<Record<string, readonly string[]>>;
  readonly startMonth: string | null;
  readonly reminderStartDay: number;
};

/**
 * Kepatuhan laporan lintas bidang untuk Kepala Sekolah (dashboard Humanis) dan untuk website bidang
 * (lonceng pengingat). Dihitung ulang tiap permintaan dari data tersimpan, jadi selalu mengikuti
 * laporan terbaru tanpa jadwal terpisah.
 */
export class FieldComplianceService {
  private readonly memSettings = new Map<string, boolean>();

  constructor(
    private readonly repository: HumanisRepository,
    private readonly inbox: FieldIntegrationInboxService,
    private readonly sessionProvider: SessionProvider,
    private readonly audit: AuditSink,
    private readonly config: ComplianceConfig,
    private readonly prisma?: PrismaClient,
    private readonly clock: () => Date = () => new Date(),
  ) {}

  private async settings(): Promise<Record<string, boolean>> {
    if (this.prisma) {
      const rows = await this.prisma.fieldReminderSetting.findMany();
      return Object.fromEntries(rows.map((r) => [r.fieldCode, r.enabled]));
    }
    return Object.fromEntries(this.memSettings);
  }

  private async compute(): Promise<FieldCompliance[]> {
    const [fields, periods, snapshots, reminderSettings] = await Promise.all([
      this.repository.listFields(),
      this.repository.listPeriods(),
      this.inbox.listSnapshotsForCompliance(),
      this.settings(),
    ]);
    const activePeriod = periods.find((p) => p.isActive) ?? null;
    const [kpis, submissions] = activePeriod
      ? await Promise.all([this.repository.listKpis(activePeriod.id), this.repository.listSubmissions(activePeriod.id)])
      : [[], []];
    return computeFieldCompliance({
      now: this.clock(),
      fields,
      activePeriod,
      kpis,
      submissions,
      snapshots,
      sourceMap: this.config.sourceMap,
      reminderSettings,
      startMonth: this.config.startMonth,
      reminderStartDay: this.config.reminderStartDay,
    });
  }

  /** Dashboard Kepala Sekolah dan Admin: semua bidang. */
  async overview(sessionToken: string | undefined): Promise<{ readonly generatedAt: string; readonly fields: FieldCompliance[] }> {
    const user = await this.sessionProvider.resolve(sessionToken);
    if (!user) throw new NotAuthenticatedError('Sesi tidak dikenali.');
    if (!canDecideFieldReport(user.roles) && !user.roles.includes('ADMIN_IT')) {
      throw new AccessDeniedError('ACCESS_DENIED', 'Status kepatuhan laporan bidang hanya untuk Kepala Sekolah dan Admin.');
    }
    return { generatedAt: this.clock().toISOString(), fields: await this.compute() };
  }

  /** Website bidang (service+jwt, scope compliance:read): hanya bidang yang dilayani website itu. */
  async forService(authHeader: string | null): Promise<{ readonly generatedAt: string; readonly source: string; readonly fields: FieldCompliance[] }> {
    const claims = this.inbox.verifyServiceToken(authHeader, 'compliance:read');
    const subject = typeof claims.sub === 'string' ? claims.sub : '';
    const source = SERVICE_SUBJECT_SOURCES[subject];
    if (!source) {
      throw new FieldIntegrationError(403, 'ACCESS_DENIED', 'Subjek layanan tidak dikenal untuk kepatuhan laporan.');
    }
    const codes = Object.entries(this.config.sourceMap)
      .filter(([, sources]) => sources.includes(source))
      .map(([code]) => code);
    const fields = (await this.compute()).filter((f) => codes.includes(f.fieldCode));
    return { generatedAt: this.clock().toISOString(), source, fields };
  }

  /** Kepala Sekolah memilih bidang yang menerima pengingat (default semua aktif). */
  async setReminder(sessionToken: string | undefined, raw: unknown): Promise<{ readonly fieldCode: string; readonly enabled: boolean }> {
    const user = await this.sessionProvider.resolve(sessionToken);
    if (!user) throw new NotAuthenticatedError('Sesi tidak dikenali.');
    if (!canDecideFieldReport(user.roles)) {
      throw new AccessDeniedError('ACCESS_DENIED', 'Pengaturan pengingat bidang hanya untuk Kepala Sekolah.');
    }
    const body = raw as { fieldCode?: unknown; enabled?: unknown } | null;
    const fieldCode = typeof body?.fieldCode === 'string' ? body.fieldCode.trim() : '';
    if (!fieldCode || typeof body?.enabled !== 'boolean') {
      throw new FieldIntegrationError(400, 'VALIDATION_ERROR', 'fieldCode dan enabled wajib diisi.');
    }
    const fields = await this.repository.listFields();
    if (!fields.some((f) => f.code === fieldCode)) {
      throw new FieldIntegrationError(404, 'NOT_FOUND', 'Bidang tidak ditemukan.');
    }
    const enabled = body.enabled;
    if (this.prisma) {
      await this.prisma.fieldReminderSetting.upsert({
        where: { fieldCode },
        create: { fieldCode, enabled, updatedBy: user.id },
        update: { enabled, updatedBy: user.id },
      });
    } else {
      this.memSettings.set(fieldCode, enabled);
    }
    await this.audit.record({
      actorUserId: user.id,
      actorLabel: user.displayName,
      action: enabled ? 'compliance.reminder_enabled' : 'compliance.reminder_disabled',
      targetType: 'humanis_field',
      targetId: fieldCode,
    });
    return { fieldCode, enabled };
  }
}

export function parseFieldSourceMap(raw: string | undefined, fallback: Readonly<Record<string, readonly string[]>>) {
  if (!raw?.trim()) return fallback;
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return fallback;
    const out: Record<string, string[]> = {};
    for (const [code, list] of Object.entries(parsed as Record<string, unknown>)) {
      if (Array.isArray(list) && list.every((x) => typeof x === 'string')) out[code] = list as string[];
    }
    return out;
  } catch {
    return fallback;
  }
}
