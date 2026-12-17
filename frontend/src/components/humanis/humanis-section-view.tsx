'use client';

import { useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  HUMANIS_VALUE_LABELS,
  KPI_FREQUENCIES,
  KPI_FREQUENCY_LABELS,
  KPI_PRIORITIES,
  KPI_TARGET_OPERATORS,
  SUBMISSION_STATUS_LABELS,
  type HumanisField,
  type HumanisKpi,
  type HumanisOverview,
  type HumanisSubmission,
  type KpiFrequency,
  type KpiPriority,
  type KpiTargetOperator,
  type SubmissionStatus,
} from '@humanis/backend';

export type HumanisSectionMode =
  | 'persetujuan'
  | 'monitoring'
  | 'master-bidang'
  | 'master-kpi'
  | 'pengaturan-sistem';

const STATUS_PILL_STYLE: Readonly<Record<SubmissionStatus, { bg: string; dot: string; label: string }>> = {
  MENUNGGU_VALIDASI: {
    bg: 'bg-yellow/70 text-ink',
    dot: 'bg-orange',
    label: 'Menunggu Persetujuan',
  },
  DISETUJUI: {
    bg: 'bg-green/70 text-ink',
    dot: 'bg-navy',
    label: 'Disetujui',
  },
  PERLU_REVISI: {
    bg: 'bg-orange/25 text-ink',
    dot: 'bg-orange',
    label: 'Perlu Revisi',
  },
};

const PRIORITY_PILL_STYLE: Readonly<Record<KpiPriority, string>> = {
  P1: 'bg-pink/70 text-ink',
  P2: 'bg-yellow/75 text-ink',
  P3: 'bg-blue/70 text-navy',
};

function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'HI';
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0] ?? ''}${parts[1]![0] ?? ''}`.toUpperCase();
}

function downloadCsv(
  filename: string,
  headers: readonly string[],
  rows: readonly (readonly string[])[],
) {
  const escapeCell = (value: string) => `"${value.replaceAll('"', '""')}"`;
  const lines = [
    headers.map(escapeCell).join(','),
    ...rows.map((row) => row.map(escapeCell).join(',')),
  ];
  const blob = new Blob([`\uFEFF${lines.join('\n')}`], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

function ActionModal({
  title,
  subtitle,
  onClose,
  maxWidth = 'max-w-xl',
  children,
}: {
  title: string;
  subtitle?: string;
  onClose: () => void;
  maxWidth?: 'max-w-md' | 'max-w-lg' | 'max-w-xl' | 'max-w-2xl';
  children: ReactNode;
}) {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  return (
    <div
      style={{ marginTop: 0 }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        className={`w-full ${maxWidth} max-h-[90vh] overflow-y-auto rounded-2xl border border-line bg-surface p-5 shadow-2xl sm:p-6`}
      >
        <div className="flex items-start justify-between gap-3 border-b border-line pb-3">
          <div>
            <h2 className="text-base font-bold text-navy sm:text-lg">{title}</h2>
            {subtitle ? <p className="mt-0.5 text-xs text-muted">{subtitle}</p> : null}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup dialog"
            className="rounded-lg border border-line bg-cream px-2.5 py-1 text-xs font-semibold text-ink hover:bg-line"
          >
            Tutup
          </button>
        </div>
        <div className="mt-4">{children}</div>
      </div>
    </div>
  );
}

export function HumanisSectionView({
  mode,
  initialData,
}: {
  mode: HumanisSectionMode;
  initialData: HumanisOverview;
}) {
  const [data, setData] = useState<HumanisOverview>(initialData);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ tone: 'ok' | 'error'; message: string } | null>(null);

  // Filters & pagination
  const [fieldFilter, setFieldFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [priorityFilter, setPriorityFilter] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [pageSize, setPageSize] = useState(10);
  const [page, setPage] = useState(1);

  // Persetujuan & Monitoring detail state
  const [reviewTarget, setReviewTarget] = useState<HumanisSubmission | null>(null);
  const [reviewDecision, setReviewDecision] = useState<'DISETUJUI' | 'PERLU_REVISI'>('DISETUJUI');
  const [reviewNote, setReviewNote] = useState('');
  const [detailKpi, setDetailKpi] = useState<HumanisKpi | null>(null);

  // Master Bidang state
  const [showFieldForm, setShowFieldForm] = useState(false);
  const [editingFieldId, setEditingFieldId] = useState<string | null>(null);
  const [fieldCode, setFieldCode] = useState('');
  const [fieldName, setFieldName] = useState('');
  const [deleteFieldTarget, setDeleteFieldTarget] = useState<HumanisField | null>(null);

  // Master KPI state
  const [showKpiForm, setShowKpiForm] = useState(false);
  const [editingKpiId, setEditingKpiId] = useState<string | null>(null);
  const [deleteKpiTarget, setDeleteKpiTarget] = useState<HumanisKpi | null>(null);
  const [kpiFieldId, setKpiFieldId] = useState(initialData.fields[0]?.id ?? '');
  const [kpiTitle, setKpiTitle] = useState('');
  const [kpiWeight, setKpiWeight] = useState('15');
  const [kpiOperator, setKpiOperator] = useState<KpiTargetOperator>('>=');
  const [kpiTarget, setKpiTarget] = useState('90');
  const [kpiUnit, setKpiUnit] = useState('%');
  const [kpiPriority, setKpiPriority] = useState<KpiPriority>('P1');
  const [kpiFrequency, setKpiFrequency] = useState<KpiFrequency>('BULANAN');
  const [kpiPicId, setKpiPicId] = useState(initialData.picCandidates[0]?.id ?? '');

  // Pengaturan Sistem state
  const [newAcademicYear, setNewAcademicYear] = useState('2027/2028');
  const [newSemester, setNewSemester] = useState<'GANJIL' | 'GENAP'>('GANJIL');
  const [schoolName, setSchoolName] = useState(initialData.schoolProfile.schoolName);
  const [schoolType, setSchoolType] = useState(initialData.schoolProfile.schoolType);
  const [motto, setMotto] = useState(initialData.schoolProfile.motto);
  const [npsn, setNpsn] = useState(initialData.schoolProfile.npsn);
  const [globalQualityTarget, setGlobalQualityTarget] = useState(
    String(initialData.schoolProfile.globalQualityTarget),
  );
  const [academicYearLabel, setAcademicYearLabel] = useState(
    initialData.schoolProfile.academicYearLabel,
  );
  const [major1, setMajor1] = useState(initialData.schoolProfile.major1);
  const [major2, setMajor2] = useState(initialData.schoolProfile.major2);
  const [principalName, setPrincipalName] = useState(initialData.schoolProfile.principalName);
  const [principalNrks, setPrincipalNrks] = useState(initialData.schoolProfile.principalNrks);
  const [phone, setPhone] = useState(initialData.schoolProfile.phone);
  const [email, setEmail] = useState(initialData.schoolProfile.email);
  const [website, setWebsite] = useState(initialData.schoolProfile.website);
  const [schoolAddress, setSchoolAddress] = useState(initialData.schoolProfile.address);

  const fieldMap = useMemo(
    () => new Map(data.fields.map((field) => [field.id, field])),
    [data.fields],
  );
  const kpiMap = useMemo(() => new Map(data.kpis.map((kpi) => [kpi.id, kpi])), [data.kpis]);

  const latestSubmissionByKpi = useMemo(() => {
    const map = new Map<string, HumanisSubmission>();
    for (const sub of data.submissions) {
      const prev = map.get(sub.kpiId);
      if (!prev || sub.submittedAt > prev.submittedAt) {
        map.set(sub.kpiId, sub);
      }
    }
    return map;
  }, [data.submissions]);

  const kpiCountByField = useMemo(() => {
    const map = new Map<string, number>();
    for (const kpi of data.kpis) {
      map.set(kpi.fieldId, (map.get(kpi.fieldId) ?? 0) + 1);
    }
    return map;
  }, [data.kpis]);

  async function reload(periodId?: string) {
    const target = periodId ?? data.activePeriod.id;
    const res = await fetch(`/api/v1/humanis/overview?periodId=${encodeURIComponent(target)}`);
    const body = (await res.json().catch(() => null)) as { data?: HumanisOverview } | null;
    if (res.ok && body?.data) {
      setData(body.data);
    }
  }

  function resetFilters() {
    setFieldFilter('ALL');
    setStatusFilter('ALL');
    setPriorityFilter('ALL');
    setSearchQuery('');
    setPage(1);
  }

  function resetSchoolForm() {
    setSchoolName(data.schoolProfile.schoolName);
    setSchoolType(data.schoolProfile.schoolType);
    setMotto(data.schoolProfile.motto);
    setNpsn(data.schoolProfile.npsn);
    setGlobalQualityTarget(String(data.schoolProfile.globalQualityTarget));
    setAcademicYearLabel(data.schoolProfile.academicYearLabel);
    setMajor1(data.schoolProfile.major1);
    setMajor2(data.schoolProfile.major2);
    setPrincipalName(data.schoolProfile.principalName);
    setPrincipalNrks(data.schoolProfile.principalNrks);
    setPhone(data.schoolProfile.phone);
    setEmail(data.schoolProfile.email);
    setWebsite(data.schoolProfile.website);
    setSchoolAddress(data.schoolProfile.address);
    setFeedback({ tone: 'ok', message: 'Form pengaturan dikembalikan ke nilai tersimpan.' });
  }

  async function submitReview(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!reviewTarget) return;
    setBusy(true);
    setFeedback(null);
    try {
      const res = await fetch(`/api/v1/humanis/submissions/${reviewTarget.id}/review`, {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ decision: reviewDecision, reviewNote }),
      });
      const body = (await res.json().catch(() => null)) as { error?: { message?: string } } | null;
      if (!res.ok) {
        setFeedback({ tone: 'error', message: body?.error?.message ?? 'Gagal menyimpan keputusan.' });
        return;
      }
      setReviewTarget(null);
      setReviewNote('');
      setFeedback({ tone: 'ok', message: 'Keputusan validasi disimpan dan dicatat di audit log.' });
      await reload();
    } finally {
      setBusy(false);
    }
  }

  async function submitField(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setFeedback(null);
    try {
      const url = editingFieldId ? `/api/v1/humanis/fields/${editingFieldId}` : '/api/v1/humanis/fields';
      const method = editingFieldId ? 'PATCH' : 'POST';
      const res = await fetch(url, {
        method,
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ code: fieldCode, name: fieldName }),
      });
      const body = (await res.json().catch(() => null)) as { error?: { message?: string } } | null;
      if (!res.ok) {
        setFeedback({ tone: 'error', message: body?.error?.message ?? 'Gagal menyimpan bidang.' });
        return;
      }
      setEditingFieldId(null);
      setFieldCode('');
      setFieldName('');
      setShowFieldForm(false);
      setFeedback({
        tone: 'ok',
        message: editingFieldId ? 'Master bidang diperbarui.' : 'Master bidang baru ditambahkan.',
      });
      await reload();
    } finally {
      setBusy(false);
    }
  }

  async function removeField(field: HumanisField) {
    setBusy(true);
    setFeedback(null);
    try {
      const res = await fetch(`/api/v1/humanis/fields/${field.id}`, { method: 'DELETE' });
      if (!res.ok) {
        setFeedback({ tone: 'error', message: 'Gagal menghapus bidang.' });
        return;
      }
      setFeedback({ tone: 'ok', message: `Bidang ${field.name} dihapus.` });
      await reload();
    } finally {
      setBusy(false);
    }
  }

  async function submitKpi(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setFeedback(null);
    try {
      const url = editingKpiId ? `/api/v1/humanis/kpis/${editingKpiId}` : '/api/v1/humanis/kpis';
      const method = editingKpiId ? 'PATCH' : 'POST';
      const res = await fetch(url, {
        method,
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          fieldId: kpiFieldId,
          periodId: data.activePeriod.id,
          title: kpiTitle,
          weightPercent: Number(kpiWeight),
          targetOperator: kpiOperator,
          targetValue: Number(kpiTarget),
          unit: kpiUnit,
          priority: kpiPriority,
          frequency: kpiFrequency,
          picUserId: kpiPicId,
        }),
      });
      const body = (await res.json().catch(() => null)) as { error?: { message?: string } } | null;
      if (!res.ok) {
        setFeedback({ tone: 'error', message: body?.error?.message ?? 'Gagal menyimpan indikator KPI.' });
        return;
      }
      setEditingKpiId(null);
      setKpiTitle('');
      setShowKpiForm(false);
      setFeedback({
        tone: 'ok',
        message: editingKpiId ? 'Indikator KPI diperbarui.' : 'Indikator KPI baru ditambahkan.',
      });
      await reload();
    } finally {
      setBusy(false);
    }
  }

  async function removeKpi(kpi: HumanisKpi) {
    setBusy(true);
    setFeedback(null);
    try {
      const res = await fetch(`/api/v1/humanis/kpis/${kpi.id}`, { method: 'DELETE' });
      if (!res.ok) {
        setFeedback({ tone: 'error', message: 'Gagal menghapus indikator KPI.' });
        return;
      }
      setFeedback({ tone: 'ok', message: 'Indikator KPI dihapus.' });
      await reload();
    } finally {
      setBusy(false);
    }
  }

  async function submitPeriod(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/v1/humanis/periods', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ academicYear: newAcademicYear, semester: newSemester }),
      });
      const body = (await res.json().catch(() => null)) as { error?: { message?: string } } | null;
      if (!res.ok) {
        setFeedback({ tone: 'error', message: body?.error?.message ?? 'Gagal menambah periode.' });
        return;
      }
      setFeedback({ tone: 'ok', message: 'Periode baru ditambahkan.' });
      await reload();
    } finally {
      setBusy(false);
    }
  }

  async function activatePeriod(periodId: string) {
    setBusy(true);
    setFeedback(null);
    try {
      const res = await fetch(`/api/v1/humanis/periods/${periodId}/activate`, { method: 'PATCH' });
      if (!res.ok) {
        setFeedback({ tone: 'error', message: 'Gagal mengaktifkan periode.' });
        return;
      }
      setFeedback({ tone: 'ok', message: 'Periode aktif diperbarui.' });
      await reload(periodId);
    } finally {
      setBusy(false);
    }
  }

  async function removePeriod(periodId: string) {
    setBusy(true);
    setFeedback(null);
    try {
      const res = await fetch(`/api/v1/humanis/periods/${periodId}`, { method: 'DELETE' });
      const body = (await res.json().catch(() => null)) as { error?: { message?: string } } | null;
      if (!res.ok) {
        setFeedback({ tone: 'error', message: body?.error?.message ?? 'Gagal menghapus periode.' });
        return;
      }
      setFeedback({ tone: 'ok', message: 'Periode dihapus.' });
      await reload();
    } finally {
      setBusy(false);
    }
  }

  async function saveSchoolProfile() {
    setBusy(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/v1/humanis/school-profile', {
        method: 'PUT',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          schoolName,
          schoolType,
          motto,
          npsn,
          globalQualityTarget: Number(globalQualityTarget),
          academicYearLabel,
          major1,
          major2,
          principalName,
          principalNrks,
          phone,
          email,
          website,
          address: schoolAddress,
        }),
      });
      const body = (await res.json().catch(() => null)) as { error?: { message?: string } } | null;
      if (!res.ok) {
        setFeedback({ tone: 'error', message: body?.error?.message ?? 'Gagal menyimpan pengaturan.' });
        return;
      }
      setFeedback({ tone: 'ok', message: 'Pengaturan identitas dan profil sekolah berhasil disimpan.' });
      await reload();
    } finally {
      setBusy(false);
    }
  }

  // Filtered datasets
  const filteredSubmissions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return data.submissions.filter((sub) => {
      if (fieldFilter !== 'ALL' && sub.fieldId !== fieldFilter) return false;
      if (statusFilter !== 'ALL' && sub.status !== statusFilter) return false;
      if (!q) return true;
      const kpiTitleText = kpiMap.get(sub.kpiId)?.title.toLowerCase() ?? '';
      const fieldText = fieldMap.get(sub.fieldId)?.name.toLowerCase() ?? '';
      return (
        sub.authorName.toLowerCase().includes(q) ||
        kpiTitleText.includes(q) ||
        fieldText.includes(q)
      );
    });
  }, [data.submissions, fieldFilter, statusFilter, searchQuery, kpiMap, fieldMap]);

  const filteredKpis = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return data.kpis.filter((kpi) => {
      if (fieldFilter !== 'ALL' && kpi.fieldId !== fieldFilter) return false;
      if (priorityFilter !== 'ALL' && kpi.priority !== priorityFilter) return false;
      if (statusFilter !== 'ALL') {
        const latest = latestSubmissionByKpi.get(kpi.id);
        if (statusFilter === 'BELUM_LAPOR' && latest) return false;
        if (statusFilter !== 'BELUM_LAPOR' && latest?.status !== statusFilter) return false;
      }
      if (!q) return true;
      return (
        kpi.title.toLowerCase().includes(q) ||
        kpi.picDisplayName.toLowerCase().includes(q) ||
        (fieldMap.get(kpi.fieldId)?.name.toLowerCase().includes(q) ?? false)
      );
    });
  }, [data.kpis, fieldFilter, priorityFilter, statusFilter, searchQuery, fieldMap, latestSubmissionByKpi]);

  const filteredFields = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return data.fields;
    return data.fields.filter(
      (f) => f.name.toLowerCase().includes(q) || f.code.toLowerCase().includes(q),
    );
  }, [data.fields, searchQuery]);

  const kpiReportedCount = data.kpis.filter((k) => latestSubmissionByKpi.has(k.id)).length;
  const kpiUnreportedCount = data.kpis.length - kpiReportedCount;

  const totalItems =
    mode === 'persetujuan'
      ? filteredSubmissions.length
      : mode === 'master-bidang'
        ? filteredFields.length
        : filteredKpis.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const safePage = Math.min(page, totalPages);
  const startIdx = (safePage - 1) * pageSize;

  return (
    <div className="space-y-5">
      {feedback ? (
        <div
          role="status"
          aria-live="polite"
          className={`rounded-xl border px-4 py-3 text-sm font-medium ${
            feedback.tone === 'error'
              ? 'border-orange bg-surface text-orange'
              : 'border-line bg-green/40 text-ink'
          }`}
        >
          {feedback.message}
        </div>
      ) : null}

      {/* ================================================================= */}
      {/* 1. PERSETUJUAN & TINDAK LANJUT                                    */}
      {/* ================================================================= */}
      {mode === 'persetujuan' ? (
        <>
          <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-blue/40 px-2.5 py-0.5 font-semibold text-navy">
                  <span className="h-1.5 w-1.5 rounded-full bg-navy" />
                  PENGAWASAN &amp; EVALUASI
                </span>
                <span className="text-muted">· Tahun Ajaran {data.activePeriod.academicYear}</span>
              </div>
              <h1 className="mt-2 text-2xl font-bold tracking-tight text-navy sm:text-[28px]">
                Persetujuan &amp; Tindak Lanjut
              </h1>
              <p className="mt-1 text-sm text-muted">
                Daftar laporan kinerja bidang yang perlu Anda tinjau dan berikan arahan.
              </p>
            </div>

            <div className="inline-flex items-center gap-2 self-start rounded-xl border border-line bg-surface px-3.5 py-2 text-xs sm:self-auto">
              <span className="h-2 w-2 rounded-full bg-yellow" />
              <span className="text-muted">Menunggu Tinjauan:</span>
              <strong className="tabular font-bold text-navy">
                {data.summary.pendingCount} Berkas
              </strong>
            </div>
          </header>

          {/* Filter Bar */}
          <section className="rounded-xl border border-line bg-surface p-4">
            <div className="grid gap-3 md:grid-cols-12 md:items-end">
              <div className="md:col-span-4">
                <label htmlFor="p-search" className="block text-xs font-medium text-muted">
                  Pencarian
                </label>
                <input
                  id="p-search"
                  type="search"
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setPage(1);
                  }}
                  placeholder="Cari PIC, bidang, atau indikator..."
                  className="mt-1 w-full rounded-lg border border-line bg-cream px-3 py-2 text-xs text-ink"
                />
              </div>
              <div className="md:col-span-2">
                <label htmlFor="p-status" className="block text-xs font-medium text-muted">
                  Status Verifikasi
                </label>
                <select
                  id="p-status"
                  value={statusFilter}
                  onChange={(e) => {
                    setStatusFilter(e.target.value);
                    setPage(1);
                  }}
                  className="mt-1 w-full rounded-lg border border-line bg-cream px-3 py-2 text-xs text-ink"
                >
                  <option value="ALL">Semua Status</option>
                  <option value="MENUNGGU_VALIDASI">Menunggu Persetujuan</option>
                  <option value="DISETUJUI">Disetujui</option>
                  <option value="PERLU_REVISI">Perlu Revisi</option>
                </select>
              </div>
              <div className="md:col-span-2">
                <label htmlFor="p-bidang" className="block text-xs font-medium text-muted">
                  Bidang
                </label>
                <select
                  id="p-bidang"
                  value={fieldFilter}
                  onChange={(e) => {
                    setFieldFilter(e.target.value);
                    setPage(1);
                  }}
                  className="mt-1 w-full rounded-lg border border-line bg-cream px-3 py-2 text-xs text-ink"
                >
                  <option value="ALL">Semua Bidang</option>
                  {data.fields.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="md:col-span-1">
                <label htmlFor="p-size" className="block text-xs font-medium text-muted">
                  Tampil
                </label>
                <select
                  id="p-size"
                  value={String(pageSize)}
                  onChange={(e) => {
                    setPageSize(Number(e.target.value));
                    setPage(1);
                  }}
                  className="tabular mt-1 w-full rounded-lg border border-line bg-cream px-2 py-2 text-xs text-ink"
                >
                  <option value="5">5</option>
                  <option value="10">10</option>
                  <option value="25">25</option>
                </select>
              </div>
              <div className="flex gap-2 md:col-span-3 md:justify-end">
                <button
                  type="button"
                  onClick={() => setPage(1)}
                  className="rounded-lg bg-navy px-4 py-2 text-xs font-semibold text-cream hover:bg-navy/90"
                >
                  Filter
                </button>
                <button
                  type="button"
                  onClick={resetFilters}
                  className="rounded-lg border border-line bg-surface px-3 py-2 text-xs font-medium text-ink hover:bg-cream"
                >
                  Reset
                </button>
              </div>
            </div>
          </section>

          {/* Table */}
          <section className="min-w-0 overflow-hidden rounded-xl border border-line bg-surface">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[740px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-line bg-cream/60 text-[11px] font-semibold tracking-wider text-muted">
                    <th className="px-5 py-3">PELAPOR &amp; BIDANG</th>
                    <th className="px-4 py-3">INDIKATOR KINERJA</th>
                    <th className="px-4 py-3 text-center">REALISASI</th>
                    <th className="px-4 py-3 text-center">STATUS</th>
                    <th className="px-5 py-3 text-right">AKSI</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {filteredSubmissions.slice(startIdx, startIdx + pageSize).map((sub) => {
                    const pill = STATUS_PILL_STYLE[sub.status];
                    const reached = sub.progressPercent >= 75;
                    return (
                      <tr key={sub.id} className="hover:bg-cream/30">
                        <td className="px-5 py-4">
                          <div className="flex items-center gap-3">
                            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-blue/40 text-xs font-bold text-navy">
                              {initialsOf(sub.authorName)}
                            </span>
                            <div>
                              <p className="font-semibold text-navy">{sub.authorName}</p>
                              <span className="mt-0.5 inline-block rounded bg-cream px-2 py-0.5 text-[11px] font-medium text-muted">
                                {fieldMap.get(sub.fieldId)?.name ?? sub.fieldId}
                              </span>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-4">
                          <p className="font-medium text-ink">
                            {kpiMap.get(sub.kpiId)?.title ?? sub.kpiId}
                          </p>
                          <p className="mt-0.5 text-xs text-muted">
                            Nilai HUMANIS: {HUMANIS_VALUE_LABELS[sub.humanisValue]}
                          </p>
                        </td>
                        <td className="px-4 py-4 text-center">
                          <p className="tabular font-bold text-navy">{sub.progressPercent}%</p>
                          <span
                            className={`mt-1 inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                              reached ? 'bg-green/70 text-ink' : 'bg-pink/70 text-ink'
                            }`}
                          >
                            {reached ? 'Target Tercapai' : 'Tidak Tercapai'}
                          </span>
                        </td>
                        <td className="px-4 py-4 text-center">
                          <span
                            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${pill.bg}`}
                          >
                            <span className={`h-1.5 w-1.5 rounded-full ${pill.dot}`} />
                            {pill.label}
                          </span>
                        </td>
                        <td className="px-5 py-4 text-right">
                          {data.canReview ? (
                            <button
                              type="button"
                              onClick={() => {
                                setReviewTarget(sub);
                                setReviewDecision(
                                  sub.status === 'PERLU_REVISI' ? 'PERLU_REVISI' : 'DISETUJUI',
                                );
                                setReviewNote(sub.reviewNote ?? '');
                              }}
                              className="rounded-lg border border-line bg-surface px-3 py-1.5 text-xs font-semibold text-navy hover:border-navy hover:bg-cream"
                            >
                              Review
                            </button>
                          ) : (
                            <span className="text-xs text-muted">Khusus Kepsek</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line px-5 py-3 text-xs text-muted">
              <span>
                Halaman {safePage} dari {totalPages} ({filteredSubmissions.length} berkas)
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="rounded-lg border border-line bg-surface px-2.5 py-1 text-ink disabled:opacity-45"
                >
                  Sebelumnya
                </button>
                <span className="tabular rounded-lg bg-navy px-2.5 py-1 font-semibold text-cream">
                  {safePage}
                </span>
                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="rounded-lg border border-line bg-surface px-2.5 py-1 text-ink disabled:opacity-45"
                >
                  Berikutnya &gt;
                </button>
              </div>
            </div>
          </section>

          {reviewTarget && data.canReview ? (
            <ActionModal
              title="Review Laporan Kinerja"
              subtitle="Tinjau refleksi, RTL, lalu tetapkan keputusan validasi Kepala Sekolah."
              onClose={() => setReviewTarget(null)}
              maxWidth="max-w-2xl"
            >
              <div className="grid gap-3 rounded-lg border border-line bg-cream p-4 text-sm sm:grid-cols-2">
                <div>
                  <p className="text-xs font-semibold text-muted">Indikator</p>
                  <p className="mt-0.5 font-medium text-ink">
                    {kpiMap.get(reviewTarget.kpiId)?.title ?? reviewTarget.kpiId}
                  </p>
                </div>
                <div>
                  <p className="text-xs font-semibold text-muted">Pelapor &amp; Progres</p>
                  <p className="tabular mt-0.5 font-medium text-ink">
                    {reviewTarget.authorName} ({reviewTarget.progressPercent}%)
                  </p>
                </div>
                <div>
                  <p className="text-xs font-semibold text-muted">Refleksi &amp; Kendala</p>
                  <p className="mt-0.5 text-ink">{reviewTarget.reflection}</p>
                </div>
                <div>
                  <p className="text-xs font-semibold text-muted">Rencana Tindak Lanjut (RTL)</p>
                  <p className="mt-0.5 text-ink">{reviewTarget.followUpPlan}</p>
                </div>
              </div>

              <form onSubmit={submitReview} className="mt-4 space-y-4">
                <div>
                  <label htmlFor="sec-review-decision" className="block text-sm font-medium text-ink">
                    Keputusan Validasi
                  </label>
                  <select
                    id="sec-review-decision"
                    value={reviewDecision}
                    onChange={(e) =>
                      setReviewDecision(e.target.value as 'DISETUJUI' | 'PERLU_REVISI')
                    }
                    className="mt-1 w-full max-w-xs rounded-lg border border-line bg-cream px-3 py-2 text-sm text-ink"
                  >
                    <option value="DISETUJUI">Setujui Laporan</option>
                    <option value="PERLU_REVISI">Minta Revisi / Kembalikan</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="sec-review-note" className="block text-sm font-medium text-ink">
                    Catatan / Arahan Tindak Lanjut
                  </label>
                  <textarea
                    id="sec-review-note"
                    rows={3}
                    value={reviewNote}
                    onChange={(e) => setReviewNote(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-line bg-cream px-3 py-2 text-sm text-ink"
                  />
                </div>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setReviewTarget(null)}
                    className="rounded-lg border border-line bg-cream px-4 py-2 text-sm font-medium text-ink hover:bg-line"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={busy}
                    className="rounded-lg bg-navy px-4 py-2 text-sm font-semibold text-cream hover:bg-navy/90 disabled:opacity-60"
                  >
                    Simpan Keputusan
                  </button>
                </div>
              </form>
            </ActionModal>
          ) : null}
        </>
      ) : null}

      {/* ================================================================= */}
      {/* 2. MONITORING SELURUH BIDANG                                      */}
      {/* ================================================================= */}
      {mode === 'monitoring' ? (
        <>
          <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-blue/40 px-2.5 py-0.5 font-semibold text-navy">
                  <span className="h-1.5 w-1.5 rounded-full bg-navy" />
                  Pengawasan &amp; Evaluasi
                </span>
                <span className="text-muted">· Tahun Ajaran {data.activePeriod.academicYear}</span>
              </div>
              <h1 className="mt-2 text-2xl font-bold tracking-tight text-navy sm:text-[28px]">
                Monitoring Seluruh Bidang
              </h1>
              <p className="mt-1 text-sm text-muted">
                Pantau progres tahapan, hasil realisasi angka, dan kinerja setiap bidang secara mendetail.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-xl border border-line bg-surface px-3 py-2 text-xs text-muted">
                <span className="h-2 w-2 rounded-full bg-orange" />
                Cakupan: <strong className="text-navy">{data.fields.length} Bidang</strong>
              </span>
              <button
                type="button"
                onClick={() =>
                  downloadCsv(
                    'monitoring-seluruh-bidang.csv',
                    ['No', 'Bidang', 'PIC', 'Indikator', 'Target', 'Capaian', 'Status'],
                    filteredKpis.map((kpi, idx) => {
                      const latest = latestSubmissionByKpi.get(kpi.id);
                      return [
                        String(idx + 1).padStart(2, '0'),
                        fieldMap.get(kpi.fieldId)?.name ?? kpi.fieldId,
                        kpi.picDisplayName,
                        kpi.title,
                        `${kpi.targetOperator} ${kpi.targetValue} ${kpi.unit}`,
                        latest ? `${latest.progressPercent}%` : 'Belum tersedia',
                        latest ? SUBMISSION_STATUS_LABELS[latest.status] : 'Belum Ada Laporan',
                      ];
                    }),
                  )
                }
                className="rounded-xl border border-line bg-surface px-3.5 py-2 text-xs font-semibold text-navy hover:bg-cream"
              >
                Unduh Rekap
              </button>
            </div>
          </header>

          {/* 4 Kartu Ringkasan Monitoring */}
          <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border border-line bg-surface p-4">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-medium text-muted">Total KPI Sekolah</p>
                <span className="rounded-full bg-blue/40 px-2 py-0.5 text-[11px] font-semibold text-navy">
                  Aktif
                </span>
              </div>
              <p className="tabular mt-2 text-2xl font-bold text-navy">{data.kpis.length}</p>
              <p className="mt-1 text-xs text-muted">Keseluruhan target kinerja</p>
            </div>
            <div className="rounded-xl border border-line bg-surface p-4">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-medium text-muted">Rata-rata Progres</p>
                <span className="rounded-full bg-blue px-2 py-0.5 text-[11px] font-semibold text-navy">
                  Monitoring
                </span>
              </div>
              <p className="tabular mt-2 text-2xl font-bold text-navy">
                {data.summary.averageProgressPercent !== null
                  ? `${String(data.summary.averageProgressPercent).replace('.', ',')}%`
                  : 'Belum tersedia'}
              </p>
              <p className="mt-1 text-xs text-muted">Dari indikator yang sudah melapor</p>
            </div>
            <div className="rounded-xl border border-line bg-surface p-4">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-medium text-muted">KPI Berjalan</p>
                <span className="rounded-full bg-green px-2 py-0.5 text-[11px] font-semibold text-ink">
                  Aktif
                </span>
              </div>
              <p className="tabular mt-2 text-2xl font-bold text-navy">{kpiReportedCount}</p>
              <p className="mt-1 text-xs text-muted">Sudah ada laporan masuk</p>
            </div>
            <div className="rounded-xl border border-line bg-surface p-4">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-medium text-muted">KPI Belum Lapor</p>
                <span className="rounded-full bg-yellow px-2 py-0.5 text-[11px] font-semibold text-ink">
                  Menunggu
                </span>
              </div>
              <p className="tabular mt-2 text-2xl font-bold text-navy">{kpiUnreportedCount}</p>
              <p className="mt-1 text-xs text-muted">Masih tahap persiapan PIC</p>
            </div>
          </section>

          {/* Filter Strip */}
          <section className="flex flex-wrap items-center gap-2 rounded-xl border border-line bg-surface p-3.5">
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setPage(1);
              }}
              placeholder="Cari PIC, bidang, atau indikator kinerja..."
              aria-label="Cari indikator atau PIC"
              className="min-w-[220px] flex-1 rounded-lg border border-line bg-cream px-3 py-2 text-xs text-ink"
            />
            <select
              aria-label="Filter bidang"
              value={fieldFilter}
              onChange={(e) => {
                setFieldFilter(e.target.value);
                setPage(1);
              }}
              className="rounded-lg border border-line bg-cream px-3 py-2 text-xs text-ink"
            >
              <option value="ALL">Semua Bidang ({data.fields.length} Bidang)</option>
              {data.fields.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name}
                </option>
              ))}
            </select>
            <select
              aria-label="Filter status progres"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              className="rounded-lg border border-line bg-cream px-3 py-2 text-xs text-ink"
            >
              <option value="ALL">Semua Status Progres</option>
              <option value="DISETUJUI">Disetujui</option>
              <option value="MENUNGGU_VALIDASI">Menunggu Verifikasi</option>
              <option value="PERLU_REVISI">Perlu Revisi</option>
              <option value="BELUM_LAPOR">Belum Ada Laporan</option>
            </select>
            <button
              type="button"
              onClick={resetFilters}
              className="rounded-lg border border-line bg-surface px-3 py-2 text-xs font-medium text-ink hover:bg-cream"
            >
              Reset
            </button>
          </section>

          {/* Table */}
          <section className="min-w-0 overflow-hidden rounded-xl border border-line bg-surface">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[780px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-line bg-cream/60 text-[11px] font-semibold tracking-wider text-muted">
                    <th className="px-4 py-3">NO</th>
                    <th className="px-4 py-3">BIDANG &amp; PIC</th>
                    <th className="px-4 py-3">INDIKATOR KINERJA</th>
                    <th className="px-4 py-3 text-center">TARGET</th>
                    <th className="px-4 py-3 text-center">CAPAIAN PROGRES</th>
                    <th className="px-4 py-3 text-center">STATUS VERIFIKASI</th>
                    <th className="px-4 py-3 text-right">AKSI</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {filteredKpis.slice(startIdx, startIdx + pageSize).map((kpi, idx) => {
                    const field = fieldMap.get(kpi.fieldId);
                    const latest = latestSubmissionByKpi.get(kpi.id);
                    const pct = latest?.progressPercent ?? null;
                    const progressBadge =
                      pct === null
                        ? { cls: 'bg-cream text-muted', label: 'Belum Lapor' }
                        : pct >= 75
                          ? { cls: 'bg-green/70 text-ink', label: 'Target Tercapai' }
                          : pct >= 50
                            ? { cls: 'bg-yellow/75 text-ink', label: 'Sedang Berjalan' }
                            : { cls: 'bg-pink/70 text-ink', label: 'Perlu Atensi' };

                    return (
                      <tr key={kpi.id} className="hover:bg-cream/30">
                        <td className="tabular px-4 py-4 text-xs font-medium text-muted">
                          {String(startIdx + idx + 1).padStart(2, '0')}
                        </td>
                        <td className="px-4 py-4">
                          <div className="flex items-center gap-2.5">
                            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-blue/40 text-[11px] font-bold text-navy">
                              {(field?.code ?? kpi.fieldId).slice(0, 2).toUpperCase()}
                            </span>
                            <div>
                              <p className="font-semibold text-navy">{field?.name ?? kpi.fieldId}</p>
                              <p className="text-xs text-muted">{kpi.picDisplayName}</p>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-4">
                          <p className="font-medium text-ink">{kpi.title}</p>
                          <p className="tabular mt-0.5 text-xs text-muted">
                            Bobot {kpi.weightPercent}% · {KPI_FREQUENCY_LABELS[kpi.frequency]} ·{' '}
                            {kpi.priority}
                          </p>
                        </td>
                        <td className="tabular whitespace-nowrap px-4 py-4 text-center text-xs font-semibold text-navy">
                          {kpi.targetOperator} {kpi.targetValue} {kpi.unit}
                        </td>
                        <td className="px-4 py-4 text-center">
                          <span
                            className={`inline-block whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${progressBadge.cls}`}
                          >
                            {progressBadge.label}
                          </span>
                          <p className="tabular mt-1 text-xs font-bold text-navy">
                            {pct !== null ? `${pct},0%` : 'Belum tersedia'}
                          </p>
                        </td>
                        <td className="px-4 py-4 text-center">
                          {latest ? (
                            <span
                              className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ${STATUS_PILL_STYLE[latest.status].bg}`}
                            >
                              <span
                                className={`h-1.5 w-1.5 rounded-full ${STATUS_PILL_STYLE[latest.status].dot}`}
                              />
                              {SUBMISSION_STATUS_LABELS[latest.status]}
                            </span>
                          ) : (
                            <span className="rounded-full bg-cream px-2.5 py-1 text-xs text-muted">
                              Belum Ada Laporan
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-4 text-right">
                          <button
                            type="button"
                            onClick={() => setDetailKpi(kpi)}
                            className="rounded-lg border border-line bg-surface px-3 py-1.5 text-xs font-semibold text-navy hover:border-navy hover:bg-cream"
                          >
                            Detail
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>

          {detailKpi ? (
            <ActionModal
              title="Detail Indikator KPI"
              subtitle={fieldMap.get(detailKpi.fieldId)?.name ?? detailKpi.fieldId}
              onClose={() => setDetailKpi(null)}
              maxWidth="max-w-xl"
            >
              <div className="grid gap-3 rounded-lg border border-line bg-cream p-4 text-sm sm:grid-cols-2">
                <div>
                  <p className="text-xs text-muted">Bidang &amp; PIC</p>
                  <p className="mt-0.5 font-semibold text-navy">
                    {fieldMap.get(detailKpi.fieldId)?.name} · {detailKpi.picDisplayName}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-muted">Target &amp; Bobot</p>
                  <p className="tabular mt-0.5 font-semibold text-ink">
                    {detailKpi.targetOperator} {detailKpi.targetValue} {detailKpi.unit} (Bobot{' '}
                    {detailKpi.weightPercent}%)
                  </p>
                </div>
                <div>
                  <p className="text-xs text-muted">Prioritas &amp; Frekuensi</p>
                  <p className="mt-0.5 font-semibold text-ink">
                    {detailKpi.priority} · {KPI_FREQUENCY_LABELS[detailKpi.frequency]}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-muted">Capaian Terkini</p>
                  <p className="tabular mt-0.5 font-semibold text-navy">
                    {latestSubmissionByKpi.has(detailKpi.id)
                      ? `${latestSubmissionByKpi.get(detailKpi.id)?.progressPercent}% (${SUBMISSION_STATUS_LABELS[latestSubmissionByKpi.get(detailKpi.id)!.status]})`
                      : 'Belum Ada Laporan'}
                  </p>
                </div>
              </div>
              <div className="mt-4">
                <p className="text-xs font-semibold text-muted">Deskripsi Indikator / Program</p>
                <p className="mt-1 text-sm text-ink">{detailKpi.title}</p>
              </div>
            </ActionModal>
          ) : null}
        </>
      ) : null}

      {/* ================================================================= */}
      {/* 3. MASTER DATA BIDANG                                             */}
      {/* ================================================================= */}
      {mode === 'master-bidang' ? (
        <>
          <header className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <span className="inline-block rounded-full bg-blue/40 px-2.5 py-0.5 text-[11px] font-semibold tracking-wider text-navy">
                KONFIGURASI SISTEM &amp; STRUKTUR ORGANISASI
              </span>
              <h1 className="mt-2 text-2xl font-bold tracking-tight text-navy sm:text-[28px]">
                Master Data Bidang
              </h1>
              <p className="mt-1 text-sm text-muted">
                Kelola daftar bidang struktural penjaminan mutu sekolah.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  downloadCsv('template-master-bidang.csv', ['Kode', 'Nama Bidang'], [
                    ['KUR', 'Kurikulum'],
                  ])
                }
                className="rounded-lg bg-lavender/70 px-3 py-2 text-xs font-semibold text-navy hover:bg-lavender"
              >
                Unduh Template CSV
              </button>
              <button
                type="button"
                onClick={() =>
                  downloadCsv(
                    'master-bidang.csv',
                    ['No', 'Kode', 'Nama Bidang', 'Total KPI'],
                    filteredFields.map((f, idx) => [
                      String(idx + 1).padStart(2, '0'),
                      f.code,
                      f.name,
                      `${kpiCountByField.get(f.id) ?? 0} Indikator`,
                    ]),
                  )
                }
                className="rounded-lg border border-line bg-surface px-3 py-2 text-xs font-semibold text-ink hover:bg-cream"
              >
                Ekspor CSV
              </button>
              <button
                type="button"
                onClick={() => {
                  setEditingFieldId(null);
                  setFieldCode('');
                  setFieldName('');
                  setShowFieldForm((v) => !v);
                }}
                className="rounded-lg bg-navy px-3.5 py-2 text-xs font-semibold text-cream hover:bg-navy/90"
              >
                + Tambah Baru
              </button>
            </div>
          </header>

          {showFieldForm ? (
            <ActionModal
              title={editingFieldId ? 'Edit Master Bidang' : 'Tambah Bidang Baru'}
              subtitle="Kelola kode dan nama bidang struktural penjaminan mutu sekolah."
              onClose={() => {
                setShowFieldForm(false);
                setEditingFieldId(null);
              }}
              maxWidth="max-w-lg"
            >
              <form onSubmit={submitField} className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label htmlFor="mb-code" className="block text-xs font-medium text-ink">
                    Kode Bidang
                  </label>
                  <input
                    id="mb-code"
                    type="text"
                    required
                    value={fieldCode}
                    onChange={(e) => setFieldCode(e.target.value)}
                    placeholder="Contoh: KUR"
                    className="mt-1 w-full rounded-lg border border-line bg-cream px-3 py-2 text-sm text-ink"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label htmlFor="mb-name" className="block text-xs font-medium text-ink">
                    Nama Bidang
                  </label>
                  <input
                    id="mb-name"
                    type="text"
                    required
                    value={fieldName}
                    onChange={(e) => setFieldName(e.target.value)}
                    placeholder="Contoh: Kurikulum"
                    className="mt-1 w-full rounded-lg border border-line bg-cream px-3 py-2 text-sm text-ink"
                  />
                </div>
                <div className="mt-2 flex justify-end gap-2 sm:col-span-3">
                  <button
                    type="button"
                    onClick={() => {
                      setShowFieldForm(false);
                      setEditingFieldId(null);
                    }}
                    className="rounded-lg border border-line bg-cream px-3 py-2 text-xs font-medium text-ink"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={busy}
                    className="rounded-lg bg-navy px-4 py-2 text-xs font-semibold text-cream hover:bg-navy/90 disabled:opacity-60"
                  >
                    {editingFieldId ? 'Simpan Perubahan' : 'Simpan Bidang'}
                  </button>
                </div>
              </form>
            </ActionModal>
          ) : null}

          {deleteFieldTarget ? (
            <ActionModal
              title="Hapus Master Bidang"
              subtitle="Konfirmasi penghapusan bidang dari daftar master."
              onClose={() => setDeleteFieldTarget(null)}
              maxWidth="max-w-md"
            >
              <p className="text-sm text-ink">
                Yakin ingin menghapus bidang{' '}
                <strong className="text-navy">
                  {deleteFieldTarget.code} ({deleteFieldTarget.name})
                </strong>
                ?
              </p>
              <div className="mt-5 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setDeleteFieldTarget(null)}
                  className="rounded-lg border border-line bg-cream px-3.5 py-2 text-xs font-medium text-ink"
                >
                  Batal
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={async () => {
                    const target = deleteFieldTarget;
                    setDeleteFieldTarget(null);
                    await removeField(target);
                  }}
                  className="rounded-lg bg-orange px-4 py-2 text-xs font-semibold text-cream hover:bg-orange/90 disabled:opacity-60"
                >
                  Ya, Hapus Bidang
                </button>
              </div>
            </ActionModal>
          ) : null}

          <section className="min-w-0 overflow-hidden rounded-xl border border-line bg-surface">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line p-4">
              <div className="flex items-center gap-2 text-xs text-muted">
                <span>Tampilkan</span>
                <select
                  aria-label="Jumlah entri bidang"
                  value={String(pageSize)}
                  onChange={(e) => {
                    setPageSize(Number(e.target.value));
                    setPage(1);
                  }}
                  className="tabular rounded-lg border border-line bg-cream px-2 py-1 text-xs text-ink"
                >
                  <option value="10">10</option>
                  <option value="25">25</option>
                </select>
                <span>entri per halaman</span>
              </div>
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setPage(1);
                }}
                placeholder="Cari nama bidang atau kode..."
                aria-label="Cari bidang"
                className="w-full max-w-xs rounded-lg border border-line bg-cream px-3 py-1.5 text-xs text-ink"
              />
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[660px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-line bg-cream/60 text-xs font-semibold text-muted">
                    <th className="px-4 py-3">No</th>
                    <th className="px-4 py-3">Kode</th>
                    <th className="px-4 py-3">Nama Bidang</th>
                    <th className="px-4 py-3 text-center">Total KPI</th>
                    <th className="px-4 py-3 text-center">Urutan</th>
                    <th className="px-4 py-3 text-center">Status</th>
                    <th className="px-4 py-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {filteredFields.slice(startIdx, startIdx + pageSize).map((field, idx) => (
                    <tr key={field.id} className="hover:bg-cream/30">
                      <td className="tabular px-4 py-3.5 text-xs text-muted">
                        {String(startIdx + idx + 1).padStart(2, '0')}
                      </td>
                      <td className="px-4 py-3.5">
                        <span className="tabular inline-block rounded-md bg-blue/40 px-2.5 py-1 text-xs font-bold text-navy">
                          {field.code}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 font-semibold text-navy">{field.name}</td>
                      <td className="tabular px-4 py-3.5 text-center text-xs font-semibold text-navy">
                        {kpiCountByField.get(field.id) ?? 0} Indikator
                      </td>
                      <td className="tabular px-4 py-3.5 text-center text-xs text-muted">
                        {startIdx + idx + 1}
                      </td>
                      <td className="px-4 py-3.5 text-center">
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-green/70 px-2.5 py-0.5 text-xs font-semibold text-ink">
                          <span className="h-1.5 w-1.5 rounded-full bg-navy" />
                          Aktif
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        <div className="inline-flex gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingFieldId(field.id);
                              setFieldCode(field.code);
                              setFieldName(field.name);
                              setShowFieldForm(true);
                            }}
                            className="rounded-lg bg-blue/40 px-2.5 py-1 text-xs font-semibold text-navy hover:bg-blue/70"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => setDeleteFieldTarget(field)}
                            className="rounded-lg bg-pink/50 px-2.5 py-1 text-xs font-semibold text-ink hover:bg-pink/80"
                          >
                            Hapus
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line px-4 py-3 text-xs text-muted">
              <span>
                Menampilkan {filteredFields.length === 0 ? 0 : startIdx + 1} sampai{' '}
                {Math.min(startIdx + pageSize, filteredFields.length)} dari {filteredFields.length}{' '}
                bidang terdaftar
              </span>
              <span className="tabular rounded-lg bg-navy px-2.5 py-1 font-semibold text-cream">
                {safePage}
              </span>
            </div>
          </section>
        </>
      ) : null}

      {/* ================================================================= */}
      {/* 4. MASTER DATA INDIKATOR / KPI                                    */}
      {/* ================================================================= */}
      {mode === 'master-kpi' ? (
        <>
          <header className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <span className="inline-block rounded-full bg-lavender/70 px-2.5 py-0.5 text-[11px] font-semibold tracking-wider text-navy">
                KONFIGURASI TARGET SASARAN MUTU &amp; KPI
              </span>
              <h1 className="mt-2 text-2xl font-bold tracking-tight text-navy sm:text-[28px]">
                Master Data Indikator / KPI
              </h1>
              <p className="mt-1 text-sm text-muted">
                Kelola target sasaran mutu terintegrasi dengan data bidang, PIC, serta ekspor CSV.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  downloadCsv(
                    'template-master-kpi.csv',
                    ['Bidang', 'Indikator', 'Bobot', 'Jenis', 'Target', 'Satuan', 'Prioritas', 'Frekuensi'],
                    [['Kurikulum', 'Contoh indikator', '15', '>=', '90', '%', 'P1', 'BULANAN']],
                  )
                }
                className="rounded-lg bg-lavender/70 px-3 py-2 text-xs font-semibold text-navy hover:bg-lavender"
              >
                Unduh Template CSV
              </button>
              <button
                type="button"
                onClick={() =>
                  downloadCsv(
                    'master-kpi.csv',
                    ['Bidang', 'Indikator', 'Bobot', 'Target', 'Prioritas', 'Frekuensi', 'PIC'],
                    filteredKpis.map((k) => [
                      fieldMap.get(k.fieldId)?.name ?? k.fieldId,
                      k.title,
                      `${k.weightPercent}%`,
                      `${k.targetOperator} ${k.targetValue} ${k.unit}`,
                      k.priority,
                      KPI_FREQUENCY_LABELS[k.frequency],
                      k.picDisplayName,
                    ]),
                  )
                }
                className="rounded-lg border border-line bg-surface px-3 py-2 text-xs font-semibold text-ink hover:bg-cream"
              >
                Ekspor CSV
              </button>
              <button
                type="button"
                onClick={() => {
                  setEditingKpiId(null);
                  setKpiTitle('');
                  setShowKpiForm((v) => !v);
                }}
                className="rounded-lg bg-navy px-3.5 py-2 text-xs font-semibold text-cream hover:bg-navy/90"
              >
                + Tambah Indikator Baru
              </button>
            </div>
          </header>

          {showKpiForm ? (
            <ActionModal
              title={editingKpiId ? 'Edit Indikator KPI' : 'Tambah Indikator KPI Baru'}
              subtitle="Tetapkan bidang, PIC, bobot, target, prioritas, dan frekuensi pelaporan."
              onClose={() => {
                setShowKpiForm(false);
                setEditingKpiId(null);
              }}
              maxWidth="max-w-2xl"
            >
              <form onSubmit={submitKpi} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <div>
                  <label htmlFor="mk-field" className="block text-xs font-medium text-ink">
                    Bidang
                  </label>
                  <select
                    id="mk-field"
                    value={kpiFieldId}
                    onChange={(e) => setKpiFieldId(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-line bg-cream px-3 py-2 text-sm text-ink"
                  >
                    {data.fields.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="mk-pic" className="block text-xs font-medium text-ink">
                    PIC (Penanggung Jawab)
                  </label>
                  <select
                    id="mk-pic"
                    value={kpiPicId}
                    onChange={(e) => setKpiPicId(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-line bg-cream px-3 py-2 text-sm text-ink"
                  >
                    {data.picCandidates.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.displayName}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="mk-priority" className="block text-xs font-medium text-ink">
                    Prioritas
                  </label>
                  <select
                    id="mk-priority"
                    value={kpiPriority}
                    onChange={(e) => setKpiPriority(e.target.value as KpiPriority)}
                    className="mt-1 w-full rounded-lg border border-line bg-cream px-3 py-2 text-sm text-ink"
                  >
                    {KPI_PRIORITIES.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="mk-freq" className="block text-xs font-medium text-ink">
                    Frekuensi
                  </label>
                  <select
                    id="mk-freq"
                    value={kpiFrequency}
                    onChange={(e) => setKpiFrequency(e.target.value as KpiFrequency)}
                    className="mt-1 w-full rounded-lg border border-line bg-cream px-3 py-2 text-sm text-ink"
                  >
                    {KPI_FREQUENCIES.map((f) => (
                      <option key={f} value={f}>
                        {KPI_FREQUENCY_LABELS[f]}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="sm:col-span-2 lg:col-span-4">
                  <label htmlFor="mk-title" className="block text-xs font-medium text-ink">
                    Indikator / Program
                  </label>
                  <input
                    id="mk-title"
                    type="text"
                    required
                    value={kpiTitle}
                    onChange={(e) => setKpiTitle(e.target.value)}
                    placeholder="Tuliskan indikator atau program kinerja..."
                    className="mt-1 w-full rounded-lg border border-line bg-cream px-3 py-2 text-sm text-ink"
                  />
                </div>

                <div>
                  <label htmlFor="mk-weight" className="block text-xs font-medium text-ink">
                    Bobot (%)
                  </label>
                  <input
                    id="mk-weight"
                    type="number"
                    min={1}
                    max={100}
                    required
                    value={kpiWeight}
                    onChange={(e) => setKpiWeight(e.target.value)}
                    className="tabular mt-1 w-full rounded-lg border border-line bg-cream px-3 py-2 text-sm text-ink"
                  />
                </div>
                <div>
                  <label htmlFor="mk-op" className="block text-xs font-medium text-ink">
                    Jenis
                  </label>
                  <select
                    id="mk-op"
                    value={kpiOperator}
                    onChange={(e) => setKpiOperator(e.target.value as KpiTargetOperator)}
                    className="mt-1 w-full rounded-lg border border-line bg-cream px-3 py-2 text-sm text-ink"
                  >
                    {KPI_TARGET_OPERATORS.map((op) => (
                      <option key={op} value={op}>
                        {op}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="mk-target" className="block text-xs font-medium text-ink">
                    Target
                  </label>
                  <input
                    id="mk-target"
                    type="number"
                    min={0}
                    required
                    value={kpiTarget}
                    onChange={(e) => setKpiTarget(e.target.value)}
                    className="tabular mt-1 w-full rounded-lg border border-line bg-cream px-3 py-2 text-sm text-ink"
                  />
                </div>
                <div>
                  <label htmlFor="mk-unit" className="block text-xs font-medium text-ink">
                    Satuan
                  </label>
                  <input
                    id="mk-unit"
                    type="text"
                    required
                    value={kpiUnit}
                    onChange={(e) => setKpiUnit(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-line bg-cream px-3 py-2 text-sm text-ink"
                  />
                </div>

                <div className="mt-2 flex justify-end gap-2 sm:col-span-2 lg:col-span-4">
                  <button
                    type="button"
                    onClick={() => {
                      setShowKpiForm(false);
                      setEditingKpiId(null);
                    }}
                    className="rounded-lg border border-line bg-cream px-3 py-2 text-xs font-medium text-ink"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={busy}
                    className="rounded-lg bg-navy px-4 py-2 text-xs font-semibold text-cream hover:bg-navy/90 disabled:opacity-60"
                  >
                    {editingKpiId ? 'Simpan Perubahan KPI' : 'Simpan Indikator KPI'}
                  </button>
                </div>
              </form>
            </ActionModal>
          ) : null}

          {deleteKpiTarget ? (
            <ActionModal
              title="Hapus Indikator KPI"
              subtitle="Konfirmasi penghapusan indikator sasaran mutu."
              onClose={() => setDeleteKpiTarget(null)}
              maxWidth="max-w-md"
            >
              <p className="text-sm text-ink">
                Yakin ingin menghapus indikator{' '}
                <strong className="text-navy">{deleteKpiTarget.title}</strong>?
              </p>
              <div className="mt-5 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setDeleteKpiTarget(null)}
                  className="rounded-lg border border-line bg-cream px-3.5 py-2 text-xs font-medium text-ink"
                >
                  Batal
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={async () => {
                    const target = deleteKpiTarget;
                    setDeleteKpiTarget(null);
                    await removeKpi(target);
                  }}
                  className="rounded-lg bg-orange px-4 py-2 text-xs font-semibold text-cream hover:bg-orange/90 disabled:opacity-60"
                >
                  Ya, Hapus Indikator
                </button>
              </div>
            </ActionModal>
          ) : null}

          {/* Table */}
          <section className="min-w-0 overflow-hidden rounded-xl border border-line bg-surface">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line p-4">
              <div className="flex items-center gap-2 text-xs text-muted">
                <span>Tampilkan</span>
                <select
                  aria-label="Jumlah entri KPI"
                  value={String(pageSize)}
                  onChange={(e) => {
                    setPageSize(Number(e.target.value));
                    setPage(1);
                  }}
                  className="tabular rounded-lg border border-line bg-cream px-2 py-1 text-xs text-ink"
                >
                  <option value="10">10</option>
                  <option value="25">25</option>
                </select>
                <span>Entri</span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setPage(1);
                  }}
                  placeholder="Cari indikator atau PIC..."
                  aria-label="Cari indikator KPI"
                  className="rounded-lg border border-line bg-cream px-3 py-1.5 text-xs text-ink"
                />
                <select
                  aria-label="Filter bidang KPI"
                  value={fieldFilter}
                  onChange={(e) => {
                    setFieldFilter(e.target.value);
                    setPage(1);
                  }}
                  className="rounded-lg border border-line bg-cream px-3 py-1.5 text-xs text-ink"
                >
                  <option value="ALL">Semua Bidang</option>
                  {data.fields.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.name}
                    </option>
                  ))}
                </select>
                <select
                  aria-label="Filter prioritas KPI"
                  value={priorityFilter}
                  onChange={(e) => {
                    setPriorityFilter(e.target.value);
                    setPage(1);
                  }}
                  className="rounded-lg border border-line bg-cream px-3 py-1.5 text-xs text-ink"
                >
                  <option value="ALL">Semua Prioritas</option>
                  {KPI_PRIORITIES.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[780px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-line bg-cream/60 text-[11px] font-semibold tracking-wider text-muted">
                    <th className="px-4 py-3">BIDANG</th>
                    <th className="px-4 py-3">INDIKATOR / PROGRAM</th>
                    <th className="px-4 py-3 text-center">BOBOT</th>
                    <th className="px-4 py-3 text-center">TARGET</th>
                    <th className="px-4 py-3 text-center">PRIORITAS</th>
                    <th className="px-4 py-3">FREKUENSI</th>
                    <th className="px-4 py-3">PIC</th>
                    <th className="px-4 py-3 text-right">AKSI</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {filteredKpis.slice(startIdx, startIdx + pageSize).map((kpi) => (
                    <tr key={kpi.id} className="hover:bg-cream/30">
                      <td className="px-4 py-3.5">
                        <span className="inline-block rounded-md bg-blue/40 px-2.5 py-0.5 text-xs font-semibold text-navy">
                          {fieldMap.get(kpi.fieldId)?.code ?? kpi.fieldId}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 font-medium text-ink">{kpi.title}</td>
                      <td className="tabular px-4 py-3.5 text-center text-xs font-bold text-navy">
                        {kpi.weightPercent}%
                      </td>
                      <td className="tabular px-4 py-3.5 text-center text-xs font-semibold text-ink">
                        {kpi.targetOperator} {kpi.targetValue} {kpi.unit}
                      </td>
                      <td className="px-4 py-3.5 text-center">
                        <span
                          className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-bold ${PRIORITY_PILL_STYLE[kpi.priority]}`}
                        >
                          {kpi.priority}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-xs text-muted">
                        {KPI_FREQUENCY_LABELS[kpi.frequency]}
                      </td>
                      <td className="px-4 py-3.5 text-xs font-medium text-navy">
                        {kpi.picDisplayName}
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        <div className="inline-flex gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingKpiId(kpi.id);
                              setKpiFieldId(kpi.fieldId);
                              setKpiTitle(kpi.title);
                              setKpiWeight(String(kpi.weightPercent));
                              setKpiOperator(kpi.targetOperator);
                              setKpiTarget(String(kpi.targetValue));
                              setKpiUnit(kpi.unit);
                              setKpiPriority(kpi.priority);
                              setKpiFrequency(kpi.frequency);
                              setKpiPicId(kpi.picUserId);
                              setShowKpiForm(true);
                            }}
                            className="rounded-lg border border-line bg-surface px-2.5 py-1 text-xs font-semibold text-navy hover:bg-cream"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => setDeleteKpiTarget(kpi)}
                            className="rounded-lg border border-line bg-pink/40 px-2.5 py-1 text-xs font-semibold text-ink hover:bg-pink/70"
                          >
                            Hapus
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line px-4 py-3 text-xs text-muted">
              <span>
                Menampilkan {filteredKpis.length === 0 ? 0 : startIdx + 1} sampai{' '}
                {Math.min(startIdx + pageSize, filteredKpis.length)} dari {filteredKpis.length}{' '}
                indikator KPI aktif
              </span>
              <span className="tabular rounded-lg bg-navy px-2.5 py-1 font-semibold text-cream">
                {safePage}
              </span>
            </div>
          </section>
        </>
      ) : null}

      {/* ================================================================= */}
      {/* 5. PENGATURAN SISTEM                                              */}
      {/* ================================================================= */}
      {mode === 'pengaturan-sistem' ? (
        <>
          <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <span className="inline-block rounded-full bg-lavender/70 px-2.5 py-0.5 text-[11px] font-semibold tracking-wider text-navy">
                KONFIGURASI &amp; PARAMETER MUTU SEKOLAH
              </span>
              <h1 className="mt-2 text-2xl font-bold tracking-tight text-navy sm:text-[28px]">
                Pengaturan Sistem
              </h1>
              <p className="mt-1 text-sm text-muted">
                Kelola identitas institusi, kompetensi keahlian, target mutu, periode aktif, dan informasi kontak sekolah.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={resetSchoolForm}
                className="rounded-lg border border-line bg-surface px-3.5 py-2 text-xs font-semibold text-ink hover:bg-cream"
              >
                Atur Ulang
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void saveSchoolProfile()}
                className="rounded-lg bg-navy px-4 py-2 text-xs font-semibold text-cream hover:bg-navy/90 disabled:opacity-60"
              >
                {busy ? 'Menyimpan...' : 'Simpan Pengaturan'}
              </button>
            </div>
          </header>

          {/* Kartu 1: Identitas Institusi & Akademik */}
          <section className="rounded-xl border border-line bg-surface p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3">
              <h2 className="inline-flex items-center gap-2 text-sm font-bold text-navy">
                <span className="h-2 w-2 rounded-full bg-navy" />
                Identitas Institusi &amp; Akademik
              </h2>
              <span className="text-xs text-muted">Data pokok profil pendidikan</span>
            </div>

            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="ps-name" className="block text-xs font-medium text-muted">
                  Nama Sekolah
                </label>
                <input
                  id="ps-name"
                  type="text"
                  value={schoolName}
                  onChange={(e) => setSchoolName(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-line bg-cream px-3 py-2 text-sm text-ink"
                />
              </div>
              <div>
                <label htmlFor="ps-type" className="block text-xs font-medium text-muted">
                  Tipe Sekolah
                </label>
                <select
                  id="ps-type"
                  value={schoolType}
                  onChange={(e) => setSchoolType(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-line bg-cream px-3 py-2 text-sm text-ink"
                >
                  <option value="SMK (Sekolah Menengah Kejuruan)">
                    SMK (Sekolah Menengah Kejuruan)
                  </option>
                  <option value="SMA (Sekolah Menengah Atas)">SMA (Sekolah Menengah Atas)</option>
                </select>
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="ps-motto" className="block text-xs font-medium text-muted">
                  Slogan / Moto Sekolah
                </label>
                <input
                  id="ps-motto"
                  type="text"
                  value={motto}
                  onChange={(e) => setMotto(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-line bg-cream px-3 py-2 text-sm font-semibold text-navy"
                />
              </div>
              <div>
                <label htmlFor="ps-npsn" className="block text-xs font-medium text-muted">
                  NPSN
                </label>
                <input
                  id="ps-npsn"
                  type="text"
                  value={npsn}
                  onChange={(e) => setNpsn(e.target.value)}
                  className="tabular mt-1 w-full rounded-lg border border-line bg-cream px-3 py-2 text-sm text-ink"
                />
              </div>
              <div>
                <label htmlFor="ps-target" className="block text-xs font-medium text-muted">
                  Target Mutu Global (%)
                </label>
                <input
                  id="ps-target"
                  type="number"
                  min={1}
                  max={100}
                  value={globalQualityTarget}
                  onChange={(e) => setGlobalQualityTarget(e.target.value)}
                  className="tabular mt-1 w-full rounded-lg border border-line bg-cream px-3 py-2 text-sm text-ink"
                />
              </div>
              <div>
                <label htmlFor="ps-year" className="block text-xs font-medium text-muted">
                  Tahun Ajaran
                </label>
                <input
                  id="ps-year"
                  type="text"
                  value={academicYearLabel}
                  onChange={(e) => setAcademicYearLabel(e.target.value)}
                  className="tabular mt-1 w-full rounded-lg border border-line bg-cream px-3 py-2 text-sm text-ink"
                />
              </div>
              <div>
                <label htmlFor="ps-m1" className="block text-xs font-medium text-muted">
                  Kompetensi Keahlian 1
                </label>
                <input
                  id="ps-m1"
                  type="text"
                  value={major1}
                  onChange={(e) => setMajor1(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-line bg-cream px-3 py-2 text-sm text-ink"
                />
              </div>
              <div>
                <label htmlFor="ps-m2" className="block text-xs font-medium text-muted">
                  Kompetensi Keahlian 2
                </label>
                <input
                  id="ps-m2"
                  type="text"
                  value={major2}
                  onChange={(e) => setMajor2(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-line bg-cream px-3 py-2 text-sm text-ink"
                />
              </div>
              <div className="flex items-end">
                <span className="inline-flex items-center gap-2 rounded-lg border border-line bg-cream px-3 py-2 text-xs font-medium text-ink">
                  <span className="h-2 w-2 rounded-full bg-green" />
                  Terhubung dengan {data.fields.length} Bidang Mutu
                </span>
              </div>
            </div>
          </section>

          {/* Kartu 2: Pimpinan & Informasi Kontak Sekolah */}
          <section className="rounded-xl border border-line bg-surface p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3">
              <h2 className="inline-flex items-center gap-2 text-sm font-bold text-navy">
                <span className="h-2 w-2 rounded-full bg-navy" />
                Pimpinan &amp; Informasi Kontak Sekolah
              </h2>
              <span className="text-xs text-muted">Otoritas surat &amp; korespondensi resmi</span>
            </div>

            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="ps-principal" className="block text-xs font-medium text-muted">
                  Kepala Sekolah
                </label>
                <input
                  id="ps-principal"
                  type="text"
                  value={principalName}
                  onChange={(e) => setPrincipalName(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-line bg-cream px-3 py-2 text-sm font-medium text-navy"
                />
              </div>
              <div>
                <label htmlFor="ps-nrks" className="block text-xs font-medium text-muted">
                  NRKS Kepala Sekolah
                </label>
                <input
                  id="ps-nrks"
                  type="text"
                  value={principalNrks}
                  onChange={(e) => setPrincipalNrks(e.target.value)}
                  className="tabular mt-1 w-full rounded-lg border border-line bg-cream px-3 py-2 text-sm text-ink"
                />
              </div>
              <div>
                <label htmlFor="ps-phone" className="block text-xs font-medium text-muted">
                  Nomor Telepon Sekolah
                </label>
                <input
                  id="ps-phone"
                  type="text"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="tabular mt-1 w-full rounded-lg border border-line bg-cream px-3 py-2 text-sm text-ink"
                />
              </div>
              <div>
                <label htmlFor="ps-email" className="block text-xs font-medium text-muted">
                  Email Sekolah
                </label>
                <input
                  id="ps-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-line bg-cream px-3 py-2 text-sm text-ink"
                />
              </div>
              <div>
                <label htmlFor="ps-web" className="block text-xs font-medium text-muted">
                  Website Resmi Sekolah
                </label>
                <input
                  id="ps-web"
                  type="text"
                  value={website}
                  onChange={(e) => setWebsite(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-line bg-cream px-3 py-2 text-sm text-ink"
                />
              </div>
              <div className="flex items-end">
                <span className="inline-flex items-center rounded-lg bg-lavender/60 px-3 py-2 text-xs font-semibold text-navy">
                  Domain Resmi Sekolah
                </span>
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="ps-addr" className="block text-xs font-medium text-muted">
                  Alamat Lengkap Sekolah
                </label>
                <input
                  id="ps-addr"
                  type="text"
                  value={schoolAddress}
                  onChange={(e) => setSchoolAddress(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-line bg-cream px-3 py-2 text-sm text-ink"
                />
              </div>
            </div>
          </section>

          {/* Kartu 3: Periode Aktif & Status Integrasi Google Drive */}
          <div className="grid gap-4 lg:grid-cols-2">
            <section className="min-w-0 rounded-xl border border-line bg-surface p-5">
              <h2 className="text-sm font-bold text-navy">Pengaturan Periode Aktif</h2>
              <ul className="mt-3 space-y-2">
                {data.periods.map((period) => (
                  <li
                    key={period.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-line bg-cream px-3 py-2 text-xs"
                  >
                    <span className="font-medium text-ink">{period.label}</span>
                    <div className="flex items-center gap-1.5">
                      {period.isActive ? (
                        <span className="rounded-full bg-green px-2.5 py-0.5 font-semibold text-ink">
                          Aktif
                        </span>
                      ) : (
                        <>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void activatePeriod(period.id)}
                            className="rounded border border-line bg-surface px-2.5 py-1 font-semibold text-navy hover:bg-line"
                          >
                            Aktifkan
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void removePeriod(period.id)}
                            className="rounded bg-pink/50 px-2.5 py-1 font-semibold text-ink hover:bg-pink/80"
                          >
                            Hapus
                          </button>
                        </>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
              <form onSubmit={submitPeriod} className="mt-3 grid gap-2 sm:grid-cols-3">
                <input
                  type="text"
                  required
                  value={newAcademicYear}
                  onChange={(e) => setNewAcademicYear(e.target.value)}
                  placeholder="2027/2028"
                  aria-label="Tahun ajaran baru"
                  className="tabular rounded-lg border border-line bg-cream px-3 py-1.5 text-xs text-ink"
                />
                <select
                  aria-label="Semester baru"
                  value={newSemester}
                  onChange={(e) => setNewSemester(e.target.value as 'GANJIL' | 'GENAP')}
                  className="rounded-lg border border-line bg-cream px-3 py-1.5 text-xs text-ink"
                >
                  <option value="GANJIL">Ganjil</option>
                  <option value="GENAP">Genap</option>
                </select>
                <button
                  type="submit"
                  disabled={busy}
                  className="rounded-lg bg-navy px-3 py-1.5 text-xs font-semibold text-cream hover:bg-navy/90"
                >
                  Tambah Periode
                </button>
              </form>
            </section>

            <section className="flex min-w-0 flex-col justify-between rounded-xl border border-line bg-surface p-5">
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-sm font-bold text-navy">Ekosistem SSO &amp; Bidang Terhubung</h2>
                  <span className="sso-pulse-badge inline-flex items-center gap-1.5 rounded-full border border-emerald-300 bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
                    <span className="sso-pulse-dot" aria-hidden="true" />
                    SSO Aktif
                  </span>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-muted">
                  Autentikasi terpusat OIDC PKCE dan pelaporan real-time aktif untuk seluruh layanan operasional SMK Tiara Nusa One.
                </p>
                <ul className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {[
                    { name: 'SENTRA (Tata Usaha)', role: 'Keuangan & Persuratan' },
                    { name: 'Tracer Study', role: 'Pelacakan Alumni & BK' },
                    { name: 'E-Point', role: 'Kedisiplinan & Prestasi' },
                    { name: 'PRESTA', role: 'Presensi QR Siswa' },
                    { name: 'RIASEC', role: 'Minat & Bakat Holland' },
                  ].map((svc) => (
                    <li
                      key={svc.name}
                      className="flex items-center justify-between gap-2 rounded-lg border border-line bg-cream px-3 py-2 text-xs"
                    >
                      <div className="min-w-0">
                        <span className="block truncate font-semibold text-navy">{svc.name}</span>
                        <span className="block truncate text-[11px] text-muted">{svc.role}</span>
                      </div>
                      <span className="shrink-0 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-semibold text-emerald-800">
                        OIDC
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
              <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-line pt-3">
                <a
                  href="/modul"
                  className="inline-flex items-center rounded-lg bg-navy px-3 py-1.5 text-xs font-semibold text-cream hover:bg-navy/90"
                >
                  Buka Portal SSO
                </a>
                <a
                  href="/pengaturan"
                  className="inline-flex items-center rounded-lg border border-line bg-cream px-3 py-1.5 text-xs font-semibold text-navy hover:bg-line"
                >
                  Kelola Akun &amp; Role
                </a>
              </div>
            </section>
          </div>
        </>
      ) : null}
    </div>
  );
}
