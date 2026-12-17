import { randomUUID } from 'node:crypto';
import type {
  ExecutiveReflection,
  HumanisField,
  HumanisKpi,
  HumanisPeriod,
  HumanisRepository,
  HumanisSubmission,
  SchoolProfile,
} from '../../application/humanis/ports/humanis-repository-port';
import type {
  HumanisValueKey,
  KpiFrequency,
  KpiPriority,
  KpiTargetOperator,
  ProgressPercent,
  SubmissionStatus,
} from '../../domain/humanis/humanis-types';
import type { PrismaClient } from '../persistence/generated/prisma/client';

const DEFAULT_PROFILE: SchoolProfile = {
  schoolName: 'SMK Tiara Nusa One',
  schoolType: 'Sekolah Menengah Kejuruan',
  motto: 'Harmoni, Unggul, Mulia, Akses Terbuka, Nyaman, Inklusif, Sejahtera',
  npsn: '00000000',
  globalQualityTarget: 85,
  academicYearLabel: '2026/2027',
  major1: 'Teknik Jaringan Komputer dan Telekomunikasi (TJKT)',
  major2: 'Manajemen Perkantoran dan Layanan Bisnis (MPLB)',
  principalName: 'Demo Kepala Sekolah',
  principalNrks: 'NRKS-DEMO-001',
  phone: '021-0000000',
  email: 'demo@smktiaranusa.example',
  website: 'https://smktiaranusa.sch.id',
  address: 'Jl. Situ Jatijajar No. 04, Tapos, Depok 16451',
  reportHeaderNote: 'Laporan Kinerja Internal - Data Pengembangan Sintetis',
  updatedAt: new Date(0).toISOString(),
};

export class PrismaHumanisRepository implements HumanisRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async listPeriods(): Promise<readonly HumanisPeriod[]> {
    const rows = await this.prisma.humanisPeriod.findMany({ orderBy: { createdAt: 'desc' } });
    return rows.map((r) => ({
      id: r.id,
      academicYear: r.academicYear,
      semester: r.semester as 'GANJIL' | 'GENAP',
      label: r.label,
      isActive: r.isActive,
    }));
  }

  async createPeriod(input: {
    readonly academicYear: string;
    readonly semester: 'GANJIL' | 'GENAP';
  }): Promise<HumanisPeriod> {
    const id = `period-${randomUUID().slice(0, 8)}`;
    const label = `${input.academicYear} Semester ${input.semester === 'GANJIL' ? 'Ganjil' : 'Genap'}`;
    const row = await this.prisma.humanisPeriod.create({
      data: { id, academicYear: input.academicYear, semester: input.semester, label, isActive: false },
    });
    return {
      id: row.id,
      academicYear: row.academicYear,
      semester: row.semester as 'GANJIL' | 'GENAP',
      label: row.label,
      isActive: row.isActive,
    };
  }

  async activatePeriod(periodId: string): Promise<HumanisPeriod | null> {
    const target = await this.prisma.humanisPeriod.findUnique({ where: { id: periodId } });
    if (!target) return null;
    await this.prisma.$transaction([
      this.prisma.humanisPeriod.updateMany({ data: { isActive: false } }),
      this.prisma.humanisPeriod.update({ where: { id: periodId }, data: { isActive: true } }),
    ]);
    return {
      id: target.id,
      academicYear: target.academicYear,
      semester: target.semester as 'GANJIL' | 'GENAP',
      label: target.label,
      isActive: true,
    };
  }

  async deletePeriod(periodId: string): Promise<boolean> {
    const deleted = await this.prisma.humanisPeriod.deleteMany({ where: { id: periodId } });
    return deleted.count > 0;
  }

  async listFields(): Promise<readonly HumanisField[]> {
    return this.prisma.humanisField.findMany({
      orderBy: { code: 'asc' },
      select: { id: true, code: true, name: true },
    });
  }

  async createField(input: { readonly code: string; readonly name: string }): Promise<HumanisField> {
    return this.prisma.humanisField.create({
      data: { id: `field-${randomUUID().slice(0, 8)}`, code: input.code, name: input.name },
      select: { id: true, code: true, name: true },
    });
  }

  async updateField(
    fieldId: string,
    input: { readonly code: string; readonly name: string },
  ): Promise<HumanisField | null> {
    const exists = await this.prisma.humanisField.findUnique({ where: { id: fieldId } });
    if (!exists) return null;
    return this.prisma.humanisField.update({
      where: { id: fieldId },
      data: { code: input.code, name: input.name },
      select: { id: true, code: true, name: true },
    });
  }

  async deleteField(fieldId: string): Promise<boolean> {
    const deleted = await this.prisma.humanisField.deleteMany({ where: { id: fieldId } });
    return deleted.count > 0;
  }

  async listKpis(periodId?: string): Promise<readonly HumanisKpi[]> {
    const rows = await this.prisma.humanisKpi.findMany({
      ...(periodId ? { where: { periodId } } : {}),
      orderBy: { createdAt: 'asc' },
    });
    return rows.map((r) => ({
      id: r.id,
      fieldId: r.fieldId,
      periodId: r.periodId,
      title: r.title,
      weightPercent: r.weightPercent,
      targetOperator: r.targetOperator as KpiTargetOperator,
      targetValue: r.targetValue,
      unit: r.unit,
      priority: r.priority as KpiPriority,
      frequency: r.frequency as KpiFrequency,
      picUserId: r.picUserId,
      picDisplayName: r.picDisplayName,
    }));
  }

  async findKpiById(kpiId: string): Promise<HumanisKpi | null> {
    const r = await this.prisma.humanisKpi.findUnique({ where: { id: kpiId } });
    if (!r) return null;
    return {
      id: r.id,
      fieldId: r.fieldId,
      periodId: r.periodId,
      title: r.title,
      weightPercent: r.weightPercent,
      targetOperator: r.targetOperator as KpiTargetOperator,
      targetValue: r.targetValue,
      unit: r.unit,
      priority: r.priority as KpiPriority,
      frequency: r.frequency as KpiFrequency,
      picUserId: r.picUserId,
      picDisplayName: r.picDisplayName,
    };
  }

  async createKpi(input: Omit<HumanisKpi, 'id'>): Promise<HumanisKpi> {
    const r = await this.prisma.humanisKpi.create({
      data: { id: `kpi-${randomUUID().slice(0, 8)}`, ...input },
    });
    return { ...input, id: r.id };
  }

  async updateKpi(kpiId: string, input: Omit<HumanisKpi, 'id'>): Promise<HumanisKpi | null> {
    const exists = await this.prisma.humanisKpi.findUnique({ where: { id: kpiId } });
    if (!exists) return null;
    await this.prisma.humanisKpi.update({ where: { id: kpiId }, data: input });
    return { ...input, id: kpiId };
  }

  async deleteKpi(kpiId: string): Promise<boolean> {
    const deleted = await this.prisma.humanisKpi.deleteMany({ where: { id: kpiId } });
    return deleted.count > 0;
  }

  async listSubmissions(periodId?: string): Promise<readonly HumanisSubmission[]> {
    const rows = await this.prisma.humanisSubmission.findMany({
      ...(periodId ? { where: { periodId } } : {}),
      orderBy: { submittedAt: 'desc' },
    });
    return rows.map((r) => ({
      id: r.id,
      kpiId: r.kpiId,
      fieldId: r.fieldId,
      periodId: r.periodId,
      authorUserId: r.authorUserId,
      authorName: r.authorName,
      progressPercent: r.progressPercent as ProgressPercent,
      humanisValue: r.humanisValue as HumanisValueKey,
      evidenceUrl: r.evidenceUrl,
      evidenceLabel: r.evidenceLabel,
      reflection: r.reflection,
      followUpPlan: r.followUpPlan,
      status: r.status as SubmissionStatus,
      reviewNote: r.reviewNote,
      reviewedByName: r.reviewedByName,
      reviewedAt: r.reviewedAt ? r.reviewedAt.toISOString() : null,
      submittedAt: r.submittedAt.toISOString(),
      isDemo: r.isDemo,
    }));
  }

  async findSubmissionById(submissionId: string): Promise<HumanisSubmission | null> {
    const r = await this.prisma.humanisSubmission.findUnique({ where: { id: submissionId } });
    if (!r) return null;
    return {
      id: r.id,
      kpiId: r.kpiId,
      fieldId: r.fieldId,
      periodId: r.periodId,
      authorUserId: r.authorUserId,
      authorName: r.authorName,
      progressPercent: r.progressPercent as ProgressPercent,
      humanisValue: r.humanisValue as HumanisValueKey,
      evidenceUrl: r.evidenceUrl,
      evidenceLabel: r.evidenceLabel,
      reflection: r.reflection,
      followUpPlan: r.followUpPlan,
      status: r.status as SubmissionStatus,
      reviewNote: r.reviewNote,
      reviewedByName: r.reviewedByName,
      reviewedAt: r.reviewedAt ? r.reviewedAt.toISOString() : null,
      submittedAt: r.submittedAt.toISOString(),
      isDemo: r.isDemo,
    };
  }

  async createSubmission(input: Omit<HumanisSubmission, 'id'>): Promise<HumanisSubmission> {
    const id = `sub-${randomUUID().slice(0, 8)}`;
    await this.prisma.humanisSubmission.create({
      data: {
        id,
        kpiId: input.kpiId,
        fieldId: input.fieldId,
        periodId: input.periodId,
        authorUserId: input.authorUserId,
        authorName: input.authorName,
        progressPercent: input.progressPercent,
        humanisValue: input.humanisValue,
        evidenceUrl: input.evidenceUrl,
        evidenceLabel: input.evidenceLabel,
        reflection: input.reflection,
        followUpPlan: input.followUpPlan,
        status: input.status,
        reviewNote: input.reviewNote,
        reviewedByName: input.reviewedByName,
        reviewedAt: input.reviewedAt ? new Date(input.reviewedAt) : null,
        submittedAt: new Date(input.submittedAt),
        isDemo: input.isDemo,
      },
    });
    return { ...input, id };
  }

  async reviewSubmission(input: {
    readonly submissionId: string;
    readonly status: 'DISETUJUI' | 'PERLU_REVISI';
    readonly reviewNote: string;
    readonly reviewedByName: string;
    readonly reviewedAt: string;
  }): Promise<HumanisSubmission | null> {
    const exists = await this.prisma.humanisSubmission.findUnique({
      where: { id: input.submissionId },
    });
    if (!exists) return null;
    await this.prisma.humanisSubmission.update({
      where: { id: input.submissionId },
      data: {
        status: input.status,
        reviewNote: input.reviewNote,
        reviewedByName: input.reviewedByName,
        reviewedAt: new Date(input.reviewedAt),
      },
    });
    return this.findSubmissionById(input.submissionId);
  }

  async getExecutiveReflection(periodId: string): Promise<ExecutiveReflection | null> {
    const r = await this.prisma.humanisExecutiveReflection.findUnique({ where: { periodId } });
    if (!r) return null;
    return {
      periodId: r.periodId,
      summary: r.summary,
      updatedByName: r.updatedByName,
      updatedAt: r.updatedAt.toISOString(),
    };
  }

  async saveExecutiveReflection(input: ExecutiveReflection): Promise<ExecutiveReflection> {
    await this.prisma.humanisExecutiveReflection.upsert({
      where: { periodId: input.periodId },
      update: {
        summary: input.summary,
        updatedByName: input.updatedByName,
        updatedAt: new Date(input.updatedAt),
      },
      create: {
        periodId: input.periodId,
        summary: input.summary,
        updatedByName: input.updatedByName,
        updatedAt: new Date(input.updatedAt),
      },
    });
    return input;
  }

  async getSchoolProfile(): Promise<SchoolProfile> {
    const r = await this.prisma.humanisSchoolProfile.findUnique({ where: { id: 'default' } });
    if (!r) return DEFAULT_PROFILE;
    return {
      schoolName: r.schoolName,
      schoolType: r.schoolType,
      motto: r.motto,
      npsn: r.npsn,
      globalQualityTarget: r.globalQualityTarget,
      academicYearLabel: r.academicYearLabel,
      major1: r.major1,
      major2: r.major2,
      principalName: r.principalName,
      principalNrks: r.principalNrks,
      phone: r.phone,
      email: r.email,
      website: r.website,
      address: r.address,
      reportHeaderNote: r.reportHeaderNote,
      updatedAt: r.updatedAt.toISOString(),
    };
  }

  async updateSchoolProfile(input: SchoolProfile): Promise<SchoolProfile> {
    await this.prisma.humanisSchoolProfile.upsert({
      where: { id: 'default' },
      update: { ...input, updatedAt: new Date(input.updatedAt) },
      create: { id: 'default', ...input, updatedAt: new Date(input.updatedAt) },
    });
    return input;
  }
}
