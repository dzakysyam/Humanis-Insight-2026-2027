'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import type { RiasecAssessmentRecord } from '@/app/api/v1/riasec/assessments/route';
import ActivityRibbon from '@/components/ui/activity-ribbon';
import { RIASEC_META, type RiasecCode } from '@/lib/riasec-data';

export function RiasecBkDashboard() {
  const [records, setRecords] = useState<RiasecAssessmentRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');
  const [filterType, setFilterType] = useState<string>('ALL');

  useEffect(() => {
    let active = true;
    const load = () => {
      fetch('/api/v1/riasec/assessments', { cache: 'no-store' })
        .then((res) => (res.ok ? res.json() : null))
        .then((body: { data?: { records?: RiasecAssessmentRecord[] } } | null) => {
          if (active && body?.data?.records) setRecords(body.data.records);
        })
        .catch(() => undefined)
        .finally(() => {
          if (active) setLoading(false);
        });
    };
    load();
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') load();
    }, 30_000);
    const onVis = () => {
      if (document.visibilityState === 'visible') load();
    };
    document.addEventListener('visibilitychange', onVis);
    return () => {
      active = false;
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return records.filter((r) => {
      if (filterType !== 'ALL' && r.dominant !== filterType) return false;
      if (!q) return true;
      return (
        r.nama.toLowerCase().includes(q) ||
        r.nis.toLowerCase().includes(q) ||
        r.kelas.toLowerCase().includes(q) ||
        r.hollandCode.toLowerCase().includes(q)
      );
    });
  }, [records, query, filterType]);

  const counts = useMemo(() => {
    const map: Record<RiasecCode, number> = { R: 0, I: 0, A: 0, S: 0, E: 0, C: 0 };
    for (const r of records) map[r.dominant] = (map[r.dominant] ?? 0) + 1;
    return map;
  }, [records]);

  function exportCsv() {
    const headers = ['NIS', 'Nama', 'Kelas', 'JK', 'Kode Holland', 'Dominan', 'R', 'I', 'A', 'S', 'E', 'C', 'Bakat Utama', 'Tanggal'];
    const rows = filtered.map((r) => [
      r.nis,
      r.nama,
      r.kelas,
      r.jenisKelamin,
      r.hollandCode,
      RIASEC_META[r.dominant].name,
      r.scores.R,
      r.scores.I,
      r.scores.A,
      r.scores.S,
      r.scores.E,
      r.scores.C,
      r.topTalents.join(' | '),
      new Date(r.createdAt).toLocaleString('id-ID'),
    ]);
    const csv = [headers, ...rows]
      .map((line) => line.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'hasil-asesmen-riasec.csv';
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border-4 border-black bg-[#0099ff] p-5 text-white shadow-[6px_6px_0_0_#000]">
        <div>
          <span className="inline-block rounded-full border-2 border-black bg-[#ffde00] px-3 py-0.5 text-xs font-extrabold text-black">
            RIASEC · MINAT &amp; BAKAT (SSO AKTIF)
          </span>
          <h1 className="mt-2 text-2xl font-extrabold drop-shadow-[2px_2px_0_#000]">
            Dashboard BK &amp; Pemetaan Minat Bakat Siswa
          </h1>
          <p className="mt-1 text-sm font-medium text-white/95">
            Pantau hasil asesmen Holland R-I-A-S-E-C siswa SMK Tiara Nusa One secara real-time.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/riasec"
            target="_blank"
            className="rounded-full border-2 border-black bg-[#ff007f] px-4 py-2 text-xs font-extrabold text-white shadow-[4px_4px_0_0_#000] transition hover:brightness-110"
          >
            Buka Halaman Asesmen Siswa
          </Link>
          <button
            type="button"
            onClick={exportCsv}
            disabled={filtered.length === 0}
            className="cursor-pointer rounded-full border-2 border-black bg-[#ffde00] px-4 py-2 text-xs font-extrabold text-black shadow-[4px_4px_0_0_#000] disabled:opacity-50"
          >
            Unduh CSV
          </button>
        </div>
      </div>

      {/* Grafik Interaktif Sebaran 6 Tipe Holland RIASEC */}
      <ActivityRibbon
        label="Sebaran Tipe Minat Bakat Holland (R-I-A-S-E-C)"
        unit="siswa"
        color="#0099ff"
        height={132}
        strokeWidth={2.25}
        rounded
        showGrid
        showDelta
        showRange
        data={(['R', 'I', 'A', 'S', 'E', 'C'] as RiasecCode[]).map((code) => ({
          label: `${code} · ${RIASEC_META[code].name}`,
          value: counts[code] ?? 0,
        }))}
      />

      {/* Distribusi 6 Tipe RIASEC */}
      <section className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {(['R', 'I', 'A', 'S', 'E', 'C'] as RiasecCode[]).map((code) => (
          <div
            key={code}
            className="rounded-2xl border-2 border-black bg-surface p-3.5 shadow-[4px_4px_0_0_#000]"
          >
            <div className="flex items-center justify-between">
              <span
                className="rounded-lg border border-black px-2 py-0.5 text-xs font-extrabold text-white"
                style={{ backgroundColor: RIASEC_META[code].color }}
              >
                {code}
              </span>
              <span className="tabular text-xl font-extrabold text-navy">{counts[code]}</span>
            </div>
            <p className="mt-2 text-xs font-bold text-ink">{RIASEC_META[code].short}</p>
          </div>
        ))}
      </section>

      {/* Filter & Tabel Hasil */}
      <section className="rounded-2xl border border-line bg-surface p-4 sm:p-5">
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari nama siswa, NIS, kelas, atau kode Holland..."
            className="w-full rounded-xl border border-line bg-cream/60 px-3.5 py-2 text-sm text-ink outline-none focus:border-navy sm:max-w-sm"
          />
          <select
            value={filterType}
            onChange={(e) => setFilterType(e.target.value)}
            className="rounded-xl border border-line bg-cream/60 px-3.5 py-2 text-sm text-ink outline-none focus:border-navy"
          >
            <option value="ALL">Semua tipe dominan ({records.length})</option>
            {(['R', 'I', 'A', 'S', 'E', 'C'] as RiasecCode[]).map((code) => (
              <option key={code} value={code}>
                {code} - {RIASEC_META[code].short} ({counts[code]})
              </option>
            ))}
          </select>
        </div>

        {loading ? (
          <p className="py-8 text-center text-sm text-muted">Memuat data asesmen RIASEC...</p>
        ) : filtered.length === 0 ? (
          <div className="rounded-xl border border-dashed border-line bg-cream/50 px-4 py-10 text-center">
            <p className="text-sm font-semibold text-navy">Belum ada hasil asesmen siswa</p>
            <p className="mt-1 text-xs text-muted">
              Bagikan halaman <code className="rounded bg-surface px-1.5 py-0.5">/riasec</code> kepada siswa untuk mulai mengisi asesmen minat &amp; bakat.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-line text-xs font-semibold text-muted">
                  <th className="py-2.5 pr-3">NIS</th>
                  <th className="py-2.5 pr-3">Nama Siswa</th>
                  <th className="py-2.5 pr-3">Kelas</th>
                  <th className="py-2.5 pr-3">Kode Holland</th>
                  <th className="py-2.5 pr-3">Tipe Dominan</th>
                  <th className="py-2.5 pr-3">Bakat Utama</th>
                  <th className="py-2.5">Tanggal</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {filtered.map((r) => (
                  <tr key={r.id}>
                    <td className="tabular py-2.5 pr-3 font-medium text-ink">{r.nis}</td>
                    <td className="py-2.5 pr-3 font-semibold text-navy">{r.nama}</td>
                    <td className="py-2.5 pr-3 text-muted">{r.kelas}</td>
                    <td className="py-2.5 pr-3">
                      <span className="rounded-md border border-black bg-[#ffde00] px-2 py-0.5 text-xs font-extrabold text-black">
                        {r.hollandCode}
                      </span>
                    </td>
                    <td className="py-2.5 pr-3">
                      <span
                        className="rounded-full px-2.5 py-0.5 text-xs font-bold text-white"
                        style={{ backgroundColor: RIASEC_META[r.dominant].color }}
                      >
                        {RIASEC_META[r.dominant].short}
                      </span>
                    </td>
                    <td className="py-2.5 pr-3 text-xs text-muted">{r.topTalents.join(', ')}</td>
                    <td className="tabular py-2.5 text-xs text-muted">
                      {new Date(r.createdAt).toLocaleDateString('id-ID')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
