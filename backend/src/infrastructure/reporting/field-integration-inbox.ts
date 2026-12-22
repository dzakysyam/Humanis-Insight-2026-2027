import { createHash, randomUUID } from 'node:crypto';
import { z } from 'zod';
import { canDecideFieldReport } from '../../domain/identity/field-report-permission';
import { AccessDeniedError, NotAuthenticatedError } from '../../domain/shared/domain-error';
import type { AuditSink } from '../../application/authorization/ports/audit-port';
import type { SessionProvider } from '../../application/authorization/ports/session-port';
import { FieldIntegrationError } from '../../application/reporting/field-report-service';
import type { PrismaClient } from '../persistence/generated/prisma/client';
import { signRs256Jwt, verifyRs256Jwt, type RsaSigningMaterial } from '../oidc/rsa-keypair';
import { SERVICE_SUBJECT_SOURCES } from '../../domain/reporting/field-compliance';

export const ALLOWED_FIELD_SOURCES = [
  'SENTRA',
  'TRACER_STUDY',
  'EPOINT',
  'PRESTA',
  'RIASEC',
  'ERAPORT',
  'SPMB',
  'TU_SIMULASI',
] as const;

export const InboundFieldReportSchema = z
  .object({
    sourceSystem: z.enum(ALLOWED_FIELD_SOURCES),
    reportId: z.string().min(1).max(100),
    period: z.string().min(1).max(64).default('current'),
    version: z.number().int().positive(),
    previousVersion: z.number().int().positive().nullable().optional(),
    status: z.enum(['DIAJUKAN', 'SUBMITTED']).default('DIAJUKAN'),
    summary: z.record(z.string(), z.unknown()),
    sourceUpdatedAt: z.string().datetime({ offset: true }).optional(),
  })
  .strict();

export const HeadmasterDecisionSchema = z
  .object({
    decisionId: z.string().uuid(),
    sourceSystem: z.enum(ALLOWED_FIELD_SOURCES),
    reportId: z.string().min(1).max(100),
    expectedVersion: z.number().int().positive(),
    action: z.enum(['DISETUJUI', 'PERLU_REVISI']),
    feedback: z.string().max(2000).default(''),
  })
  .strict()
  .superRefine((val, ctx) => {
    if (val.action === 'PERLU_REVISI' && val.feedback.trim().length < 3) {
      ctx.addIssue({
        code: 'custom',
        path: ['feedback'],
        message: 'Catatan revisi minimal 3 karakter wajib diisi.',
      });
    }
  });

export type StoredSnapshot = {
  readonly id: string;
  readonly sourceSystem: string;
  readonly sourceReportId: string;
  readonly period: string;
  readonly version: number;
  readonly previousVersion: number | null;
  readonly status: string;
  readonly summary: Record<string, unknown>;
  readonly payloadHash: string;
  readonly idempotencyKey: string | null;
  readonly sourceUpdatedAt: string;
  readonly receivedAt: string;
  readonly latestDecision: {
    readonly decisionId: string;
    readonly action: string;
    readonly feedback: string;
    readonly syncState: string;
    readonly attempts: number;
    readonly lastError: string | null;
    readonly confirmedAt: string | null;
  } | null;
};

function canonicalHash(value: unknown): string {
  return createHash('sha256').update(JSON.stringify(value)).digest('hex');
}

export type FieldCallbackTargets = Readonly<Record<string, string | undefined>>;

/**
 * Layanan inbox laporan lintas bidang berbasis PostgreSQL (dengan fallback in-memory
 * hanya untuk unit test tanpa DATABASE_URL).
 *
 * - Autentikasi service-to-service menggunakan RS256 `service+jwt` tersendiri (tanpa admin token).
 * - Keputusan Kepala Sekolah dicatat sebagai intent `PENDING` terlebih dahulu,
 *   lalu dikirim ke aplikasi sumber dengan bounded retry + exponential backoff + jitter.
 * - Status hanya berubah menjadi `CONFIRMED` setelah aplikasi sumber mengonfirmasi receipt.
 */
export class FieldIntegrationInboxService {
  private readonly memSnapshots = new Map<string, StoredSnapshot>();
  private readonly memDecisions = new Map<
    string,
    {
      decisionId: string;
      snapshotKey: string;
      intentHash: string;
      action: 'DISETUJUI' | 'PERLU_REVISI';
      feedback: string;
      syncState: 'PENDING' | 'CONFIRMED' | 'FAILED' | 'NEEDS_RECONCILIATION';
      attempts: number;
      lastError: string | null;
      confirmedAt: string | null;
    }
  >();

  constructor(
    private readonly issuer: string,
    private readonly serviceAudience: string,
    private readonly keys: RsaSigningMaterial | null,
    private readonly sessionProvider: SessionProvider,
    private readonly audit: AuditSink,
    private readonly callbackTargets: FieldCallbackTargets,
    private readonly prisma?: PrismaClient,
    private readonly fetcher: typeof fetch = fetch,
  ) {}

  private requireKeys(): RsaSigningMaterial {
    if (!this.keys) {
      throw new FieldIntegrationError(
        503,
        'SERVICE_UNAVAILABLE',
        'Kunci penandatanganan layanan (OIDC_PRIVATE_KEY_PEM) belum dikonfigurasi.',
      );
    }
    return this.keys;
  }

  verifyServiceToken(authHeader: string | null, requiredScope: string): Record<string, unknown> {
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new FieldIntegrationError(401, 'NOT_AUTHENTICATED', 'Token layanan Bearer diperlukan.');
    }
    const keys = this.requireKeys();
    const token = authHeader.slice(7).trim();
    const verified = verifyRs256Jwt(token, keys.publicKey, {
      issuer: this.issuer.replace(/\/$/, ''),
      audience: this.serviceAudience,
      typ: 'service+jwt',
    });
    if (!verified) {
      throw new FieldIntegrationError(401, 'NOT_AUTHENTICATED', 'Token layanan tidak valid atau kedaluwarsa.');
    }
    const scopeStr = typeof verified.payload.scope === 'string' ? verified.payload.scope : '';
    const scopes = scopeStr.split(/\s+/).filter(Boolean);
    if (!scopes.includes(requiredScope)) {
      throw new FieldIntegrationError(403, 'ACCESS_DENIED', 'Scope layanan tidak mencukupi.');
    }
    return verified.payload;
  }

  mintServiceToken(subject: string, audience: string, scope: string, ttlSeconds = 120): string {
    const keys = this.requireKeys();
    const now = Math.floor(Date.now() / 1000);
    return signRs256Jwt(
      {
        iss: this.issuer.replace(/\/$/, ''),
        sub: subject,
        aud: audience,
        scope,
        jti: randomUUID(),
        iat: now,
        exp: now + ttlSeconds,
      },
      keys,
      'service+jwt',
    );
  }

  async ingestReport(
    raw: unknown,
    authHeader: string | null,
    idempotencyKey: string | null,
  ): Promise<{ acceptedVersion: number; snapshot: StoredSnapshot }> {
    const claims = this.verifyServiceToken(authHeader, 'reports:submit');
    const parsed = InboundFieldReportSchema.safeParse(raw);
    if (!parsed.success) {
      throw new FieldIntegrationError(400, 'VALIDATION_ERROR', 'Payload laporan bidang tidak valid.');
    }

    const input = parsed.data;
    // Subjek layanan yang dikenal hanya boleh mengirim laporan atas nama sistemnya sendiri
    // (mis. presta-v2 tidak boleh mengirim sebagai SENTRA).
    const subjek = typeof claims.sub === 'string' ? claims.sub : '';
    const sumberSah = SERVICE_SUBJECT_SOURCES[subjek];
    if (sumberSah && sumberSah !== input.sourceSystem) {
      throw new FieldIntegrationError(403, 'ACCESS_DENIED', 'Subjek layanan tidak boleh mengirim laporan untuk sistem lain.');
    }
    const normalizedStatus = 'DIAJUKAN';
    const sourceUpdatedAt = input.sourceUpdatedAt ?? new Date().toISOString();
    const payloadHash = canonicalHash({
      sourceSystem: input.sourceSystem,
      reportId: input.reportId,
      period: input.period,
      version: input.version,
      summary: input.summary,
    });

    if (this.prisma) {
      const existingSameVersion = await this.prisma.fieldReportSnapshot.findUnique({
        where: {
          sourceSystem_sourceReportId_version: {
            sourceSystem: input.sourceSystem,
            sourceReportId: input.reportId,
            version: input.version,
          },
        },
        include: { decisions: { orderBy: { createdAt: 'desc' }, take: 1 } },
      });

      if (existingSameVersion) {
        if (existingSameVersion.payloadHash === payloadHash) {
          return {
            acceptedVersion: existingSameVersion.version,
            snapshot: mapPrismaSnapshot(existingSameVersion),
          };
        }
        throw new FieldIntegrationError(
          409,
          'CONFLICT',
          'Versi laporan sudah ada dengan isi berbeda.',
        );
      }

      const latest = await this.prisma.fieldReportSnapshot.findFirst({
        where: { sourceSystem: input.sourceSystem, sourceReportId: input.reportId },
        orderBy: { version: 'desc' },
      });

      if (latest && input.version <= latest.version) {
        throw new FieldIntegrationError(409, 'CONFLICT', 'Versi laporan lebih lama dari versi tercatat.');
      }

      const created = await this.prisma.fieldReportSnapshot.create({
        data: {
          sourceSystem: input.sourceSystem,
          sourceReportId: input.reportId,
          period: input.period,
          version: input.version,
          previousVersion: input.previousVersion ?? (latest ? latest.version : null),
          status: normalizedStatus,
          summary: input.summary as object,
          payloadHash,
          idempotencyKey,
          sourceUpdatedAt: new Date(sourceUpdatedAt),
        },
        include: { decisions: { orderBy: { createdAt: 'desc' }, take: 1 } },
      });

      await this.audit.record({
        actorUserId: null,
        actorLabel: `service:${String(claims.sub ?? input.sourceSystem)}`,
        action: 'integration.report_received',
        targetType: 'field_report_snapshot',
        targetId: `${input.sourceSystem}:${input.reportId}:v${input.version}`,
        requestId: idempotencyKey,
      });

      return { acceptedVersion: created.version, snapshot: mapPrismaSnapshot(created) };
    }

    // Fallback in-memory untuk unit test tanpa DATABASE_URL
    const key = `${input.sourceSystem}:${input.reportId}:${input.version}`;
    const existing = this.memSnapshots.get(key);
    if (existing) {
      if (existing.payloadHash === payloadHash) {
        return { acceptedVersion: existing.version, snapshot: existing };
      }
      throw new FieldIntegrationError(409, 'CONFLICT', 'Versi laporan sudah ada dengan isi berbeda.');
    }

    const snapshot: StoredSnapshot = {
      id: randomUUID(),
      sourceSystem: input.sourceSystem,
      sourceReportId: input.reportId,
      period: input.period,
      version: input.version,
      previousVersion: input.previousVersion ?? null,
      status: normalizedStatus,
      summary: input.summary,
      payloadHash,
      idempotencyKey,
      sourceUpdatedAt,
      receivedAt: new Date().toISOString(),
      latestDecision: null,
    };
    this.memSnapshots.set(key, snapshot);
    return { acceptedVersion: snapshot.version, snapshot };
  }

  /** Snapshot terbaru tanpa cek sesi; HANYA untuk perhitungan kepatuhan di dalam server. */
  async listSnapshotsForCompliance(): Promise<readonly StoredSnapshot[]> {
    if (this.prisma) {
      const rows = await this.prisma.fieldReportSnapshot.findMany({
        orderBy: [{ receivedAt: 'desc' }, { version: 'desc' }],
        take: 1000,
        include: { decisions: { orderBy: { createdAt: 'desc' }, take: 1 } },
      });
      return rows.map(mapPrismaSnapshot);
    }
    return [...this.memSnapshots.values()];
  }

  async listSnapshots(sessionToken: string | undefined): Promise<readonly StoredSnapshot[]> {
    const user = await this.sessionProvider.resolve(sessionToken);
    if (!user) throw new NotAuthenticatedError('Sesi tidak dikenali.');
    if (!canDecideFieldReport(user.roles) && !user.roles.includes('ADMIN_IT')) {
      throw new AccessDeniedError('ACCESS_DENIED', 'Akses inbox laporan bidang ditolak.');
    }

    if (this.prisma) {
      const rows = await this.prisma.fieldReportSnapshot.findMany({
        orderBy: [{ receivedAt: 'desc' }, { version: 'desc' }],
        take: 100,
        include: { decisions: { orderBy: { createdAt: 'desc' }, take: 1 } },
      });
      return rows.map(mapPrismaSnapshot);
    }

    return [...this.memSnapshots.values()];
  }

  async submitHeadmasterDecision(
    sessionToken: string | undefined,
    rawInput: unknown,
  ): Promise<{
    readonly snapshot: StoredSnapshot;
    readonly decision: {
      readonly decisionId: string;
      readonly syncState: string;
      readonly attempts: number;
      readonly lastError: string | null;
      readonly confirmedAt: string | null;
    };
  }> {
    const user = await this.sessionProvider.resolve(sessionToken);
    if (!user) throw new NotAuthenticatedError('Sesi tidak dikenali.');
    if (!canDecideFieldReport(user.roles)) {
      throw new AccessDeniedError(
        'ACCESS_DENIED',
        'Keputusan laporan lintas bidang hanya untuk Kepala Sekolah.',
      );
    }

    const parsed = HeadmasterDecisionSchema.safeParse(rawInput);
    if (!parsed.success) {
      throw new FieldIntegrationError(400, 'VALIDATION_ERROR', 'Permintaan keputusan tidak valid.');
    }
    const input = parsed.data;
    const intentHash = canonicalHash({
      sourceSystem: input.sourceSystem,
      reportId: input.reportId,
      expectedVersion: input.expectedVersion,
      action: input.action,
      feedback: input.feedback,
    });

    if (this.prisma) {
      const existingDecision = await this.prisma.fieldReportDecision.findUnique({
        where: { decisionId: input.decisionId },
        include: { snapshot: { include: { decisions: { orderBy: { createdAt: 'desc' }, take: 1 } } } },
      });

      if (existingDecision) {
        const existingHash = canonicalHash({
          sourceSystem: existingDecision.sourceSystem,
          reportId: existingDecision.sourceReportId,
          expectedVersion: existingDecision.expectedVersion,
          action: existingDecision.action,
          feedback: existingDecision.feedback,
        });
        if (existingHash !== intentHash) {
          throw new FieldIntegrationError(409, 'CONFLICT', 'ID keputusan sudah digunakan untuk payload lain.');
        }
        if (existingDecision.syncState === 'CONFIRMED') {
          return {
            snapshot: mapPrismaSnapshot(existingDecision.snapshot),
            decision: {
              decisionId: existingDecision.decisionId,
              syncState: existingDecision.syncState,
              attempts: existingDecision.attempts,
              lastError: existingDecision.lastError,
              confirmedAt: existingDecision.confirmedAt?.toISOString() ?? null,
            },
          };
        }
        return this.deliverAndFinalizeDecision(existingDecision.id, existingDecision.snapshotId, input, user.id, user.displayName);
      }

      const snapshot = await this.prisma.fieldReportSnapshot.findUnique({
        where: {
          sourceSystem_sourceReportId_version: {
            sourceSystem: input.sourceSystem,
            sourceReportId: input.reportId,
            version: input.expectedVersion,
          },
        },
      });
      if (!snapshot || snapshot.status !== 'DIAJUKAN') {
        throw new FieldIntegrationError(409, 'CONFLICT', 'Snapshot laporan tidak tersedia untuk keputusan pada versi ini.');
      }

      const decisionRow = await this.prisma.fieldReportDecision.create({
        data: {
          decisionId: input.decisionId,
          snapshotId: snapshot.id,
          sourceSystem: input.sourceSystem,
          sourceReportId: input.reportId,
          expectedVersion: input.expectedVersion,
          action: input.action,
          feedback: input.feedback,
          actorUserId: user.id,
          syncState: 'PENDING',
          attempts: 0,
        },
      });

      return this.deliverAndFinalizeDecision(decisionRow.id, snapshot.id, input, user.id, user.displayName);
    }

    // Fallback in-memory untuk unit test (menjalankan state machine dan callback yang sama)
    const key = `${input.sourceSystem}:${input.reportId}:${input.expectedVersion}`;
    const snap = this.memSnapshots.get(key);
    const prior = this.memDecisions.get(input.decisionId);
    if (prior) {
      if (prior.intentHash !== intentHash) {
        throw new FieldIntegrationError(409, 'CONFLICT', 'ID keputusan sudah digunakan untuk payload lain.');
      }
      if (prior.syncState === 'CONFIRMED' && snap) {
        return {
          snapshot: snap,
          decision: {
            decisionId: prior.decisionId,
            syncState: prior.syncState,
            attempts: prior.attempts,
            lastError: prior.lastError,
            confirmedAt: prior.confirmedAt,
          },
        };
      }
    }

    if (!snap || snap.status !== 'DIAJUKAN') {
      throw new FieldIntegrationError(409, 'CONFLICT', 'Snapshot laporan tidak tersedia.');
    }

    const delivery = await this.executeCallback(input, user.id);
    const updatedSnap: StoredSnapshot = {
      ...snap,
      status: delivery.syncState === 'CONFIRMED' ? input.action : 'DIAJUKAN',
      latestDecision: {
        decisionId: input.decisionId,
        action: input.action,
        feedback: input.feedback,
        syncState: delivery.syncState,
        attempts: delivery.attempts,
        lastError: delivery.lastError,
        confirmedAt: delivery.confirmedAt,
      },
    };
    this.memSnapshots.set(key, updatedSnap);
    this.memDecisions.set(input.decisionId, {
      decisionId: input.decisionId,
      snapshotKey: key,
      intentHash,
      action: input.action,
      feedback: input.feedback,
      syncState: delivery.syncState,
      attempts: delivery.attempts,
      lastError: delivery.lastError,
      confirmedAt: delivery.confirmedAt,
    });

    if (delivery.syncState === 'CONFIRMED') {
      await this.audit.record({
        actorUserId: user.id,
        actorLabel: user.displayName,
        action: 'integration.decision_confirmed',
        targetType: 'field_report_decision',
        targetId: input.decisionId,
        requestId: input.decisionId,
      });
    }

    return {
      snapshot: updatedSnap,
      decision: {
        decisionId: input.decisionId,
        syncState: delivery.syncState,
        attempts: delivery.attempts,
        lastError: delivery.lastError,
        confirmedAt: delivery.confirmedAt,
      },
    };
  }

  private async executeCallback(
    input: z.infer<typeof HeadmasterDecisionSchema>,
    actorId: string,
  ): Promise<{
    readonly syncState: 'CONFIRMED' | 'FAILED' | 'NEEDS_RECONCILIATION';
    readonly attempts: number;
    readonly lastError: string | null;
    readonly receiptVersion: number | null;
    readonly confirmedAt: string | null;
  }> {
    const callbackUrl = this.callbackTargets[input.sourceSystem];
    if (!callbackUrl) {
      return {
        syncState: 'FAILED',
        attempts: 1,
        lastError: `Endpoint callback untuk ${input.sourceSystem} belum dikonfigurasi.`,
        receiptVersion: null,
        confirmedAt: null,
      };
    }

    const token = this.mintServiceToken(actorId, this.serviceAudience, 'tu:review:write', 120);
    const body = {
      id: input.decisionId,
      reportId: input.reportId,
      version: input.expectedVersion,
      action: input.action === 'DISETUJUI' ? 'approve' : 'revision',
      feedback: input.feedback,
      actor: actorId,
    };

    const maxAttempts = 3;
    let lastError: string | null = null;
    let attempts = 0;

    for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
      attempts = attempt;
      try {
        const response = await this.fetcher(callbackUrl, {
          method: 'POST',
          redirect: 'error',
          headers: {
            'content-type': 'application/json',
            authorization: `Bearer ${token}`,
            'idempotency-key': input.decisionId,
          },
          body: JSON.stringify(body),
          signal: AbortSignal.timeout(5000),
        });

        if (response.ok) {
          const receipt = (await response.json().catch(() => null)) as {
            status?: string;
            version?: number;
          } | null;
          const expectedStatus = input.action === 'DISETUJUI' ? 'APPROVED' : 'REVISION';
          const statusMatches =
            receipt && (receipt.status === expectedStatus || receipt.status === input.action);

          if (!statusMatches) {
            return {
              syncState: 'NEEDS_RECONCILIATION',
              attempts,
              lastError: 'Receipt aplikasi sumber tidak cocok dengan aksi keputusan.',
              receiptVersion: null,
              confirmedAt: null,
            };
          }

          return {
            syncState: 'CONFIRMED',
            attempts,
            lastError: null,
            receiptVersion: receipt.version ?? input.expectedVersion,
            confirmedAt: new Date().toISOString(),
          };
        }

        if (response.status >= 400 && response.status < 500) {
          lastError = `Aplikasi sumber menolak keputusan (HTTP ${response.status}).`;
          break;
        }
        lastError = `Aplikasi sumber gagal sementara (HTTP ${response.status}).`;
      } catch (err) {
        lastError =
          err instanceof Error ? err.message : 'Timeout/gagal menghubungi aplikasi sumber.';
      }

      if (attempt < maxAttempts) {
        const baseDelay = 50 * Math.pow(2, attempt - 1);
        const jitter = Math.floor(Math.random() * 25);
        await new Promise((resolve) => setTimeout(resolve, baseDelay + jitter));
      }
    }

    return {
      syncState: 'NEEDS_RECONCILIATION',
      attempts,
      lastError: lastError ?? 'Tidak ada konfirmasi dari aplikasi sumber.',
      receiptVersion: null,
      confirmedAt: null,
    };
  }

  private async deliverAndFinalizeDecision(
    decisionRowId: string,
    snapshotId: string,
    input: z.infer<typeof HeadmasterDecisionSchema>,
    actorId: string,
    actorName: string,
  ) {
    const delivery = await this.executeCallback(input, actorId);

    if (delivery.syncState === 'CONFIRMED') {
      const confirmedAt = new Date(delivery.confirmedAt ?? new Date().toISOString());
      await this.prisma!.$transaction([
        this.prisma!.fieldReportDecision.update({
          where: { id: decisionRowId },
          data: {
            syncState: 'CONFIRMED',
            attempts: delivery.attempts,
            lastError: null,
            receiptVersion: delivery.receiptVersion ?? input.expectedVersion,
            confirmedAt,
          },
        }),
        this.prisma!.fieldReportSnapshot.update({
          where: { id: snapshotId },
          data: { status: input.action },
        }),
      ]);

      await this.audit.record({
        actorUserId: actorId,
        actorLabel: actorName,
        action: 'integration.decision_confirmed',
        targetType: 'field_report_decision',
        targetId: input.decisionId,
        requestId: input.decisionId,
      });

      const snap = await this.prisma!.fieldReportSnapshot.findUniqueOrThrow({
        where: { id: snapshotId },
        include: { decisions: { orderBy: { createdAt: 'desc' }, take: 1 } },
      });
      return {
        snapshot: mapPrismaSnapshot(snap),
        decision: {
          decisionId: input.decisionId,
          syncState: 'CONFIRMED',
          attempts: delivery.attempts,
          lastError: null,
          confirmedAt: confirmedAt.toISOString(),
        },
      };
    }

    // Status snapshot tetap DIAJUKAN sampai sumber mengonfirmasi
    const failed = await this.prisma!.fieldReportDecision.update({
      where: { id: decisionRowId },
      data: {
        syncState: delivery.syncState,
        attempts: delivery.attempts,
        lastError: delivery.lastError,
      },
    });
    const snap = await this.prisma!.fieldReportSnapshot.findUniqueOrThrow({
      where: { id: snapshotId },
      include: { decisions: { orderBy: { createdAt: 'desc' }, take: 1 } },
    });
    return {
      snapshot: mapPrismaSnapshot(snap),
      decision: {
        decisionId: failed.decisionId,
        syncState: failed.syncState,
        attempts: failed.attempts,
        lastError: failed.lastError,
        confirmedAt: null,
      },
    };
  }
}

function mapPrismaSnapshot(row: {
  id: string;
  sourceSystem: string;
  sourceReportId: string;
  period: string;
  version: number;
  previousVersion: number | null;
  status: string;
  summary: unknown;
  payloadHash: string;
  idempotencyKey: string | null;
  sourceUpdatedAt: Date;
  receivedAt: Date;
  decisions?: {
    decisionId: string;
    action: string;
    feedback: string;
    syncState: string;
    attempts: number;
    lastError: string | null;
    confirmedAt: Date | null;
  }[];
}): StoredSnapshot {
  const latest = row.decisions?.[0] ?? null;
  return {
    id: row.id,
    sourceSystem: row.sourceSystem,
    sourceReportId: row.sourceReportId,
    period: row.period,
    version: row.version,
    previousVersion: row.previousVersion,
    status: row.status,
    summary:
      row.summary && typeof row.summary === 'object' && !Array.isArray(row.summary)
        ? (row.summary as Record<string, unknown>)
        : {},
    payloadHash: row.payloadHash,
    idempotencyKey: row.idempotencyKey,
    sourceUpdatedAt: row.sourceUpdatedAt.toISOString(),
    receivedAt: row.receivedAt.toISOString(),
    latestDecision: latest
      ? {
          decisionId: latest.decisionId,
          action: latest.action,
          feedback: latest.feedback,
          syncState: latest.syncState,
          attempts: latest.attempts,
          lastError: latest.lastError,
          confirmedAt: latest.confirmedAt ? latest.confirmedAt.toISOString() : null,
        }
      : null,
  };
}
